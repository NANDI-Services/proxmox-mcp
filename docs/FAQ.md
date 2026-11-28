# FAQ

## Does npm give me a Proxmox token?
No. Every user must create the token in their own Proxmox server.

## Can I run without global install?
Yes. Use `npx nandi-proxmox-mcp ...`.

## Is Windows the only platform?
V1 is Windows-first for onboarding; core runtime is Node.js and can run elsewhere with compatible setup.

## Where are secrets stored?
In local generated config files ignored by git.

## Is HTTP transport supported?
Yes, with `MCP_TRANSPORT=http`, but `stdio` is the default and the right choice
for a desktop client.

Note that **the HTTP transport performs no authentication**: anyone who can
reach the port gets the full registered tool surface. Only enable it on a
trusted network or behind an authenticating reverse proxy. See the HTTP
hardening section of the README.

## Why does my client show only three tools?
Since 1.0.0 the server runs in Code Mode by default (`PVE_TOOL_MODE=code`):
`pve_search`, `pve_execute` and `pve_execute_confirmed` give access to the whole
catalog through a short JavaScript script in a local sandbox, using ~96% less
context. Set `PVE_TOOL_MODE=classic` for one tool per operation (the pre-1.0.0
surface), or `both`. See [CLAUDE_CODE_SETUP.md](CLAUDE_CODE_SETUP.md).

## I have never used an MCP before. Where do I start?
[EMPEZAR.md](EMPEZAR.md) — step by step, in Spanish, assuming no prior MCP
knowledge.
