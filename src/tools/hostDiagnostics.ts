import { runGuarded } from "../guardian/guardian.js";
import { defaultRetryPolicy } from "../guardian/retryPolicy.js";
import type { ToolResult } from "../guardian/result.js";
import type { SshBatchOptions } from "../ssh/sshClient.js";
import { runSshBatch } from "../ssh/sshClient.js";

const nodeNamePattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;

export const hostDiagnosticIds = [
  "corosync_link_status",
  "corosync_conf",
  "datacenter_cfg",
  "storage_cfg",
  "cluster_firewall_file",
  "node_firewall_file",
  "network_interfaces",
  "zpool_status",
  "zfs_datasets",
  "zfs_encryption",
  "apt_repositories",
  "ha_status",
  "ha_watchdog_config",
  "pve_services_status"
] as const;

export type HostDiagnosticId = (typeof hostDiagnosticIds)[number];

type HostDiagnosticSpec = {
  description: string;
  requiresNode?: boolean;
  build: (node?: string) => string;
};

/**
 * Read-only commands that only make sense run on the Proxmox host itself --
 * cluster config, ZFS, host firewall files -- none of which is reachable via
 * `pct exec` (that runs inside a container namespace) or the REST API (the
 * Proxmox API does not expose corosync.conf, host.fw or `zfs get` verbatim).
 *
 * Every entry is a fixed command or a template filled from a validated
 * `node` name, never caller-supplied text, so this cannot become a general
 * shell-on-host primitive.
 */
const HOST_DIAGNOSTICS: Record<HostDiagnosticId, HostDiagnosticSpec> = {
  corosync_link_status: {
    description: "Corosync link/ring status per node (corosync-cfgtool -s).",
    build: () => "corosync-cfgtool -s"
  },
  corosync_conf: {
    description: "Raw cluster corosync.conf: nodelist, link count, totem settings.",
    build: () => "cat /etc/pve/corosync.conf"
  },
  datacenter_cfg: {
    description: "Cluster-wide datacenter.cfg (migration type, keyboard, HA policy, etc).",
    build: () => "cat /etc/pve/datacenter.cfg"
  },
  storage_cfg: {
    description: "Cluster-wide storage.cfg: every configured storage backend and its type.",
    build: () => "cat /etc/pve/storage.cfg"
  },
  cluster_firewall_file: {
    description: "Raw cluster.fw: firewall groups, aliases, ipsets and rules as authored.",
    build: () => "cat /etc/pve/firewall/cluster.fw"
  },
  node_firewall_file: {
    description: "Raw host.fw for one node: per-node firewall rules and log levels.",
    requiresNode: true,
    build: (node) => `cat /etc/pve/nodes/${node}/host.fw`
  },
  network_interfaces: {
    description: "Raw /etc/network/interfaces: physical NICs, bridges, bonds.",
    build: () => "cat /etc/network/interfaces"
  },
  zpool_status: {
    description: "ZFS pool health and redundancy layout (zpool status).",
    build: () => "zpool status"
  },
  zfs_datasets: {
    description: "ZFS dataset list with usage (zfs list).",
    build: () => "zfs list"
  },
  zfs_encryption: {
    description: "Encryption-at-rest and key status for every ZFS dataset.",
    build: () => "zfs get encryption,keystatus"
  },
  apt_repositories: {
    description: "Configured APT repositories and their priority (apt-cache policy).",
    build: () => "apt-cache policy"
  },
  ha_status: {
    description: "HA manager status: quorum, fencing/watchdog state, active resources.",
    build: () => "ha-manager status"
  },
  ha_watchdog_config: {
    description: "Configured watchdog module (default softdog vs a hardware/IPMI watchdog).",
    build: () => "cat /etc/default/pve-ha-manager"
  },
  pve_services_status: {
    description: "Active/failed state of the core PVE services (pve-cluster, corosync, pveproxy, pvedaemon, pve-firewall).",
    build: () => "systemctl is-active pve-cluster corosync pveproxy pvedaemon pve-firewall"
  }
};

const failure = (code: string, message: string, hint: string): ToolResult<unknown> => ({
  ok: false,
  error: { code, message, hint },
  meta: { durationMs: 0, retries: 0, timestamp: new Date().toISOString() }
});

export const runHostDiagnostic = async (
  ssh: SshBatchOptions,
  diagnostic: string,
  node?: string
): Promise<ToolResult<unknown>> => {
  // `hasOwn`, not a bare lookup: "constructor" or "toString" would otherwise
  // resolve through Object.prototype and crash instead of being refused.
  const entry = Object.hasOwn(HOST_DIAGNOSTICS, diagnostic) ? HOST_DIAGNOSTICS[diagnostic as HostDiagnosticId] : undefined;
  if (!entry) {
    return failure(
      "HOST_DIAGNOSTIC_NOT_ALLOWED",
      "Diagnostic id is not in the allowed host diagnostic list.",
      `Use one of: ${hostDiagnosticIds.join(", ")}.`
    );
  }

  if (entry.requiresNode) {
    if (typeof node !== "string" || !nodeNamePattern.test(node)) {
      return failure(
        "HOST_DIAGNOSTIC_NODE_REQUIRED",
        `Diagnostic '${diagnostic}' requires a valid 'node' name.`,
        "Pass the exact node name as returned by pve_list_nodes."
      );
    }
  }

  const command = entry.build(node);

  // Every command is either fixed or built from a regex-validated node name,
  // so it is safe to repeat: retrying a read can never duplicate an effect.
  return await runGuarded(
    async () => {
      const result = await runSshBatch(ssh, command);
      if (result.exitCode !== 0) {
        throw new Error(
          `Host diagnostic '${diagnostic}' failed (exit ${result.exitCode}): ${result.stderr.trim() || result.stdout.trim()}`
        );
      }
      return { diagnostic, command, stdout: result.stdout };
    },
    { timeoutMs: 20_000, retryPolicy: defaultRetryPolicy }
  );
};
