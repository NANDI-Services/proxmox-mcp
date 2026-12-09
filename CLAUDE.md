# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

`AGENTS.md` holds the release runbook and the documentation sync gate. Follow it for anything release- or commit-adjacent; it is not repeated here.

## What this is

An MCP server that operates real Proxmox VE infrastructure. It is published to npm as `nandi-proxmox-mcp` for other admins to install against **their own** clusters — this repo is the tool, not one person's installation. Changes are judged by whether a stranger can install and run them.

TypeScript, ESM (`"type": "module"`), Node >= 20.

## Commands

```bash
npm ci                    # deps (lockfile-exact)
npm run lint              # eslint, type-aware
npm run typecheck         # tsc --noEmit
npm run build             # tsc -p tsconfig.build.json -> dist/
npm test                  # unit + integration. No Docker needed.
npm run test:e2e          # e2e against the Docker emulator (see Testing)
npm run validate:release  # manifest + package metadata + descriptor sync
npm run docs:tools        # regenerate docs/TOOLS.md (CI fails on drift)
```

Run a single test file or case:

```bash
npx vitest run tests/unit/retry-policy.test.ts
npx vitest run -t "does not retry a non-idempotent create"
npx vitest run -c vitest.e2e.config.ts tests/e2e/cluster-routing.e2e.test.ts
```

### The CLI has an interactive path that is easy to disable by accident

`setup` chooses between the wizard and the scripted path via `hasCliOverrides`, which looks **only** at `--proxmox-host`, `--proxmox-user`, `--token-name` and `--token-secret`. It cannot go back to asking "was any option defined?": commander supplies defaults for `--proxmox-realm` and `--scope`, so that test is always true and the bare `nandi-proxmox-mcp setup` dies with "missing required options" instead of prompting. `tests/unit/setupWizard.test.ts` pins this.

The wizard takes an injectable `Prompt` and `probe` (`ask(options, deps)`) so it can be driven by a test. Piping a file into the real readline does not work — readline flushes every line at once, lines arriving between two questions are dropped, and the process then exits cleanly having answered nothing, which reads as a hang.

## Architecture

### Tools are data, not handlers

All ~147 tools are descriptors in one array, `toolCatalog` in `src/tools/catalog.ts`. Almost every one is built by the `apiTool()` helper from an `EndpointDescriptor` (method + path + params); the rest are the six SSH-backed tools. `src/server/toolRegistry.ts` walks that array and registers each with the MCP SDK.

**Adding a Proxmox endpoint means adding a descriptor, not writing a function.** After any catalog change run `npm run docs:tools` — CI regenerates `docs/TOOLS.md` and fails on any diff.

`registerTools` returns the set of canonical tool names that survived policy filtering. `src/server/prompts.ts` uses it: each prompt recipe declares the tools it needs and is skipped when they are absent, so a `read-only` install is never offered a recipe it cannot run. A recipe naming a tool that does not exist fails silently by simply never registering — `tests/unit/prompts.test.ts` pins every name against `toolCatalog` for that reason.

### Code Mode is the default surface

Since 1.0.0 `PVE_TOOL_MODE` defaults to `code` (`classic` and `both` remain; `setup` writes `PVE_TOOL_MODE` explicitly, `--tool-mode`). The server then registers only three tools: `pve_search`, `pve_execute` and `pve_execute_confirmed`, instead of the catalog one by one. Tests and probes that need the full catalog must set `PVE_TOOL_MODE=classic` before building the server.

