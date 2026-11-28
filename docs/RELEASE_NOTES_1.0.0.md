# nandi-proxmox-mcp 1.0.0: Code Mode

**Breaking change.** After upgrading, an MCP client sees three tools instead of about 160. Nothing was
removed: every operation from 0.x is still there, now reached through a script instead of as an
individual tool. If something you rely on calls `pve_list_nodes` (or any other catalog tool) by name,
set `PVE_TOOL_MODE=classic` and it works exactly as in 0.4.1.

## Why

In 0.x every Proxmox operation was its own MCP tool. The client loaded all of their definitions
(about 105,000 characters) into the model's context at the start of every session, whether the
conversation touched Proxmox or not, and every API call was one model round trip: listing the VMs of a
five-node cluster took six.

Code Mode, a pattern [introduced by Cloudflare](https://blog.cloudflare.com/code-mode/) for MCP,
replaces that with a search tool and a code runner. The model looks up only the operations it needs and
writes one short JavaScript snippet that calls them, so loops, filtering and fan-out across nodes run in
a sandbox instead of in the conversation. Measured on the same server: the tool list drops from about
105,700 to about 3,800 characters (96% less), and the five-node example becomes a single call.

## What changes

- **New default surface (`PVE_TOOL_MODE=code`).** The server registers:
  - `pve_search`: finds catalog operations by words (`query`), `category`, or exact `name`, with their
    parameters. Deprecated legacy operations are listed last and flagged.
  - `pve_execute`: runs a JavaScript function body in a QuickJS (WebAssembly) sandbox. Inside it,
    `await pve.call(name, args)` calls any catalog operation policy allows, `Promise.all` works, and
    `console.log` output is returned. Operations that require confirmation are not callable here.
  - `pve_execute_confirmed`: the same, for scripts that include destructive or confirm-required
    operations. It prompts the operator on every call; the approval covers the whole script.
- **`PVE_TOOL_MODE`** selects the surface: `code` (default), `classic` (0.x behaviour, one tool per
  operation, aliases included) or `both`.
- **`setup` writes `PVE_TOOL_MODE` explicitly** into the client config, and takes `--tool-mode`.
- **Prompt recipes are not offered in Code Mode**, because they tell the model to call tools by name.
  They are still registered in `classic` and `both`.

## What does not change

- The catalog: same operations, same parameters, same results (`{ ok, data, error, meta }`).
- Policy: `PVE_ACCESS_TIER`, `PVE_MODULE_MODE`, `PVE_CATEGORIES`, `PVE_TOOL_WHITELIST` and
  `PVE_TOOL_BLACKLIST` decide which operations a script can call, exactly as they decided which tools
  were registered. `PVE_TOOL_BLACKLIST` can additionally remove any of the three Code Mode tools.
- Every call from a script goes through the same pipeline as a direct tool call: schema validation,
  argument guards, confirmation guard, timeout and retry policy.
- The human gate. In Claude Code 2.1.199 and later `pve_execute_confirmed` carries
  `anthropic/requiresUserInteraction`, and `setup` / `harden` write a matching `permissions.ask` rule
  for older clients. In `classic` mode the 47 confirm-required tools keep their own gate.
- Credentials, transports, HTTP hardening and SSH behaviour.

## Sandbox limits

A `pve_execute` run has no network, filesystem, environment variables or `require`, and never sees the
API token: it only receives operation results. Each run is capped at 100 `pve.call` invocations, a
64 MB heap, a wall-clock timeout (`timeoutMs`, default 30 s, maximum 120 s) and 100 KB of output. If a
run times out while an operation is still in progress on Proxmox, the result lists it under `pending`;
check the cluster state before retrying, because the operation may still complete.

## Upgrading

**npx users (`npx nandi-proxmox-mcp run`)** get 1.0.0 on the next client start. To review it first, pin
the version in the client config (`nandi-proxmox-mcp@0.4.1`).

**To keep the 0.x behaviour**, add to the server's `env` in `.mcp.json` / `.vscode/mcp.json`:

```json
"PVE_TOOL_MODE": "classic"
```

**To adopt Code Mode deliberately**, re-run `npx nandi-proxmox-mcp setup` (or add
`"PVE_TOOL_MODE": "code"`), then run `npx nandi-proxmox-mcp harden` so `.claude/settings.json` gets the
`ask` rule for `pve_execute_confirmed`. Permission rules naming individual catalog tools
(`mcp__<server>__pve_qemu_delete`) do nothing in Code Mode, because those tools are not registered.
Gate destructive work with the rule for `pve_execute_confirmed` instead.

**Agents, skills or docs that name tools** (`call pve_list_qemu_vms`) should be rewritten as scripts:

```js
const nodes = await pve.call("pve_list_nodes", {});
const perNode = await Promise.all(
  nodes.data.map((n) => pve.call("pve_list_qemu_vms", { node: n.node }))
);
return perNode.flatMap((r, i) =>
  (r.data ?? []).map((vm) => ({ node: nodes.data[i].node, vmid: vm.vmid, name: vm.name, status: vm.status }))
);
```

## New dependency

`quickjs-emscripten` 0.32.0 (pure WebAssembly, no native build step), for the sandbox.
