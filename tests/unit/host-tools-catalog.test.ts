import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { toolCatalog } from "../../src/tools/catalog.js";
import { hostDiagnosticIds } from "../../src/tools/hostDiagnostics.js";
import { PolicyEngine, type PolicySettings } from "../../src/server/policy.js";
import type { ToolDescriptor, ToolExecutionContext } from "../../src/server/toolMetadata.js";

const tool = (name: string): ToolDescriptor => {
  const found = toolCatalog.find((candidate) => candidate.name === name);
  if (!found) {
    throw new Error(`${name} is missing from toolCatalog`);
  }
  return found;
};

const policy = (overrides: Partial<PolicySettings>): PolicyEngine =>
  new PolicyEngine({
    accessTier: "full",
    categoryAllowlist: [],
    toolBlacklist: [],
    toolWhitelist: [],
    moduleMode: "advanced",
    toolMode: "classic",
    ...overrides
  });

describe("pve_run_host_diagnostic descriptor", () => {
  const descriptor = tool("pve_run_host_diagnostic");

  it("is a read, so it never asks a human and may be retried", () => {
    expect(descriptor.destructive).toBe(false);
    expect(descriptor.confirmRequired).toBe(false);
    expect(descriptor.idempotent).toBe(true);
  });

  it("keeps its legacy alias", () => {
    expect(descriptor.aliases).toEqual(["runHostDiagnostic"]);
  });

  it("only accepts allowlisted ids at the schema boundary", () => {
    const schema = z.object(descriptor.inputShape);

    for (const id of hostDiagnosticIds) {
      expect(schema.safeParse({ diagnostic: id }).success).toBe(true);
    }
    expect(schema.safeParse({ diagnostic: "cat /etc/shadow" }).success).toBe(false);
    expect(schema.safeParse({ diagnostic: "constructor" }).success).toBe(false);
    expect(schema.safeParse({}).success).toBe(false);
  });

  it("is hidden from read-only installs and from core mode", () => {
    expect(policy({ accessTier: "read-only" }).shouldRegister(descriptor, "stdio")).toBe(false);
    expect(policy({ moduleMode: "core" }).shouldRegister(descriptor, "stdio")).toBe(false);
    expect(policy({ accessTier: "read-execute" }).shouldRegister(descriptor, "stdio")).toBe(true);
  });
});

describe("read-only endpoints added with host diagnostics", () => {
  const cases = [
    { name: "pve_get_cluster_tfa", path: "/api2/json/access/tfa", args: {}, module: "advanced" },
    {
      name: "pve_get_node_certificates",
      path: "/api2/json/nodes/{node}/certificates/info",
      args: { node: "pve1" },
      module: "core"
    },
    {
      name: "pve_get_node_subscription",
      path: "/api2/json/nodes/{node}/subscription",
      args: { node: "pve1" },
      module: "core"
    }
  ] as const;

  it.each(cases)("$name is a retryable read visible to read-only installs", ({ name, module }) => {
    const descriptor = tool(name);

    expect(descriptor.accessTier).toBe("read-only");
    expect(descriptor.module).toBe(module);
    expect(descriptor.destructive).toBe(false);
    expect(descriptor.confirmRequired).toBe(false);
    expect(descriptor.idempotent).toBe(true);
    expect(policy({ accessTier: "read-only" }).shouldRegister(descriptor, "stdio")).toBe(true);
  });

  it.each(cases)("$name sends a GET to $path", async ({ name, path, args }) => {
    const requestEndpoint = vi.fn().mockResolvedValue({ any: "payload" });
    const ctx = { client: { requestEndpoint } } as unknown as ToolExecutionContext;

    const result = await tool(name).execute(args, ctx);

    expect(result.ok).toBe(true);
    expect(requestEndpoint).toHaveBeenCalledTimes(1);
    const [endpoint, sentArgs] = requestEndpoint.mock.calls[0] ?? [];
    expect(endpoint).toMatchObject({ method: "GET", path });
    expect(sentArgs).toEqual(args);
  });

  it("requires node exactly where the path has one", () => {
    expect(z.object(tool("pve_get_cluster_tfa").inputShape).safeParse({}).success).toBe(true);
    for (const name of ["pve_get_node_certificates", "pve_get_node_subscription"]) {
      const schema = z.object(tool(name).inputShape);
      expect(schema.safeParse({}).success).toBe(false);
      expect(schema.safeParse({ node: "pve1" }).success).toBe(true);
    }
  });
});
