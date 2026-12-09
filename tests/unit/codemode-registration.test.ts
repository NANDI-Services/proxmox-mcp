import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import { startMcpServerForTest, unreachableConfig } from "../helpers/inProcessServer.js";

const GATE_KEY = "anthropic/requiresUserInteraction";
const CODE_TOOLS = ["pve_search", "pve_execute", "pve_execute_confirmed"];

type ListedTool = { name: string; _meta?: Record<string, unknown> };

let client: Client | undefined;

const connect = async (env: Record<string, string>) => {
  // Registration reads the environment, so set it before building the server.
  Object.assign(process.env, env);
  const server = startMcpServerForTest({ ...unreachableConfig(), sshStrategy: "auto" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "codemode-test", version: "0.0.0" }, { capabilities: {} });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  const tools = ((await client.listTools()) as { tools: ListedTool[] }).tools;
  const prompts = (await client.listPrompts()).prompts;
  return { tools, prompts, names: tools.map((tool) => tool.name) };
};

afterEach(async () => {
  await client?.close();
  client = undefined;
  delete process.env.PVE_TOOL_MODE;
  delete process.env.PVE_ACCESS_TIER;
  delete process.env.PVE_MODULE_MODE;
  delete process.env.PVE_TOOL_BLACKLIST;
});

describe("code mode registration", () => {
  it("exposes exactly the three code-mode tools at tier full / advanced", async () => {
    const { names, prompts } = await connect({ PVE_TOOL_MODE: "code", PVE_ACCESS_TIER: "full", PVE_MODULE_MODE: "advanced" });
    expect([...names].sort()).toEqual([...CODE_TOOLS].sort());
    // Recipes tell the model to call tools by name, which do not exist here.
    expect(prompts).toEqual([]);
  });

  it("puts the human gate on pve_execute_confirmed only, on the wire", async () => {
    const { tools } = await connect({ PVE_TOOL_MODE: "code", PVE_ACCESS_TIER: "full", PVE_MODULE_MODE: "advanced" });
    const gated = tools.filter((tool) => tool._meta?.[GATE_KEY] === true).map((tool) => tool.name);
    expect(gated).toEqual(["pve_execute_confirmed"]);
  });

  it("omits pve_execute_confirmed when nothing confirm-required is callable", async () => {
    const { names } = await connect({ PVE_TOOL_MODE: "code", PVE_ACCESS_TIER: "read-only", PVE_MODULE_MODE: "advanced" });
    expect([...names].sort()).toEqual(["pve_execute", "pve_search"]);
  });

  it("skips a code-mode tool named in PVE_TOOL_BLACKLIST", async () => {
    const { names } = await connect({
      PVE_TOOL_MODE: "code",
      PVE_ACCESS_TIER: "full",
      PVE_MODULE_MODE: "advanced",
      PVE_TOOL_BLACKLIST: "pve_execute_confirmed"
    });
    expect([...names].sort()).toEqual(["pve_execute", "pve_search"]);
  });

  it("leaves classic mode unchanged: no code-mode tools", async () => {
    const { names } = await connect({ PVE_TOOL_MODE: "classic", PVE_ACCESS_TIER: "full", PVE_MODULE_MODE: "advanced" });
    expect(names.filter((name) => CODE_TOOLS.includes(name))).toEqual([]);
    expect(names).toContain("pve_qemu_delete");
  });

  it("is the default surface: PVE_TOOL_MODE unset exposes exactly the three code-mode tools", async () => {
    delete process.env.PVE_TOOL_MODE;
    const { names, tools } = await connect({ PVE_ACCESS_TIER: "full", PVE_MODULE_MODE: "advanced" });
    expect([...names].sort()).toEqual([...CODE_TOOLS].sort());
    expect(tools.filter((tool) => tool._meta?.[GATE_KEY] === true).map((tool) => tool.name)).toEqual(["pve_execute_confirmed"]);
  });

  it("defaults to read-only when PVE_ACCESS_TIER is unset: nothing confirm-required is callable", async () => {
    delete process.env.PVE_ACCESS_TIER;
    const { names } = await connect({ PVE_TOOL_MODE: "code", PVE_MODULE_MODE: "advanced" });
    expect([...names].sort()).toEqual(["pve_execute", "pve_search"]);
  });

  it("registers both sets in both mode", async () => {
    const { names, tools } = await connect({ PVE_TOOL_MODE: "both", PVE_ACCESS_TIER: "full", PVE_MODULE_MODE: "advanced" });
    for (const name of [...CODE_TOOLS, "pve_qemu_delete", "stopVM"]) {
      expect(names).toContain(name);
    }
    expect(tools.find((tool) => tool.name === "pve_execute_confirmed")?._meta?.[GATE_KEY]).toBe(true);
    expect(tools.find((tool) => tool.name === "pve_execute")?._meta?.[GATE_KEY]).toBeUndefined();
    expect(tools.find((tool) => tool.name === "pve_search")?._meta?.[GATE_KEY]).toBeUndefined();
  });

  it("rejects an unknown PVE_TOOL_MODE instead of silently falling back", async () => {
    await expect(connect({ PVE_TOOL_MODE: "turbo" })).rejects.toThrow();
  });

  it("runs a script end to end through the wire", async () => {
    await connect({ PVE_TOOL_MODE: "code", PVE_ACCESS_TIER: "full", PVE_MODULE_MODE: "advanced" });
    const reply = (await client?.callTool({ name: "pve_execute", arguments: { code: 'return pve.tools.length > 100;' } })) as {
      content: Array<{ text: string }>;
    };
    const parsed = JSON.parse(reply.content[0]?.text ?? "{}") as { ok: boolean; result: unknown };
    expect(parsed).toMatchObject({ ok: true, result: true });
    // The sandbox refuses confirm-required tools in the ungated tool.
    const refused = (await client?.callTool({
      name: "pve_execute",
      arguments: { code: 'return await pve.call("pve_qemu_delete", { node: "n", vmid: 100 });' }
    })) as { content: Array<{ text: string }> };
    expect(refused.content[0]?.text).toContain("pve_execute_confirmed");
  });
});
