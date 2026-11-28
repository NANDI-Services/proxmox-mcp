import type { ToolResult } from "../guardian/result.js";
import type { PolicyEngine } from "./policy.js";
import type { ToolDescriptor, ToolExecutionContext } from "./toolMetadata.js";

export type InvokeOptions = {
  ctx: ToolExecutionContext;
  policy: PolicyEngine;
  /** Name the caller used (canonical name or alias); reported in `meta.tool`. */
  toolLabel: string;
  /** Canonical name when `toolLabel` is an alias; reported in `meta.aliasFor`. */
  aliasFor?: string;
};

export type RejectionCode = "TOOL_INPUT_REJECTED" | "CONFIRMATION_REQUIRED";

export type RejectionEnvelope = {
  ok: false;
  error: { code: RejectionCode; message: string; hint?: string; impact?: string };
  meta: { tool: string; aliasFor?: string };
};

export const isRejection = (value: unknown): value is RejectionEnvelope => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const code = (value as { error?: { code?: unknown } }).error?.code;
  return code === "TOOL_INPUT_REJECTED" || code === "CONFIRMATION_REQUIRED";
};

/**
 * The per-call pipeline shared by canonical tools, aliases and the Code Mode
 * sandbox: argGuard, then confirmation guard, then execute.
 */
export const invokeTool = async (
  descriptor: ToolDescriptor,
  args: Record<string, unknown>,
  { ctx, policy, toolLabel, aliasFor }: InvokeOptions
): Promise<ToolResult<unknown> | RejectionEnvelope> => {
  const meta = aliasFor === undefined ? { tool: toolLabel } : { tool: toolLabel, aliasFor };

  if (descriptor.argGuard) {
    const validation = descriptor.argGuard(args);
    if (!validation.ok) {
      return {
        ok: false,
        error: {
          code: "TOOL_INPUT_REJECTED",
          message: validation.message ?? "Input rejected by tool guard.",
          hint: validation.hint
        },
        meta
      };
    }
  }

  const guard = policy.guardConfirmation(descriptor, args);
  if (!guard.ok) {
    return {
      ok: false,
      error: {
        code: "CONFIRMATION_REQUIRED",
        message: guard.message ?? "",
        hint: "Re-run with confirm=true to execute this operation.",
        impact: guard.impact
      },
      meta
    };
  }

  return descriptor.execute(args, ctx);
};
