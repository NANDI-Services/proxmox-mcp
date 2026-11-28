# Troubleshooting

## 1) Proxmox 403 Forbidden (highest priority)
### Symptoms
- Tools fail with 403.
- Inventory or control operations return ACL errors.

### Likely cause
Token ACL is missing required path permissions.

### Fix
1. Open Proxmox web panel.
2. Check token user permissions at `/` or specific `/nodes/<node>` paths.
3. Add minimum permissions required by target operation.
4. Retry `nandi-proxmox-mcp doctor`.

## 2) SSH interactive works, batch fails
### Symptoms
- `ssh user@host` works interactively.
- `ssh -o BatchMode=yes user@host "echo ok"` fails.

### Fix checklist
- Verify `~/.ssh` and `authorized_keys` permissions.
- Verify correct private key path in setup.
- Verify `sshd` allows pubkey auth.
- Verify default shell is not restricted.

## 3) TLS certificate errors
If using self-signed certs, either trust the cert properly or set insecure TLS only in non-production environments.

## 4) Token invalid/expired
Regenerate token in Proxmox and update local config.

## 5) MCP server missing in VS Code
- Confirm `.vscode/mcp.json` exists.
- Confirm command is `npx nandi-proxmox-mcp run`.
- Restart VS Code.

## 6) Remote operation timeouts
- Check network latency and SSH responsiveness.
- Increase timeout/backoff settings if needed.
- If `pct exec` is the failing step, rerun with an explicit container:
```powershell
nandi-proxmox-mcp doctor --check remote-op --ctid <CTID>
```

## 7) MCP config invalid or not discovered
### Symptoms
- Server does not appear in Codex/VS Code MCP list.
- Add-server flow rejects local JSON.

### Fix
1. Ensure `.vscode/mcp.json` uses root `servers` (not nested under `mcp`).
2. Run:
```powershell
nandi-proxmox-mcp doctor --check mcp-config
```
3. Regenerate with:
```powershell
nandi-proxmox-mcp setup
```

## 8) Client shows only 3 tools, or a script cannot call a tool
### Symptoms
- `tools/list` shows `pve_search`, `pve_execute`, `pve_execute_confirmed` and nothing else.
- A script fails with `Tool '...' requires operator confirmation`.
- A script times out; the result lists `pending` calls.

### Fix
- Three tools is Code Mode (default since 1.0.0). Set `PVE_TOOL_MODE=classic` (or `both`) in the client config for one tool per operation.
- Confirm-required tools are not callable from `pve_execute`: rerun the script with `pve_execute_confirmed` and approve the prompt.
- On timeout, the `pending` calls may still be running on Proxmox: check `pve_list_tasks` before retrying.
- A tool missing from `pve_search` is filtered by `PVE_ACCESS_TIER`, `PVE_MODULE_MODE`, `PVE_CATEGORIES` or `PVE_TOOL_WHITELIST`.

## 9) Manifest install fails
### Symptoms
- Manifest import rejected by client.

### Fix
1. Validate manifest locally:
```powershell
npm run validate:manifest
```
2. Confirm `mcp-manifest.json` fields: `schema_version`, `id`, `transport`, `runtime`.
