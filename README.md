# NANDI Proxmox MCP

> Operate your whole Proxmox cluster from an AI agent through three tools: search the API, write a short script, run it in a sandbox.

Open source MCP server for Proxmox VE, powered by NANDI Services.

`nandi-proxmox-mcp` covers Proxmox inventory, lifecycle, storage, backup, networking, firewall, access, monitoring, SSH diagnostics, and guarded remote/container operations without removing the safety rails needed for production clusters.

**Since 1.0 the server speaks [Code Mode](#code-mode) by default.** Instead of registering one MCP tool per
operation (161 names counting aliases, roughly 105,000 characters of tool definitions loaded into the model's context on every
session), it exposes `pve_search`, `pve_execute` and `pve_execute_confirmed` (about 3,800 characters, 96% less).
The model looks up the operations it needs and composes them in one JavaScript snippet, so a question such as
"which VMs are running on every node" is one call instead of one call per node. Upgrading from 0.x: see
[docs/RELEASE_NOTES_1.0.0.md](docs/RELEASE_NOTES_1.0.0.md); `PVE_TOOL_MODE=classic` restores the previous surface
exactly.

## What stays enabled

- 140+ catalog operations across nodes, cluster, QEMU, LXC, storage, backup, tasks, network, firewall, pools, access, templates, monitoring, and remote operations, reachable from `pve_execute` (or as individual tools with `PVE_TOOL_MODE=classic`).
- Access tiers: `read-only`, `read-execute`, `full`.
- Module split: `PVE_MODULE_MODE=core|advanced`.
- Tool filters: `PVE_CATEGORIES`, `PVE_TOOL_BLACKLIST`, `PVE_TOOL_WHITELIST`.
- Destructive guardrails via `confirm=true`, and a human approval prompt on every destructive call or script.
- Backward-compatible aliases such as `listNodes`, `getVMStatus`, `startVM`, `stopContainer` (classic mode).
- `stdio` transport for MCP clients and Streamable HTTP transport for controlled remote deployments.

## Required permissions

The server needs two trust channels and both are preserved intentionally:

- Proxmox API token
  - Used for inventory, lifecycle, configuration, and management endpoints.
  - Keep ACLs minimal: only grant the roles needed for the tools you actually enable.
- SSH batch access to the Proxmox host
  - Required for `pct exec`, batch SSH diagnostics, read-only host diagnostics, and container-level Docker inspection tools.
  - This is still necessary because Proxmox API coverage does not replace host-side `pct` and SSH-based diagnostics.

More detail: [docs/PERMISSIONS.md](docs/PERMISSIONS.md)

## Destructive confirmations

Operations marked destructive do not execute unless the caller sends `confirm=true`.

Examples:
- VM/container stop, shutdown, reboot, suspend, delete, migrate, snapshot rollback
- storage/network/firewall/access writes that can alter cluster state
- advanced remote execution such as `pve_exec_in_container`

The server returns a structured `CONFIRMATION_REQUIRED` error when confirmation is missing. This behavior is unchanged and reinforced.

## Human approval

`confirm=true` is supplied by the agent, not by you. A model that reads the rejection can simply
retry with the flag set, so on its own that check guards against an accident rather than against a
confident agent — and it never asks you anything.

So the tools that can run those operations are also announced to the client as needing a person. In the
default Code Mode that is `pve_execute_confirmed`, the only tool that can call a confirm-required operation;
in classic mode it is each of the 47 confirm-required tools (the 44 catalog operations marked `Confirm` in
[docs/TOOLS.md](docs/TOOLS.md) plus their 3 aliases, which are separate tool names on the wire):

```json
"_meta": { "anthropic/requiresUserInteraction": true }
```

In Claude Code 2.1.199 and later, a tool marked this way prompts on **every** call — including in
`auto` and `bypassPermissions` modes — and cannot be pre-approved by an `allow` rule or by a
`PreToolUse` hook returning `allow`. Under `--permission-prompt-tool` an automated approval is
converted to a denial, and Remote Control withholds one-tap approval and sends you to the full
prompt. The operator who answered is the one who authorised the operation.

One caveat, measured on 2.1.229 rather than taken from the documentation: the prompt still offers
*"Yes, and don't ask again"*, even though the documentation says a flagged tool has no such option.
Choosing it writes an `allow` rule that **does not** retire the gate — the next call prompts again.
So the behaviour is right and only the button is misleading. Do not read its absence as the signal
that the guard is on; verify by calling a gated tool twice.

Starting and resuming a guest are deliberately left out: they change state without destroying
anything, and a guard people resent is a guard people route around.

`setup` additionally writes matching `permissions.ask` rules into `.claude/settings.json`, which
cover Claude Code versions that predate the annotation. Rules are evaluated deny, then ask, then
allow — first match wins — so an `ask` rule survives both `bypassPermissions` and a later
"yes, don't ask again". For an install that was configured by hand rather than through `setup`:

```bash
nandi-proxmox-mcp harden              # every configured instance
nandi-proxmox-mcp harden --name lab   # just one
```

Both mechanisms are Claude Code specific. In any other client the guards are `confirm=true` and the
access tier, so choose the tier deliberately there.

## Access tiers

- `read-only`
  - Inventory, status, logs, metrics, and non-mutating diagnostics.
- `read-execute`
  - Read-only plus selected execution/lifecycle actions.
- `full`
  - Create, update, delete, migrate, restore, and admin-level operations.

`PVE_MODULE_MODE=core` hides advanced tools without renaming or removing canonical tool IDs from the codebase.

## Runtime configuration

### Environment variables

Required:
- `PROXMOX_HOST`
- `PROXMOX_USER`
- `PROXMOX_REALM`
- `PROXMOX_TOKEN_NAME`
- `PROXMOX_TOKEN_SECRET`
- `PROXMOX_SSH_HOST`
- `PROXMOX_SSH_USER`
- `PROXMOX_SSH_KEY_PATH`

Optional:
- `PROXMOX_PORT` default `8006`
- `PROXMOX_SSH_PORT` default `22`
- `PROXMOX_ALLOW_INSECURE_TLS` default `false`
- `PVE_ACCESS_TIER=read-only|read-execute|full` default `read-only` (was `full` before 1.1.0)
- `PVE_MODULE_MODE=core|advanced`
- `PVE_TOOL_MODE=code|classic|both` default `code` (see [Code Mode](#code-mode))
- `PVE_CATEGORIES`
- `PVE_TOOL_BLACKLIST`
- `PVE_TOOL_WHITELIST`

HTTP transport:
- `MCP_TRANSPORT=stdio|http`
- `MCP_HOST` default `127.0.0.1` (was `0.0.0.0` before 1.1.0; set `0.0.0.0` explicitly, behind an authenticating proxy, to accept remote clients)
- `MCP_PORT` default `3000`
- `MCP_ALLOWED_HOSTS`
- `MCP_ALLOWED_ORIGINS`
- `MCP_RATE_LIMIT_WINDOW_MS`
- `MCP_RATE_LIMIT_MAX`
- `MCP_MAX_BODY_SIZE_BYTES`
- `MCP_HEADERS_TIMEOUT_MS`
- `MCP_REQUEST_TIMEOUT_MS`
- `MCP_KEEPALIVE_TIMEOUT_MS`
- `MCP_MAX_HEADERS_COUNT`

### Local config file

Setup writes one credentials file per configured Proxmox,
`.nandi-proxmox-mcp/<instance>.json`, plus a registration entry in each client
config it was asked for — `.mcp.json` for Claude Code and `.vscode/mcp.json` for
VS Code, by default both.

The credentials file is the only one holding the token, and it is gitignored.
When `NANDI_PROXMOX_CONFIG` is not set, the server discovers it: a single
configured instance is used automatically, and more than one is an error naming
them rather than a guess.

The config loader now rejects:
- empty or malformed config paths
- oversized config files
- control characters in config paths

## Code Mode

Registering one MCP tool per operation means 161 tool definitions, aliases included (~105,000 characters) loaded into the
model's context on every session, whether it touches Proxmox or not, and one model round trip per API call.
Code Mode, the default since 1.0, replaces that with three tools: the model finds operations with a search
tool and runs a short JavaScript snippet that calls them, so loops, filters and fan-out across nodes happen
in the sandbox instead of in the conversation. The pattern follows Cloudflare's
[Code Mode](https://blog.cloudflare.com/code-mode/) for MCP, with a local sandbox: scripts run inside this
process and reach Proxmox only through the catalog, never through the network.

Set `PVE_TOOL_MODE`:
- `code` (default): only the three Code Mode tools below. No per-catalog tools, no aliases, and no prompt
  recipes (recipes tell the model to call tools by name, which do not exist in this mode).
- `classic`: one MCP tool per catalog operation, exactly as in 0.x.
- `both`: the catalog tools and the Code Mode tools.

`setup` writes the chosen mode explicitly into the client config (`--tool-mode`), so it is visible there
rather than implicit.

The tools:
- `pve_search`: read-only. `query`/`category` list matching operations with compact parameters; `name`
  returns one operation's full JSON Schema.
- `pve_execute`: runs `code` as the body of an async function in a QuickJS (WebAssembly) sandbox with no
  network, filesystem, `process` or `require`. `await pve.call(name, args)` calls a catalog tool and resolves
  with its `{ ok, data, error, meta }`; it rejects only for an unknown or disallowed tool or invalid
  arguments. `pve.tools` lists callable names, `Promise.all` works, and a run is capped at 100 calls, a
  64 MB heap, a wall-clock timeout (`timeoutMs`, default 30 s, max 120 s) and 100 KB of output. Operations that
  require confirmation are not callable here.
- `pve_execute_confirmed`: the same, but confirm-required operations are callable and receive
  `confirm: true`. It carries `anthropic/requiresUserInteraction` (and `setup` writes a matching
  `permissions.ask` rule), so the operator is prompted on every call and approves the whole script. It is
  registered only when at least one confirm-required operation is callable (not on `read-only`).

A Code Mode tool can be removed with `PVE_TOOL_BLACKLIST` (for example `pve_execute_confirmed`); it is then
not registered. `PVE_TOOL_WHITELIST` applies to the callable catalog only, not to the three Code Mode tools.
When a run times out or fails with host calls still running, the result carries `pending` (tool and elapsed
ms) and a timeout message says to check Proxmox state before retrying.

Everything the classic tools enforce still applies, because the sandbox can only reach the tools that
survive `PVE_ACCESS_TIER`, `PVE_MODULE_MODE`, `PVE_CATEGORIES` and the allow/block lists, and each call is
validated against the tool's schema, its argument guard and the guardian (timeout, retry) like any other.

Example `pve_execute` snippet, listing the running VMs on every node:

```js
const nodes = await pve.call("pve_list_nodes", {});
const perNode = await Promise.all(
  nodes.data.map((n) => pve.call("pve_list_qemu_vms", { node: n.node }))
);
return perNode.flatMap((r, i) =>
  (r.data ?? []).filter((vm) => vm.status === "running").map((vm) => ({ node: nodes.data[i].node, vmid: vm.vmid, name: vm.name }))
);
```

## Quick start

> **Never used an MCP before?** Start with
> [docs/EMPEZAR.md](docs/EMPEZAR.md) — a step-by-step guide (in Spanish) that
> assumes no prior MCP knowledge and covers creating the Proxmox token, which
> is the part that trips most people up.

You need an API token from your own Proxmox first. This prints the commands
that create one, ready to paste into the Proxmox shell — it connects to
nothing:

```powershell
npx nandi-proxmox-mcp bootstrap --tier read-only
```

Then guided setup. By default this writes config for **Claude Code**
(`.mcp.json`) and **VS Code** (`.vscode/mcp.json`), merging into either file if
it already exists:

```powershell
npx nandi-proxmox-mcp setup --access-tier read-only
npx nandi-proxmox-mcp doctor --check mcp-config,nodes,vms,cts,node-status,remote-op
```

The server's built-in default is `read-only` (inspection only). Since 1.1.0 an install
that never sets `PVE_ACCESS_TIER` no longer exposes destructive tools or command
execution inside containers; raise it deliberately with `--access-tier read-execute`
or `--access-tier full`. `setup` writes the tier explicitly into the client config so
the choice is visible rather than implicit.

Pick specific clients, or print a block for any other MCP client:

```powershell
npx nandi-proxmox-mcp setup --clients claude-code
npx nandi-proxmox-mcp setup --print-config          # writes nothing, safe to pipe
```

`.mcp.json` holds only a config path and policy settings, so it is safe to
commit and share. Your API token stays in `.nandi-proxmox-mcp/config.json`,
which is gitignored.

Direct run with environment variables:

```powershell
$env:PROXMOX_HOST="pve.local"
$env:PROXMOX_PORT="8006"
$env:PROXMOX_USER="svc_mcp"
$env:PROXMOX_REALM="pve"
$env:PROXMOX_TOKEN_NAME="nandi-mcp"
$env:PROXMOX_TOKEN_SECRET="<SECRET>"
$env:PROXMOX_SSH_HOST="pve.local"
$env:PROXMOX_SSH_USER="root"
$env:PROXMOX_SSH_KEY_PATH="$env:USERPROFILE\.ssh\id_ed25519"

npx nandi-proxmox-mcp run
```

## Security Model & Residual Risk

This MCP server operates real Proxmox infrastructure and is not a sandboxed environment.

### Trust Assumptions
- The server is deployed in a trusted environment
- Only authorized operators can access it
- Network exposure is controlled (not publicly exposed)
- Credentials are securely managed

### Residual Risks
The following risks are inherent to the system design:

- **Privileged Operations**  
  Full access tier and container execution capabilities can perform destructive or system-level actions.

- **SSH Execution Boundary**  
  Remote command execution relies on SSH and inherits the security posture of the target system.

- **Optional Insecure TLS Mode**  
  When enabled (`PROXMOX_ALLOW_INSECURE_TLS=true`), TLS certificate validation is bypassed and may expose connections to MITM attacks. Intended for lab use only.

- **Model-written code (Code Mode)**  
  `pve_execute` runs JavaScript written by the model. The QuickJS sandbox has no network, filesystem, environment or `require`, and a script can only call catalog operations that policy allows, with the same validation as a direct tool call. What a script *can* do is chain many allowed operations in one approval: on `pve_execute_confirmed`, read the whole script before approving it, because the approval covers every call in it.

- **External Dependency Synchronization**  
  Package distribution and listing visibility depend on npm, MCP Registry, and marketplace propagation timing.

### Security Responsibilities
Users are responsible for:
- Restricting access to trusted operators only
- Using least-privilege API tokens and SSH keys
- Avoiding insecure TLS in production environments
- Properly securing the underlying infrastructure

### Safety Controls Implemented
- Access tiers (read-only, read-execute, full)
- Confirmation required for destructive operations
- Human approval required for those same operations, see [Human approval](#human-approval)
- Code Mode sandbox: isolated QuickJS runtime with memory, time, call-count and output limits
- Input validation and command hardening
- Rate limiting and request validation

## HTTP hardening

> **The HTTP transport performs no authentication.** There is no bearer token,
> API key, or client-certificate check on `POST /mcp`; the controls below are
> network-level only. `MCP_HOST` defaults to `127.0.0.1` (loopback); if you set it
> to `0.0.0.0` the host allowlist includes your configured Proxmox and SSH hosts,
> and anyone who can reach the port and send a matching `Host` header gets the full registered
> tool surface — which, if `PVE_ACCESS_TIER=full` is set, includes
> destructive tools and arbitrary command execution (the default tier is
> `read-only`).
>
> Only enable `MCP_TRANSPORT=http` on a trusted network, behind an
> authenticating reverse proxy, or bound to `127.0.0.1` via `MCP_HOST`. The
> default stdio transport is not affected: it has no network surface.

When `MCP_TRANSPORT=http` is enabled, the server applies:

- host allowlist enforcement, including wildcard-bind protection
- origin validation for requests that send an `Origin` header
- explicit body-size limits and sanitized `413` responses
- rate limiting on `/mcp`
- request/header/keep-alive timeouts
- `X-Content-Type-Options: nosniff`
- `Cache-Control: no-store`
- sanitized error payloads without stack traces

Health/readiness endpoints:
- `GET /health`
- `GET /ready`
- `POST /mcp`

## SSH and command-execution hardening

Functionality is unchanged, but the execution path is stricter:

- local command execution still uses `spawn(..., { shell: false })`
- SSH host/user values cannot smuggle CLI options
- SSH uses `BatchMode`, `IdentitiesOnly`, public-key auth, and explicit connection liveness controls
- output buffers are capped to prevent unbounded memory growth
- `dockerLogsInContainer` now validates and shell-escapes container names instead of interpolating raw user input
- arbitrary container command execution remains available only through the already-destructive `pve_exec_in_container` flow with confirmation required

## Security posture

Mitigations in the repo:
- pinned direct dependency versions and npm `overrides` for critical transitive packages
- verifiable package metadata and repository links for npm/package scanners
- descriptor/version sync validation for npm, registry, and marketplace artifacts
- redaction of token/header/password-like values in logs
- no stack traces or secrets returned to clients
- CI gates for lint, typecheck, build, tests, metadata validation, descriptor sync, `npm pack --dry-run`, and audit

Threat model and residual risks: [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md)

## Publish flow

**Releases are automatic.** A push to `main` runs `auto-release.yml`, which reads the bump level
from the conventional-commit subjects since the last `v*` tag, writes the new version into every
file that carries one, commits `chore(release): vX.Y.Z`, and pushes the tag. The tag is what
starts `release.yml` and the publish below.

| Commit | Bump |
| :-- | :-- |
| `feat:` | minor |
| `fix:`, `perf:`, `revert:` | patch |
| `feat!:` or a `BREAKING CHANGE:` footer | **major** — strict semver, so `0.x` goes to `1.0.0` |
| `chore:`, `docs:`, `test:`, `ci:`, `build:`, `style:`, `refactor:` | nothing is published |

A push with nothing releasable finishes green and lists the commits it skipped. Run the workflow
by hand with `dry_run: true` to see the version and the diff without publishing.

The version lives in nine places — manifests, both registry descriptors, the marketplace plugin (including its `setup.md` pins),
two docs examples and two TypeScript literals. `scripts/set-version.mjs` writes all of them and
`scripts/validate-package-metadata.mjs` gates all of them. **Adding a tenth means editing both**:
a writer that touches a file the validator ignores is how `0.3.1` shipped announcing itself as
`0.2.4`.

Release order, once the tag exists, is strict:

1. `npm run lint`
2. `npm run typecheck`
3. `npm run build`
4. `npm test`
5. `npm audit --include=dev --audit-level=moderate`
6. `npm ls express`
7. `npm ls path-to-regexp`
8. `npm pack --dry-run`
9. `npm pack`
10. `npm whoami`
11. `npm publish --access public`
12. `npm view nandi-proxmox-mcp version`
13. `mcp-publisher validate .mcp/server.json`
14. `mcp-publisher publish .mcp/server.json`

The tag-based `release.yml` now publishes npm first and only then publishes the MCP Registry descriptor, preventing npm/registry drift on the same version.

**If a release dies halfway, re-run it** — `gh workflow run release.yml --ref vX.Y.Z` — rather than
finishing it by hand. Every publishing step asks its destination first and skips what is already
there, so the re-run completes only the parts that did not happen. The job refuses any ref that is
not a tag, and any tag that disagrees with the version in `package.json`.

Manual fallback and troubleshooting: [docs/RELEASE.md](docs/RELEASE.md)

## Development

```bash
npm ci
npm run lint
npm run typecheck
npm run build
npm test
npm run validate:release
npm pack --dry-run
```

## Documentation Maintenance Policy

This repository follows a documentation sync policy, enforced in review rather than by a git hook.

> There is no pre-commit hook. The one gate that *is* automated is in CI
> (`.github/workflows/ci.yml`): it regenerates `docs/TOOLS.md` and fails the
> build on any drift. Note also that a repo-local `.git/hooks/pre-commit` would
> not run on a machine where `core.hooksPath` is redirected, which is common.

- Before closing a `change`, `fix`, or `refactor`, evaluate whether `README.md`, `AGENTS.md`, and `CONTRIBUTING.md` must be updated.
- If a document is relevant to the behavioral or process impact, it must be updated in the same change set.
- If no update is needed, an explicit `no-doc-change` justification is required.
- A task is not considered ready-to-commit until this gate is satisfied.

## Docs

- [docs/EMPEZAR.md](docs/EMPEZAR.md) — start here if MCP servers are new to you
- [docs/CLAUDE_CODE_SETUP.md](docs/CLAUDE_CODE_SETUP.md)
- [docs/QUICKSTART.md](docs/QUICKSTART.md)
- [docs/PERMISSIONS.md](docs/PERMISSIONS.md)
- [docs/SECURITY.md](docs/SECURITY.md)
- [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md)
- [docs/RELEASE.md](docs/RELEASE.md)
- [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
- [docs/TOOLS.md](docs/TOOLS.md)
- [docs/MARKETPLACE_GO_LIVE.md](docs/MARKETPLACE_GO_LIVE.md)

## Registry and marketplace

- npm: `https://www.npmjs.com/package/nandi-proxmox-mcp`
- MCP Registry: `https://registry.modelcontextprotocol.io/`
- MCP Marketplace listing: `https://mcp-marketplace.io/server/io-github-nandi-services-nandi-proxmox-mcp`

## License

MIT. See [LICENSE](LICENSE).
