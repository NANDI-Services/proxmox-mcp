import { getQuickJS, shouldInterruptAfterDeadline, type QuickJSContext, type QuickJSDeferredPromise, type QuickJSHandle } from "quickjs-emscripten";
import { z } from "zod";
import { invokeTool, isRejection } from "../server/invokeTool.js";
import type { PolicyEngine } from "../server/policy.js";
import type { ToolDescriptor, ToolExecutionContext } from "../server/toolMetadata.js";

export const MAX_CALLS = 100;
export const MAX_LOG_LINES = 200;
export const MAX_LOG_LINE_CHARS = 2048;
export const MAX_RESULT_CHARS = 100 * 1024;
export const DEFAULT_TIMEOUT_MS = 30_000;
const MEMORY_LIMIT_BYTES = 64 * 1024 * 1024;
const STACK_LIMIT_BYTES = 1024 * 1024;

export type SandboxErrorCode =
  | "CODE_SYNTAX_ERROR"
  | "CODE_RUNTIME_ERROR"
  | "CODE_TIMEOUT"
  | "CODE_MEMORY_LIMIT"
  | "CODE_CALL_LIMIT";

export type SandboxOutput = {
  ok: boolean;
  result?: unknown;
  error?: { code: SandboxErrorCode; message: string };
  logs: string[];
  calls: Array<{ tool: string; ok: boolean; ms: number }>;
  /** Host calls still running when the script stopped without succeeding. */
  pending?: Array<{ tool: string; ms: number }>;
  truncated?: true;
};

export type SandboxOptions = {
  code: string;
  timeoutMs?: number;
  /** Callable tools by canonical name (already policy-filtered). */
  tools: ReadonlyMap<string, ToolDescriptor>;
  /** When true, confirmRequired tools are callable and receive `confirm: true`. */
  confirmed: boolean;
  ctx: ToolExecutionContext;
  /** Same engine the registry uses; the sandbox runs the shared per-call pipeline with it. */
  policy: PolicyEngine;
};

const CALL_LIMIT_PREFIX = "CODE_CALL_LIMIT: ";

const TIMEOUT_ERROR: { code: SandboxErrorCode; message: string } = { code: "CODE_TIMEOUT", message: "Execution timed out." };

// Strict schema per descriptor: the catalog is static, so build it once.
const strictSchemas = new WeakMap<ToolDescriptor, z.ZodType>();
const strictSchemaFor = (descriptor: ToolDescriptor): z.ZodType => {
  let schema = strictSchemas.get(descriptor);
  if (!schema) {
    schema = z.object(descriptor.inputShape).strict();
    strictSchemas.set(descriptor, schema);
  }
  return schema;
};

const safeDispose = (handle: { alive: boolean; dispose: () => void }): void => {
  if (handle.alive) {
    handle.dispose();
  }
};

// Runs inside the guest before user code. It captures the host bridges in
// closures and removes them from the global object, so user code only sees
// `pve` and `console`.
const PRELUDE = `(() => {
  const hostCall = globalThis.__hostCall;
  const hostLog = globalThis.__hostLog;
  const toolNames = JSON.parse(globalThis.__toolNames);
  delete globalThis.__hostCall;
  delete globalThis.__hostLog;
  delete globalThis.__toolNames;
  const fmt = (v) => {
    if (typeof v === "string") return v;
    try { const s = JSON.stringify(v); return s === undefined ? String(v) : s; } catch (e) { return String(v); }
  };
  const logger = (level) => (...args) => { hostLog(level, args.map(fmt).join(" ")); };
  globalThis.console = { log: logger("log"), info: logger("info"), warn: logger("warn"), error: logger("error") };
  globalThis.pve = Object.freeze({
    tools: Object.freeze(toolNames),
    call: async (name, args) => JSON.parse(await hostCall(String(name), JSON.stringify(args === undefined ? {} : args)))
  });
})();`;

const wrapUserCode = (code: string): string =>
  `(async () => {\n` +
  `  const __r = await (async () => {\n${code}\n})();\n` +
  `  const __s = JSON.stringify(__r);\n` +
  `  return __s === undefined ? "null" : __s;\n` +
  `})()`;

type GuestError = { name?: string; message?: string };

const asGuestError = (value: unknown): GuestError => {
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    return {
      name: typeof record.name === "string" ? record.name : undefined,
      message: typeof record.message === "string" ? record.message : undefined
    };
  }
  return { message: String(value) };
};