- The callable set is the **policy-filtered catalog**: whatever tier, module mode and allow/block lists would have registered in classic is what scripts can call, nothing more.
- The sandbox lives in `src/codemode/` (`sandbox.ts` runs the script, `search.ts` backs `pve_search`, `register.ts` wires the three tools).
- `invokeTool` (`src/server/invokeTool.ts`) is the pipeline shared with classic registration: `argGuard`, the confirmation guard, then `descriptor.execute` (which is where `runGuarded` applies). Code Mode adds no second path to a Proxmox call.
- The human gate sits on `pve_execute_confirmed` only (same `anthropic/requiresUserInteraction` `_meta`). `pve_execute` refuses confirm-required tools; the confirmed tool is omitted when nothing confirm-required is callable.
- Prompts are **not** registered in code mode: recipes tell the model to call tools by name, and those names do not exist on the wire.

### Every call goes through the guardian

`apiTool` wraps execution in `runGuarded` (`src/guardian/guardian.ts`): timeout, retry, and error mapping. Two consequences worth knowing before touching it:

- **Retry is derived from the descriptor's `idempotent` flag.** `true` gets `defaultRetryPolicy` (3 attempts); everything else gets `singleAttemptPolicy` (1). The default is `false`, so a new mutating tool is safe automatically. A client-side timeout does not prove the server rejected the request, so retrying a create can produce duplicate resources. `tests/unit/retry-policy.test.ts` pins this, including an allowlist of the only tools permitted to be both `destructive` and `idempotent` (the config-setting PUTs).
- **`mapError` walks the `error.cause` chain** (`src/guardian/errorMap.ts`) and classifies by Node error code. undici's `fetch` rejects with a bare `TypeError: fetch failed` and hangs the real reason (`ECONNREFUSED`, TLS cert codes) on `cause`. Matching only on `message` is why connectivity and TLS failures used to collapse into `UNHANDLED_ERROR`.

Relatedly, `src/proxmox/client.ts` parses the response body **after** checking the status, so an HTML error page from a reverse proxy becomes a `ProxmoxHttpError`, not `Unexpected token '<'`.

### Which tools exist depends on the environment

`PolicyEngine` (`src/server/policy.ts`) decides registration from `PVE_ACCESS_TIER` (`read-only` | `read-execute` | `full`), `PVE_MODULE_MODE` (`core` | `advanced`), plus category/tool allow- and block-lists. `loadPolicySettings()` reads `process.env` at registration time, so **tests must set those vars before calling `registerTools`**, not after.

The server default is `read-only` (changed from `full` in 1.1.0: least privilege when nobody chose a tier). `setup` writes the tier explicitly into the client config so the choice is visible rather than implicit; raising it to `read-execute` or `full` is always an explicit act.

### Destructive tools need a human, and the wiring is not inside the tool

What puts a person in front of a call is the descriptor's `confirmRequired`, **not** `destructive`. They differ deliberately: `destructive` also covers start and resume, and prompting to power on a VM is friction that buys nothing — a guard people resent is a guard people route around.

It is enforced twice, because either half alone has a hole. `registerTools` annotates the tool with `anthropic/requiresUserInteraction` in its `_meta` (`src/server/toolRegistry.ts`); that travels with the package and needs no configuration, but only Claude Code 2.1.199 and later understands it. `setup` additionally writes matching `permissions.ask` rules into the client's settings (`src/config/permissions.ts`), which covers older clients and leaves the guard visible in a file an operator can audit. Both survive `bypassPermissions`, and an `ask` rule beats a matching `allow` — rules go deny, then ask, then allow, first match wins — so answering "yes, don't ask again" cannot quietly retire one.

Aliases are included explicitly: `stopVM` and `pve_stop_qemu_vm` are separate tool names on the wire, and a rule naming only one leaves the other open. Both the annotation and the rules derive from `toolCatalog`, never from a list kept alongside them, so they cannot drift as tools are added.

**The gate lives in metadata rather than in the tool's logic, so a refactor of the registry can switch it off without breaking a single behavior test.** `tests/unit/human-gate.test.ts` pins it, but the check that matters probes the built server's `tools/list` — see `AGENTS.md` §2b. Verify the wire, not the code.

### REST is cluster-wide; SSH is not

