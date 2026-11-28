# VS Code MCP Setup

## 1. Run setup
```powershell
nandi-proxmox-mcp setup
```
This generates `.vscode/mcp.json` from template.

## 2. Option A: Add server manually (Custom server)
1. Open Codex/VS Code MCP settings.
2. Click **Agregar servidor**.
3. Use the generated `.vscode/mcp.json` entry (root `servers` format).
4. Confirm command is `npx` with args `["nandi-proxmox-mcp","run"]`.

## 3. Option B: Install from manifest
Use repository `mcp-manifest.json` as installation source (local file or hosted URL).

## 4. Validate response
In Code Mode (the default since 1.0.0) the client lists three tools. Ask the assistant to list your nodes, or run this through `pve_execute`:
```js
return await pve.call("pve_list_nodes", {});
```
In `PVE_TOOL_MODE=classic` you can instead invoke `listNodes` (alias of `pve_list_nodes`) from the MCP client UI and confirm a successful tool result.

## 5. Validate local compatibility
```powershell
nandi-proxmox-mcp doctor --check mcp-config
```

## 6. Common issues
- Wrong path to local config
- Missing `npx`
- Node not in PATH
- stale VS Code session (restart)
- config uses legacy wrapper `{ "mcp": { "servers": ... } }` instead of root `servers`