const classify = (error: GuestError, timedOut: boolean): { code: SandboxErrorCode; message: string } => {
  const message = error.message ?? "Unknown error";
  if (timedOut || /interrupted/i.test(message)) {
    return TIMEOUT_ERROR;
  }
  if (/out of memory/i.test(message)) {
    return { code: "CODE_MEMORY_LIMIT", message: "Sandbox memory limit exceeded." };
  }
  if (message.startsWith(CALL_LIMIT_PREFIX)) {
    return { code: "CODE_CALL_LIMIT", message: message.slice(CALL_LIMIT_PREFIX.length) };
  }
  if (error.name === "SyntaxError") {
    return { code: "CODE_SYNTAX_ERROR", message };
  }
  return { code: "CODE_RUNTIME_ERROR", message: error.name ? `${error.name}: ${message}` : message };
};

export const runSandbox = async (options: SandboxOptions): Promise<SandboxOutput> => {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const logs: string[] = [];
  const calls: SandboxOutput["calls"] = [];
  const deferreds = new Set<QuickJSDeferredPromise>();
  const inFlight = new Map<number, { tool: string; started: number }>();
  let nextCallId = 0;
  let callCount = 0;
  let finished = false;
  let wake: (() => void) | undefined;

  const QuickJS = await getQuickJS();
  // The deadline starts after the WASM module is loaded, so a cold start does not eat the script's budget.
  const deadline = Date.now() + timeoutMs;
  const runtime = QuickJS.newRuntime();
  runtime.setMemoryLimit(MEMORY_LIMIT_BYTES);
  runtime.setMaxStackSize(STACK_LIMIT_BYTES);
  runtime.setInterruptHandler(shouldInterruptAfterDeadline(deadline));
  const vm: QuickJSContext = runtime.newContext();

  const output = (partial: Omit<SandboxOutput, "logs" | "calls" | "pending">): SandboxOutput => {
    const result: SandboxOutput = { ...partial, logs, calls };
    if (!partial.ok && inFlight.size > 0) {
      const now = Date.now();
      result.pending = [...inFlight.values()].map(({ tool, started }) => ({ tool, ms: now - started }));
      if (partial.error?.code === "CODE_TIMEOUT") {
        result.error = {
          code: "CODE_TIMEOUT",
          message:
            `${partial.error.message} ${inFlight.size} call(s) may still be running on Proxmox; ` +
            "check the current state before retrying."
        };
      }
    }
    return result;
  };

  const runTool = async (name: string, rawArgs: unknown): Promise<unknown> => {
    const descriptor = options.tools.get(name);
    if (!descriptor) {
      throw new Error(`Unknown tool '${name}'. Use pve_search to find valid names.`);
    }
    if (descriptor.confirmRequired && !options.confirmed) {
      throw new Error(`Tool '${name}' requires operator confirmation: run this script with pve_execute_confirmed instead.`);
    }
    if (typeof rawArgs !== "object" || rawArgs === null || Array.isArray(rawArgs)) {
      throw new Error(`Arguments for '${name}' must be an object.`);
    }

    const parsed = strictSchemaFor(descriptor).safeParse(rawArgs);
    if (!parsed.success) {
      const detail = parsed.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ");
      throw new Error(`Invalid arguments for '${name}': ${detail}`);
    }
    const args: Record<string, unknown> = { ...(parsed.data as Record<string, unknown>) };
    if (descriptor.confirmRequired) {
      args.confirm = true;
    }

    const started = Date.now();
    const callId = nextCallId++;
    inFlight.set(callId, { tool: name, started });
    try {
      return await invokeAndRecord(descriptor, args, name, started);
    } finally {
      inFlight.delete(callId);
    }
  };

  const invokeAndRecord = async (
    descriptor: ToolDescriptor,
    args: Record<string, unknown>,
    name: string,
    started: number
  ): Promise<unknown> => {
    let result: Awaited<ReturnType<typeof invokeTool>>;
    try {
      result = await invokeTool(descriptor, args, { ctx: options.ctx, policy: options.policy, toolLabel: name });
    } catch (error) {
      calls.push({ tool: name, ok: false, ms: Date.now() - started });
      throw error;
    }
    if (isRejection(result)) {
      const { message, hint } = result.error;
      throw new Error(
        result.error.code === "TOOL_INPUT_REJECTED"
          ? `Input rejected for '${name}': ${message}${hint ? ` (${hint})` : ""}`
          : message
      );
    }
    calls.push({ tool: name, ok: result.ok, ms: Date.now() - started });
    return result;
  };

  try {
    // Host bridges. Installed as globals, then captured and deleted by PRELUDE.
    const hostCall = vm.newFunction("__hostCall", (nameHandle, argsHandle) => {
      const deferred = vm.newPromise();
      deferreds.add(deferred);
      const settle = (fn: () => void): void => {
        if (finished || !deferred.alive) {
          return;
        }
        fn();
        // The main loop drains pending jobs when it wakes.
        wake?.();
      };

      callCount += 1;
      const name = vm.getString(nameHandle);
      const argsJson = vm.getString(argsHandle);

      const rejectNow = (message: string): void => {
        const err = vm.newError(message);
        deferred.reject(err);
        err.dispose();
      };

      if (callCount > MAX_CALLS) {
        // The promise is settled synchronously from inside the host call, which
        // the guest has not yet received; jobs run on the next loop turn.
        rejectNow(`${CALL_LIMIT_PREFIX}more than ${MAX_CALLS} pve.call invocations in one run.`);
        return deferred.handle;
      }

      let parsedArgs: unknown;
      try {
        parsedArgs = JSON.parse(argsJson);
      } catch {
        rejectNow("Arguments are not JSON-serialisable.");
        return deferred.handle;
      }

      void runTool(name, parsedArgs).then(
        (result) =>
          settle(() => {
            const text = vm.newString(JSON.stringify(result));
            deferred.resolve(text);
            text.dispose();
          }),
        (error: unknown) => settle(() => rejectNow(error instanceof Error ? error.message : String(error)))
      );
      return deferred.handle;
    });
    const hostLog = vm.newFunction("__hostLog", (levelHandle, textHandle) => {
      if (logs.length < MAX_LOG_LINES) {
        const level = vm.getString(levelHandle);
        const text = vm.getString(textHandle);
        const clipped = text.length > MAX_LOG_LINE_CHARS ? `${text.slice(0, MAX_LOG_LINE_CHARS)}...` : text;
        logs.push(level === "log" ? clipped : `[${level}] ${clipped}`);
      }
    });
    const visibleNames = [...options.tools.entries()]
      .filter(([, descriptor]) => options.confirmed || !descriptor.confirmRequired)
      .map(([name]) => name);
    const toolNames = vm.newString(JSON.stringify(visibleNames));
    vm.setProp(vm.global, "__hostCall", hostCall);
    vm.setProp(vm.global, "__hostLog", hostLog);
    vm.setProp(vm.global, "__toolNames", toolNames);
    for (const handle of [hostCall, hostLog, toolNames]) {
      safeDispose(handle);
    }

    const timedOut = (): boolean => Date.now() >= deadline;
    const fail = (error: GuestError): SandboxOutput => output({ ok: false, error: classify(error, timedOut()) });

    try {
      vm.unwrapResult(vm.evalCode(PRELUDE, "prelude.js")).dispose();
    } catch (error) {
      return fail(asGuestError((error as { cause?: unknown }).cause));
    }

    let promise: QuickJSHandle;
    try {
      promise = vm.unwrapResult(vm.evalCode(wrapUserCode(options.code), "script.js"));
    } catch (error) {
      return fail(asGuestError((error as { cause?: unknown }).cause));
    }

    try {
      for (;;) {
        try {
          const jobs = runtime.executePendingJobs();
          if (jobs.error) {
            const dumped = vm.dump(jobs.error) as unknown;
            jobs.error.dispose();
            return fail(asGuestError(dumped));
          }
        } catch (error) {
          return fail(asGuestError(error));
        }

        const state = vm.getPromiseState(promise);
        if (state.type === "fulfilled") {
          const text = vm.getString(state.value);
          state.value.dispose();
          if (text.length > MAX_RESULT_CHARS) {
            return output({ ok: true, result: text.slice(0, MAX_RESULT_CHARS), truncated: true });
          }
          return output({ ok: true, result: JSON.parse(text) as unknown });
        }
        if (state.type === "rejected") {
          const dumped = vm.dump(state.error) as unknown;
          state.error.dispose();
          return fail(asGuestError(dumped));
        }

        if (timedOut()) {
          return output({ ok: false, error: TIMEOUT_ERROR });
        }
        // Pending: wait for a host call to settle or for the deadline.
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, Math.max(1, deadline - Date.now()));
          wake = () => {
            clearTimeout(timer);
            resolve();
          };
        });
        wake = undefined;
      }
    } finally {
      safeDispose(promise);
    }
  } finally {
    finished = true;
    for (const deferred of deferreds) {
      safeDispose(deferred);
    }
    vm.dispose();
    runtime.dispose();
  }
};
