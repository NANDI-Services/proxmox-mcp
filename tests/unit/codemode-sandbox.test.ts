import { describe, expect, it } from "vitest";
import { z } from "zod";
import { runSandbox, MAX_RESULT_CHARS } from "../../src/codemode/sandbox.js";
import { PolicyEngine } from "../../src/server/policy.js";
import type { ToolDescriptor, ToolExecutionContext } from "../../src/server/toolMetadata.js";

const ctx = {} as ToolExecutionContext;
const policy = new PolicyEngine({
  accessTier: "full",
  categoryAllowlist: [],
  toolBlacklist: [],
  toolWhitelist: [],
  moduleMode: "advanced",
  toolMode: "code"
});
const meta = { durationMs: 0, retries: 0, timestamp: "t" };

const received: Array<{ name: string; args: Record<string, unknown> }> = [];

const fake = (overrides: Partial<ToolDescriptor> & { name: string }): ToolDescriptor => ({
  description: "fake",
  category: "nodes",
  module: "core",
  accessTier: "read-only",
  destructive: false,
  confirmRequired: false,
  idempotent: true,
  transport: "both",
  inputShape: { n: z.number().optional() },
  execute: (args) => {
    received.push({ name: overrides.name, args });
    return Promise.resolve({ ok: true, data: { echo: args }, meta });
  },
  ...overrides
});

const tools = new Map<string, ToolDescriptor>(
  [
    fake({ name: "pve_echo" }),
    fake({ name: "pve_big", execute: () => Promise.resolve({ ok: true, data: "x".repeat(200_000), meta }) }),
    fake({ name: "pve_fails", execute: () => Promise.resolve({ ok: false, error: { code: "BOOM", message: "nope" }, meta }) }),
    fake({
      name: "pve_guarded",
      argGuard: () => ({ ok: false, message: "guard says no" })
    }),
    fake({
      name: "pve_delete",
      destructive: true,
      confirmRequired: true,
      inputShape: { id: z.number(), confirm: z.boolean().optional() }
    })
  ].map((descriptor) => [descriptor.name, descriptor])
);

const run = (code: string, extra: { confirmed?: boolean; timeoutMs?: number } = {}) =>
  runSandbox({ code, tools, confirmed: extra.confirmed ?? false, ctx, policy, timeoutMs: extra.timeoutMs });

