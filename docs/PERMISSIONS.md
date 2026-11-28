# Permissions and Trust Boundaries

## Proxmox API token

The server needs a user-managed Proxmox API token for all API-backed tools.

Recommended baseline:
- dedicated service user for MCP
- no shared human-admin token
- only the ACLs required for the active tools and selected `PVE_ACCESS_TIER`

Typical capability mapping:
- read inventory/status/logs
  - nodes, VMs, LXC, tasks, storage, metrics
- read-execute
  - start, resume, backup run, selected operational tasks
- full
  - create, update, delete, migrate, restore, firewall/access changes

## SSH access

SSH is required because some supported capabilities are host-side by nature:
- `pct exec`
- SSH batch diagnostics
- Docker inspection inside containers via `pct exec`
- read-only host diagnostics (`pve_run_host_diagnostic`): corosync, ZFS, HA, APT and the raw files under `/etc/pve` and `/etc/network`, which the REST API does not expose verbatim

Requirements:
- non-interactive key-based auth
- SSH user allowed to run the required `pct` or inspection commands on the target host (the host diagnostics read root-owned files and run `zpool`/`zfs`, so in practice that user is `root`)
- a private key path available to the runtime

## Why SSH is not removed

Removing SSH would reduce functionality and break existing supported tools:
- `pve_exec_in_container`
- `pve_run_remote_diagnostic`
- `pve_run_host_diagnostic`
- `pve_ssh_batch_diagnostics`
- `pve_docker_ps_in_container`
- `pve_docker_logs_in_container`

The hardened release preserves those tools and instead tightens:
- CLI argument validation before `ssh` is invoked
- public-key-only SSH settings
- connection/output limits
- input validation on container-name-based helpers

## Confirmation model

Destructive operations require `confirm=true`.

In Code Mode (default), `pve_execute` cannot call confirm-required tools at all;
those scripts must go through `pve_execute_confirmed`, which injects
`confirm=true` and asks the operator to approve each script. Access tier, module
mode, category filters and the tool whitelist/blacklist apply to the catalog
tools a script can call exactly as they do in `classic` mode.

This includes:
- delete/migrate/rollback/restore flows
- most state-changing stop/shutdown/reboot/suspend flows
- arbitrary command execution inside containers

## Tier model

- `read-only`
  - safe for inventory and visibility use cases
- `read-execute`
  - adds selected execution/lifecycle controls
- `full`
  - adds write/admin operations

`PVE_MODULE_MODE=core` further reduces the attack surface by hiding advanced tools.

`PVE_TOOL_MODE` (`code` default, `classic`, `both`) only changes how tools are presented to the client; it never widens what the tier and filters allow.

## Network exposure

If HTTP transport is enabled:
- prefer binding to localhost
- if you bind to `0.0.0.0` or `::`, set `MCP_ALLOWED_HOSTS`
- optionally set `MCP_ALLOWED_ORIGINS` when requests may carry an `Origin` header
- place the server behind network controls; this project is not an internet-facing public API
