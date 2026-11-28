import { describe, expect, it } from "vitest";
import { searchTools } from "../../src/codemode/search.js";
import { PolicyEngine, type PolicySettings } from "../../src/server/policy.js";
import type { ToolDescriptor } from "../../src/server/toolMetadata.js";
import { toolCatalog } from "../../src/tools/catalog.js";

const settings = (over: Partial<PolicySettings> = {}): PolicySettings => ({
  accessTier: "full",
  categoryAllowlist: [],
  toolBlacklist: [],
  toolWhitelist: [],
  moduleMode: "advanced",
  toolMode: "code",
  ...over
});

const callable = (over: Partial<PolicySettings> = {}) => {
  const policy = new PolicyEngine(settings(over));
  return toolCatalog.filter((tool) => policy.shouldRegister(tool, "stdio"));
};

type Listing = { ok: boolean; total: number; tools: Array<{ name: string; params: Record<string, string> }> };

describe("pve_search", () => {
  it("returns the full JSON Schema for an exact name, without confirm or $schema", () => {
    const out = searchTools(callable(), { name: "pve_qemu_delete" }) as { ok: boolean; tool: { name: string; params: Record<string, unknown> } };
    expect(out.ok).toBe(true);
    expect(out.tool.name).toBe("pve_qemu_delete");
    expect(out.tool.params.type).toBe("object");
    expect(out.tool.params.$schema).toBeUndefined();
    expect(Object.keys(out.tool.params.properties as object)).not.toContain("confirm");
    expect(Object.keys(out.tool.params.properties as object)).toContain("vmid");
  });

  it("reports an unknown exact name", () => {
    const out = searchTools(callable(), { name: "nope" }) as { ok: boolean };
    expect(out.ok).toBe(false);
  });

  it("ranks name hits above description hits and uses compact params for lists", () => {
    const out = searchTools(callable(), { query: "list qemu vms" }) as Listing;
    expect(out.tools[0]?.name).toBe("pve_list_qemu_vms");
    expect(out.tools[0]?.params).toEqual({ node: "string" });
  });

  it("lists required params with their types", () => {
    const list = searchTools(callable(), { query: "pve_get_qemu_status" }) as Listing;
    expect(list.tools[0]?.params).toEqual({ node: "string", vmid: "integer" });
  });

  it("filters by category and honours limit", () => {
    const out = searchTools(callable(), { category: "lxc", limit: 3 }) as Listing;
    expect(out.tools).toHaveLength(3);
    expect(out.total).toBeGreaterThan(3);
    const all = searchTools(callable(), { category: "lxc", limit: 50 }) as Listing;
    expect(all.tools.every((tool) => toolCatalog.find((t) => t.name === tool.name)?.category === "lxc")).toBe(true);
  });

  it("lists categories with counts when there is no query", () => {
    const out = searchTools(callable(), {}) as { categories: Record<string, number>; note: string };
    expect(out.categories.qemu).toBeGreaterThan(0);
    expect(out.note).toContain("pve.call");
  });

  it("never lists tools that policy filtered out", () => {
    const readOnly = callable({ accessTier: "read-only" });
    const out = searchTools(readOnly, { query: "delete", limit: 50 }) as Listing;
    expect(out.tools.map((tool) => tool.name)).not.toContain("pve_qemu_delete");
    const exact = searchTools(readOnly, { name: "pve_qemu_delete" }) as { ok: boolean };
    expect(exact.ok).toBe(false);

    const blocked = callable({ toolBlacklist: ["pve_list_nodes"] });
    expect((searchTools(blocked, { query: "pve_list_nodes" }) as Listing).tools.map((t) => t.name)).not.toContain("pve_list_nodes");
  });

  it("does not list aliases", () => {
    const out = searchTools(callable(), { query: "listNodes" }) as Listing;
    expect(out.tools.map((tool) => tool.name)).not.toContain("listNodes");
  });

  it("ranks deprecated tools after non-deprecated ones and flags them", () => {
    const base = toolCatalog.find((tool) => tool.name === "pve_list_nodes") as ToolDescriptor;
    const old = { ...base, name: "pve_zzz_widget_widget", description: "widget widget", deprecated: true };
    const fresh = { ...base, name: "pve_aaa_other", description: "widget", deprecated: undefined };
    const out = searchTools([old, fresh], { query: "widget" }) as { tools: Array<{ name: string; deprecated?: boolean }> };
    expect(out.tools.map((tool) => tool.name)).toEqual(["pve_aaa_other", "pve_zzz_widget_widget"]);
    expect(out.tools[0]?.deprecated).toBeUndefined();
    expect(out.tools[1]?.deprecated).toBe(true);
  });
});

// Queries a model actually writes, against the real catalog. Each case failed
// before ranking learned the catalog's vocabulary (qemu/lxc), whole-word
// matching and read intent.
describe("pve_search ranking on real queries", () => {
  const names = (query: string, limit = 5): string[] =>
    (searchTools(callable(), { query, limit }) as Listing).tools.map((tool) => tool.name);
  const tiers = new Map(toolCatalog.map((tool) => [tool.name, tool.accessTier]));

  it.each([
    ["storage status", "pve_get_storage_status"],
    ["vm status", "pve_get_qemu_status"],
    ["list vms", "pve_list_qemu_vms"],
    ["delete vm", "pve_qemu_delete"],
    ["snapshot vm", "pve_qemu_create_snapshot"],
    ["stop container", "pve_stop_lxc_container"],
    ["list containers", "pve_list_lxc_containers"],
    ["create storage", "pve_create_storage"]
  ])("'%s' ranks %s first", (query, expected) => {
    expect(names(query)[0]).toBe(expected);
  });

  it("ranks reads before writes for a query that does not ask to change anything", () => {
    for (const query of ["storage status", "vm status", "firewall rules", "node syslog"]) {
      const isRead = names(query).map((name) => tiers.get(name) === "read-only");
      expect(isRead[0], query).toBe(true);
      // Once a write appears, no read follows it.
      expect(isRead.slice(isRead.indexOf(false) === -1 ? isRead.length : isRead.indexOf(false)), query).not.toContain(true);
    }
  });

  it("matches whole words, so 'vm' does not pull in 'vmid'", () => {
    expect(names("vm status", 50)).not.toContain("pve_get_next_vmid");
  });
});
