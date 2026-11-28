import type { ToolDescriptor } from "./toolMetadata.js";

export const asMcp = (value: unknown) => ({
  content: [
    {
      type: "text" as const,
      text: JSON.stringify(value, null, 2)
    }
  ]
});

export const toolAnnotations = (descriptor: ToolDescriptor) => ({
  title: descriptor.title ?? descriptor.name,
  readOnlyHint: descriptor.accessTier === "read-only",
  destructiveHint: descriptor.destructive,
  idempotentHint: descriptor.idempotent,
  openWorldHint: false
});

/**
 * Forces the client to put a human in front of every destructive call.
 *
 * `confirmRequired` alone cannot do this: the `confirm=true` it asks for is
 * supplied by the agent, not by a person, so a model that reads the rejection
 * simply retries with the flag set. It guards against an accident, not against
 * a confident agent.
 *
 * This annotation is answered by the operator instead. A client that honours it
 * prompts on every call even in permission modes that skip prompts, offers no
 * "don't ask again", and ignores allow rules and hook approvals for the tool --
 * so the person who pressed enter is the one who authorised the deletion.
 *
 * Emitted only when true: any other value is ignored by spec, and an explicit
 * `false` would read like a considered exemption rather than a plain no.
 */
export const humanGateMeta = (descriptor: Pick<ToolDescriptor, "confirmRequired">): Record<string, true> =>
  descriptor.confirmRequired ? { "anthropic/requiresUserInteraction": true } : {};
