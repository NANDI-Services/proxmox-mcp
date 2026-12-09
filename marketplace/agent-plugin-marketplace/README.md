# Agent Plugin Marketplace scaffold

This folder is a ready-to-copy scaffold for a custom plugin marketplace repository.

**It uses the VS Code / Codex plugin format** (`plugin.json` with `id` and `publisher`). It is not a Claude Code
plugin: there is no `.claude-plugin/` manifest here. In Claude Code, use `npx nandi-proxmox-mcp setup`, which writes
the project `.mcp.json`.

## How to use
1. Create repo: `NANDI-Services/nandi-plugins-marketplace`.
2. Copy this folder contents to that repo root.
3. Push to GitHub.
4. In VS Code/Codex settings, add:
```json
"chat.plugins.marketplaces": ["NANDI-Services/nandi-plugins-marketplace"]
```
5. Open `@agentPlugins` and install `NANDI Proxmox MCP`.

## Plugin payload
- `plugins/nandi-proxmox-mcp/plugin.json`
- `plugins/nandi-proxmox-mcp/.mcp.json`

## Tool mode
The server runs in Code Mode by default (`PVE_TOOL_MODE=code`): 3 tools (`pve_search`, `pve_execute`, `pve_execute_confirmed`) instead of ~161. Set `PVE_TOOL_MODE=classic` in the plugin `.mcp.json` env for one tool per operation.

## Notes
- Recommended section may still be curated by platform policy.
- Custom marketplace path is immediate and fully controlled by you.
