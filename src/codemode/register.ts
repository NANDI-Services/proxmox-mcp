import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { asMcp, humanGateMeta } from "../server/mcpResult.js";
import type { PolicyEngine } from "../server/policy.js";
import type { ToolDescriptor, ToolExecutionContext } from "../server/toolMetadata.js";
import { CODE_EXECUTE_CONFIRMED_TOOL, CODE_EXECUTE_TOOL, CODE_SEARCH_TOOL } from "./constants.js";
import { DEFAULT_TIMEOUT_MS, runSandbox } from "./sandbox.js";
import { searchInputShape, searchTools } from "./search.js";

const executeInputShape = {
  code: z
    .string()
    .min(1)
    .max(20_000)
    .describe("Body of an async function. Use `await pve.call(toolName, args)`; `return` the value you want back."),
  timeoutMs: z
    .number()
    .int()
    .min(1000)
    .max(120_000)
    .optional()
    .describe(`Wall-clock limit in milliseconds (default ${DEFAULT_TIMEOUT_MS}).`)
};

const SANDBOX_NOTES =
  "Runs JavaScript in an isolated sandbox (no network, filesystem or process access). " +
  "`await pve.call(name, args)` resolves with the tool's `{ ok, data, error, meta }` and rejects only on an unknown or " +
  "disallowed tool or invalid arguments; `pve.tools` lists callable names; `Promise.all` works; max 100 calls per run. " +
  "On a timeout or failure, `pending` lists calls still running on Proxmox: check their state before retrying. " +
  "Find tool names and parameters with pve_search first.";

const codeModeAnnotations = (title: string, flags: { readOnly: boolean; destructive: boolean; idempotent: boolean }) => ({
  title,
  readOnlyHint: flags.readOnly,
  destructiveHint: flags.destructive,
  idempotentHint: flags.idempotent,
  openWorldHint: false
});

/**
 * Registers the Code Mode tools.
 *
 * `callable` must be the policy-filtered canonical catalog: it is the only set
 * the sandbox can reach, so policy cannot be bypassed from a script.
 *
 * PVE_TOOL_BLACKLIST also applies to the three Code Mode tools themselves: a
 * blacklisted one is not registered. PVE_TOOL_WHITELIST only governs the
 * callable catalog, never these tools.
 */
export const registerCodeModeTools = (
  server: McpServer,
  callable: readonly ToolDescriptor[],
  ctx: ToolExecutionContext,
  policy: PolicyEngine
): number => {
  const byName = new Map(callable.map((descriptor) => [descriptor.name, descriptor]));
  const hasConfirmTools = callable.some((descriptor) => descriptor.confirmRequired);
  const anyDestructiveWithoutConfirm = callable.some((descriptor) => descriptor.destructive && !descriptor.confirmRequired);
  let registered = 0;

  if (!policy.isBlocked(CODE_SEARCH_TOOL)) {
    server.registerTool(
      CODE_SEARCH_TOOL,
      {
        description:
          "Search the Proxmox operations available to pve_execute. Pass `query` and/or `category` to list matches " +
          "(compact params), `name` for one tool's full JSON Schema, or nothing for the category overview.",
        inputSchema: searchInputShape,
        annotations: codeModeAnnotations("Search Proxmox tools", { readOnly: true, destructive: false, idempotent: true }),
        _meta: { codeMode: true }
      },
      (args) => Promise.resolve(asMcp(searchTools(callable, args)))
    );
    registered += 1;
  }

  const registerExecute = (spec: {
    name: string;
    title: string;
    description: string;
    destructiveHint: boolean;
    meta: Record<string, unknown>;
    confirmed: boolean;
  }): void => {
    server.registerTool(
      spec.name,
      {
        description: spec.description,
        inputSchema: executeInputShape,
        annotations: codeModeAnnotations(spec.title, { readOnly: false, destructive: spec.destructiveHint, idempotent: false }),
        _meta: spec.meta
      },
      async (args) =>
        asMcp(await runSandbox({ code: args.code, timeoutMs: args.timeoutMs, tools: byName, confirmed: spec.confirmed, ctx, policy }))
    );
    registered += 1;
  };

  if (!policy.isBlocked(CODE_EXECUTE_TOOL)) {
    registerExecute({
      name: CODE_EXECUTE_TOOL,
      title: "Run Proxmox script",
      description:
        `${SANDBOX_NOTES} Tools that require confirmation (destructive operations) are NOT callable here; ` +
        `use ${CODE_EXECUTE_CONFIRMED_TOOL} for scripts that include them.`,
      destructiveHint: anyDestructiveWithoutConfirm,
      meta: { codeMode: true },
      confirmed: false
    });
  }

  if (hasConfirmTools && !policy.isBlocked(CODE_EXECUTE_CONFIRMED_TOOL)) {
    registerExecute({
      name: CODE_EXECUTE_CONFIRMED_TOOL,
      title: "Run Proxmox script (destructive, needs approval)",
      description:
        `${SANDBOX_NOTES} Use this only for scripts that include destructive or confirm-required operations: ` +
        "confirm-required tools become callable and are run with confirm=true, because the operator approving this " +
        "call approves the whole script. Every call prompts the operator.",
      destructiveHint: true,
      // Same gate as every confirm-required catalog tool.
      meta: { ...humanGateMeta({ confirmRequired: true }), codeMode: true },
      confirmed: true
    });
  }

  return registered;
};
