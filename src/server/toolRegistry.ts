import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ProxmoxClient } from "../proxmox/client.js";
import { NodeRouter } from "../ssh/nodeRouter.js";
import type { RuntimeConfig } from "../config/validate.js";
import { toolCatalog } from "../tools/catalog.js";
import { loadPolicySettings, PolicyEngine } from "./policy.js";
import { asMcp, humanGateMeta, toolAnnotations } from "./mcpResult.js";
import { invokeTool } from "./invokeTool.js";
import { logger } from "../logging/logger.js";
import { registerCodeModeTools } from "../codemode/register.js";

type RegistryOptions = {
  transport: "stdio" | "http";
};

export const registerTools = (server: McpServer, config: RuntimeConfig, options: RegistryOptions): Set<string> => {
  const proxmoxClient = new ProxmoxClient(config);
  const ssh = {
    host: config.sshHost,
    port: config.sshPort,
    user: config.sshUser,
    keyPath: config.sshKeyPath,
    timeoutMs: 20_000
  };

  // One router per server instance so the discovered per-node route stays
  // cached for the process lifetime instead of being probed on every call.
  const router = new NodeRouter(proxmoxClient, config);

  const settings = loadPolicySettings();
  const toolMode = settings.toolMode;
  const policy = new PolicyEngine(settings);
  const toolContext = { client: proxmoxClient, ssh, router, transport: options.transport };
  let registered = 0;
  // Which canonical tools survived policy filtering. Prompt recipes are gated
  // on this so a read-only install is never offered a recipe it cannot run.
  const registeredNames = new Set<string>();

  // Canonical tools that survived policy: the classic registration set, and the
  // only set the Code Mode sandbox can call.
  const callable = toolCatalog.filter((descriptor) => policy.shouldRegister(descriptor, options.transport));

  if (toolMode !== "classic") {
    registered += registerCodeModeTools(server, callable, toolContext, policy);
  }

  // In `code` mode no per-catalog tools (nor aliases) are registered. The
  // returned name set is then empty, so prompt recipes -- which tell the model
  // to call tools by name -- are skipped rather than left pointing at nothing.
  const catalogTools = toolMode === "code" ? [] : callable;

  for (const descriptor of catalogTools) {
    server.registerTool(
      descriptor.name,
      {
        description: descriptor.description,
        inputSchema: descriptor.inputShape,
        annotations: toolAnnotations(descriptor),
        _meta: {
          ...humanGateMeta(descriptor),
          category: descriptor.category,
          accessTier: descriptor.accessTier,
          destructive: descriptor.destructive,
          confirmRequired: descriptor.confirmRequired,
          idempotent: descriptor.idempotent,
          transport: descriptor.transport,
          module: descriptor.module,
          deprecated: descriptor.deprecated === true
        }
      },
      async (args) =>
        asMcp(await invokeTool(descriptor, args as Record<string, unknown>, { ctx: toolContext, policy, toolLabel: descriptor.name }))
    );
    registered += 1;
    registeredNames.add(descriptor.name);

    for (const alias of descriptor.aliases ?? []) {
      server.registerTool(
        alias,
        {
          description: `${descriptor.description} (alias for ${descriptor.name})`,
          inputSchema: descriptor.inputShape,
          annotations: toolAnnotations(descriptor),
          _meta: {
            // The alias is a separate tool name on the wire, so it needs the
            // gate in its own right: without this, `stopVM` would execute
            // unprompted while `pve_stop_qemu_vm` asks.
            ...humanGateMeta(descriptor),
            aliasFor: descriptor.name,
            deprecated: true
          }
        },
        async (args) =>
          asMcp(
            await invokeTool(descriptor, args as Record<string, unknown>, {
              ctx: toolContext,
              policy,
              toolLabel: alias,
              aliasFor: descriptor.name
            })
          )
      );
      registered += 1;
    }
  }

  logger.info("Tool registry initialized", { registered, transport: options.transport, toolMode });
  return registeredNames;
};