describe("code mode sandbox", () => {
  it("returns the script's return value", async () => {
    const out = await run("return { a: 1, b: [1, 2] };");
    expect(out).toMatchObject({ ok: true, result: { a: 1, b: [1, 2] } });
  });

  it("captures console output", async () => {
    const out = await run('console.log("hi", 1, {x: 2}); console.warn("w"); return 1;');
    expect(out.logs).toEqual(["hi 1 {\"x\":2}", "[warn] w"]);
  });

  it("caps log lines", async () => {
    const out = await run('for (let i = 0; i < 500; i++) console.log("x".repeat(5000)); return 1;');
    expect(out.logs).toHaveLength(200);
    expect(out.logs[0]?.length).toBeLessThanOrEqual(2051);
  });

  it("calls a tool and resolves with its ToolResult, including tool-level errors", async () => {
    const out = await run('const a = await pve.call("pve_echo", { n: 2 }); const b = await pve.call("pve_fails", {}); return [a.ok, a.data.echo.n, b.ok, b.error.code];');
    expect(out.result).toEqual([true, 2, false, "BOOM"]);
    expect(out.calls.map((c) => c.tool)).toEqual(["pve_echo", "pve_fails"]);
  });

  it("supports Promise.all of parallel calls", async () => {
    const out = await run('const r = await Promise.all([1, 2, 3].map((n) => pve.call("pve_echo", { n }))); return r.map((x) => x.data.echo.n);');
    expect(out.result).toEqual([1, 2, 3]);
    expect(out.calls).toHaveLength(3);
  });

  it("exposes the callable tool names", async () => {
    const out = await run("return pve.tools;");
    expect(out.result).toEqual(["pve_echo", "pve_big", "pve_fails", "pve_guarded"]);
    const confirmed = await run("return pve.tools;", { confirmed: true });
    expect(confirmed.result).toContain("pve_delete");
  });

  it("rejects unknown tools", async () => {
    const out = await run('return await pve.call("pve_nope", {});');
    expect(out.ok).toBe(false);
    expect(out.error?.code).toBe("CODE_RUNTIME_ERROR");
    expect(out.error?.message).toContain("Unknown tool");
  });

  it("rejects arguments that fail zod validation, including unknown keys", async () => {
    const wrongType = await run('return await pve.call("pve_echo", { n: "x" });');
    expect(wrongType.error?.message).toContain("Invalid arguments");
    const extra = await run('return await pve.call("pve_echo", { n: 1, other: 2 });');
    expect(extra.error?.message).toContain("Invalid arguments");
  });

  it("applies argGuard", async () => {
    const out = await run('return await pve.call("pve_guarded", {});');
    expect(out.error?.message).toContain("guard says no");
  });

  it("lets the script catch a rejected call", async () => {
    const out = await run('try { await pve.call("pve_nope", {}); } catch (e) { return "caught"; }');
    expect(out.result).toBe("caught");
  });

  it("refuses confirm-required tools unless confirmed, then injects confirm: true", async () => {
    received.length = 0;
    const refused = await run('return await pve.call("pve_delete", { id: 1, confirm: true });');
    expect(refused.ok).toBe(false);
    expect(refused.error?.message).toContain("pve_execute_confirmed");
    expect(received).toHaveLength(0);

    const allowed = await run('return await pve.call("pve_delete", { id: 1 });', { confirmed: true });
    expect(allowed.ok).toBe(true);
    expect(received).toEqual([{ name: "pve_delete", args: { id: 1, confirm: true } }]);
  });

  it("times out an infinite loop", async () => {
    const started = Date.now();
    const out = await run("while (true) {}", { timeoutMs: 1000 });
    expect(out.error?.code).toBe("CODE_TIMEOUT");
    expect(Date.now() - started).toBeLessThan(4000);
  });

  it("times out while a host call is still pending", async () => {
    const slow = new Map(tools);
    slow.set("pve_slow", fake({ name: "pve_slow", execute: () => new Promise(() => undefined) }));
    const started = Date.now();
    const out = await runSandbox({ code: 'return await pve.call("pve_slow", {});', tools: slow, confirmed: false, ctx, policy, timeoutMs: 1000 });
    expect(out.error?.code).toBe("CODE_TIMEOUT");
    expect(Date.now() - started).toBeLessThan(4000);
  });

  it("reports calls still in flight when the run times out", async () => {
    const slow = new Map(tools);
    slow.set(
      "pve_slow3s",
      fake({ name: "pve_slow3s", execute: () => new Promise((resolve) => setTimeout(() => resolve({ ok: true, data: 1, meta }), 3000)) })
    );
    const out = await runSandbox({ code: 'return await pve.call("pve_slow3s", {});', tools: slow, confirmed: false, ctx, policy, timeoutMs: 1000 });
    expect(out.error?.code).toBe("CODE_TIMEOUT");
    expect(out.error?.message).toContain("1 call(s) may still be running");
    expect(out.pending).toHaveLength(1);
    expect(out.pending?.[0]?.tool).toBe("pve_slow3s");
    expect(out.pending?.[0]?.ms).toBeGreaterThanOrEqual(0);
  });

  it("stops a memory bomb", async () => {
    const out = await run("const a = []; while (true) { a.push(new Array(100000).fill(1)); }", { timeoutMs: 20_000 });
    expect(out.ok).toBe(false);
    expect(out.error?.code).toBe("CODE_MEMORY_LIMIT");
  }, 30_000);

  it("enforces the call limit", async () => {
    const out = await run('for (let i = 0; i < 150; i++) { await pve.call("pve_echo", {}); } return "done";');
    expect(out.error?.code).toBe("CODE_CALL_LIMIT");
    expect(out.calls).toHaveLength(100);
  });

  it("reports syntax errors", async () => {
    const out = await run("return (;");
    expect(out.error?.code).toBe("CODE_SYNTAX_ERROR");
  });

  it("reports runtime errors", async () => {
    const out = await run('throw new Error("kaput");');
    expect(out.error).toEqual({ code: "CODE_RUNTIME_ERROR", message: "Error: kaput" });
  });

  it("truncates oversized results", async () => {
    const out = await run('const r = await pve.call("pve_big", {}); return r.data;');
    expect(out.ok).toBe(true);
    expect(out.truncated).toBe(true);
    expect((out.result as string).length).toBe(MAX_RESULT_CHARS);
  });

  it("exposes no process, require, fetch or host bridges", async () => {
    const out = await run("return [typeof process, typeof require, typeof fetch, typeof __hostCall, typeof __hostLog, typeof setTimeout];");
    expect(out.result).toEqual(["undefined", "undefined", "undefined", "undefined", "undefined", "undefined"]);
  });

  it("returns null for undefined results", async () => {
    const out = await run("const x = 1;");
    expect(out).toMatchObject({ ok: true, result: null });
  });

  it("disposes cleanly with live handles and pending calls (no assertion on teardown)", async () => {
    const out = await run('const p = pve.call("pve_echo", {}); return 1;');
    expect(out.ok).toBe(true);
    // Run repeatedly: a leaked handle makes quickjs assert on runtime dispose.
    for (let i = 0; i < 5; i++) {
      const again = await run('await Promise.all([pve.call("pve_echo", {}), pve.call("pve_nope", {}).catch(() => 0)]); return 2;');
      expect(again.result).toBe(2);
    }
  });
});