Proxmox's `pveproxy` forwards API requests to the owning node, so every REST tool already reaches the whole cluster from a single endpoint. `pct` does not — it is a node-local CLI, so a container on another node is unreachable by running `pct` where you connected.

`src/ssh/nodeRouter.ts` closes that gap: it resolves the guest's node through `/cluster/resources`, then reaches it either directly or by hopping through the entry node (`ssh <peer> pct exec ...`). The hop works because a Proxmox cluster shares `/etc/pve/priv/authorized_keys` across members, so one key is accepted everywhere. Which route works is discovered once and cached per node, because it depends on the operator's network rather than on Proxmox. Standalone installs take the direct path and never notice.

Only a connectivity failure (ssh exit 255) justifies trying the next route — a failure from `pct` itself means the command ran.

### One process per Proxmox

`src/config/instances.ts` models instances: each configured Proxmox gets its own credentials file and its own entry in the client config, selected at runtime by `NANDI_PROXMOX_CONFIG`. Isolation is the process boundary, deliberately — a lab instance holds no credentials for a production cluster, which no tool argument could guarantee.

When `NANDI_PROXMOX_CONFIG` is unset, `discoverConfigPath()` (`src/config/fileConfig.ts`) resolves it: legacy `config.json` first for pre-instances installs, then `findInstances`. **Project scope wins over user scope** — without that precedence, anyone with two user-scope instances would hit an ambiguity error in every directory. Two candidates in the same scope is an error naming both, never a guess about which cluster to touch. This is what lets a published client config omit absolute paths.

`src/config/clients.ts` adapts the same server entry to each MCP client's shape (Claude Code's `.mcp.json` uses `mcpServers`, VS Code's `.vscode/mcp.json` uses `servers`). Writes **merge** into an existing file and refuse to overwrite one that does not parse. That mapping is the authority: `scripts/validate-package-metadata.mjs` follows it when checking the marketplace plugin's `.mcp.json`, which previously shipped the VS Code root key and an unusable absolute path.

### Transports

stdio by default; `MCP_TRANSPORT=http` switches to Streamable HTTP. The HTTP path builds a **fresh `McpServer` per POST** (`src/server/mcpServer.ts`), which matters for anything you expect to hold state across requests. The HTTP transport performs no authentication — its protections are network-level only.

## Testing

Two tiers, on purpose:

- `npm test` — unit + integration, no Docker. `vitest.config.ts` **excludes `tests/e2e/**`**. Never add a Docker-dependent test to the default run; it would make the fast CI gate require a daemon.
- `npm run test:e2e` — `vitest.e2e.config.ts`, whose `globalSetup` generates a throwaway SSH keypair, clears the stale `known_hosts` entry, and brings the emulator up and down. It needs a running Docker daemon and nothing else; no env vars to set.

`emulator/` is a fake of the Proxmox REST API over self-signed HTTPS plus a real `sshd` with a `pct` stub sharing its state through a control plane. It models a 3-node cluster with guests spread across nodes, and injects faults a healthy Proxmox never produces (401/403/500, an HTML proxy page, a non-JSON 200, a hang) — which is the only way to test the error classification. See `emulator/README.md`.

The `pct` stub refuses containers belonging to another node, exactly like the real one. That is what forces the node routing to be exercised rather than bypassed.

## Publishing boundaries

`package.json` has an explicit `files` allowlist, so `emulator/`, `tests/` and `src/` never reach the npm tarball. Verify with `npm pack --dry-run` after touching packaging.

`.gitattributes` pins `eol=lf`. The emulator's shell scripts run inside Linux containers; a CRLF checkout turns `#!/bin/sh` into `#!/bin/sh\r` and the container fails with an unhelpful `bad interpreter`.

Local wiring is gitignored and must stay that way: `.mcp.json`, `.claude/`, `.agents/`, and `docs/E2E_LIVE_REPORT.json` (written by `scripts/validate-live-tools.mjs` when validating against a real cluster — it describes that cluster).
