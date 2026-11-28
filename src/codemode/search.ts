import { z } from "zod";
import { toolCategoryValues, type ToolDescriptor } from "../server/toolMetadata.js";

export const searchInputShape = {
  query: z.string().max(200).optional().describe("Words to look for in tool names, descriptions and categories."),
  category: z.enum(toolCategoryValues).optional().describe("Restrict results to one category."),
  name: z.string().min(1).max(100).optional().describe("Exact tool name; returns the full parameter JSON Schema."),
  limit: z.number().int().min(1).max(50).optional().describe("Max results (default 15).")
};

export type SearchInput = z.infer<z.ZodObject<typeof searchInputShape>>;

type ToolSummary = {
  name: string;
  description: string;
  category: string;
  accessTier: string;
  destructive: boolean;
  confirmRequired: boolean;
  idempotent: boolean;
  deprecated?: true;
  params: unknown;
};

const DEFAULT_LIMIT = 15;

/** Parameters the sandbox handles itself; the model never passes them. */
const HIDDEN_PARAMS = new Set(["confirm"]);

const visibleShape = (descriptor: ToolDescriptor): Record<string, z.ZodTypeAny> =>
  Object.fromEntries(Object.entries(descriptor.inputShape).filter(([key]) => !HIDDEN_PARAMS.has(key)));

// The catalog is static, so each descriptor's JSON Schema is generated once.
const fullSchemas = new WeakMap<ToolDescriptor, unknown>();

const fullSchema = (descriptor: ToolDescriptor): unknown => {
  let schema = fullSchemas.get(descriptor);
  if (schema === undefined) {
    const { $schema: _ignored, ...rest } = z.toJSONSchema(z.object(visibleShape(descriptor))) as Record<string, unknown>;
    schema = rest;
    fullSchemas.set(descriptor, schema);
  }
  return schema;
};

const compactParams = (descriptor: ToolDescriptor): Record<string, string> => {
  const schema = fullSchema(descriptor) as {
    properties?: Record<string, { type?: string | string[]; enum?: unknown[] }>;
    required?: string[];
  };
  const required = new Set(schema.required ?? []);
  const out: Record<string, string> = {};
  for (const [key, prop] of Object.entries(schema.properties ?? {})) {
    const type = Array.isArray(prop.type) ? prop.type.join("|") : (prop.type ?? (prop.enum ? "enum" : "any"));
    out[key] = `${type}${required.has(key) ? "" : "?"}`;
  }
  return out;
};

const summarize = (descriptor: ToolDescriptor, full: boolean): ToolSummary => ({
  name: descriptor.name,
  description: descriptor.description,
  category: descriptor.category,
  accessTier: descriptor.accessTier,
  destructive: descriptor.destructive,
  confirmRequired: descriptor.confirmRequired,
  idempotent: descriptor.idempotent,
  ...(descriptor.deprecated === true ? { deprecated: true as const } : {}),
  params: full ? fullSchema(descriptor) : compactParams(descriptor)
});

const tokenize = (value: string): string[] => value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/**
 * Searches the callable catalog. `tools` must already be policy-filtered, so a
 * tool the server would not register is never advertised here either.
 */
export const searchTools = (tools: readonly ToolDescriptor[], input: SearchInput): unknown => {
  if (input.name !== undefined) {
    const found = tools.find((tool) => tool.name === input.name);
    if (!found) {
      return { ok: false, error: { code: "TOOL_NOT_FOUND", message: `No callable tool named '${input.name}'. Search by query instead.` } };
    }
    return { ok: true, tool: summarize(found, true) };
  }

  const pool = input.category ? tools.filter((tool) => tool.category === input.category) : tools;
  const tokens = tokenize(input.query ?? "");

  if (tokens.length === 0 && !input.category) {
    const counts: Record<string, number> = {};
    for (const tool of tools) {
      counts[tool.category] = (counts[tool.category] ?? 0) + 1;
    }
    return {
      ok: true,
      categories: counts,
      note:
        "Pass `query` and/or `category` to list tools, or `name` for one tool's full parameter schema. " +
        "Call tools from pve_execute with `await pve.call(name, args)`."
    };
  }

  const limit = input.limit ?? DEFAULT_LIMIT;
  const scored = pool
    .map((tool) => {
      const name = tool.name.toLowerCase();
      const rest = `${tool.description} ${tool.category}`.toLowerCase();
      let score = 0;
      let matched = 0;
      for (const token of tokens) {
        const inName = name.includes(token);
        const inRest = rest.includes(token);
        if (inName) score += 3;
        if (inRest) score += 1;
        if (inName || inRest) matched += 1;
      }
      return { tool, score, matched };
    })
    .filter((entry) => tokens.length === 0 || entry.matched > 0)
    .sort((a, b) => Number(a.tool.deprecated === true) - Number(b.tool.deprecated === true) || b.matched - a.matched || b.score - a.score || a.tool.name.localeCompare(b.tool.name));

  return {
    ok: true,
    total: scored.length,
    tools: scored.slice(0, limit).map((entry) => summarize(entry.tool, false))
  };
};
