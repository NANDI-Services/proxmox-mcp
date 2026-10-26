import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SshBatchOptions } from "../../src/ssh/sshClient.js";

const runSshBatch = vi.fn();
vi.mock("../../src/ssh/sshClient.js", () => ({ runSshBatch }));

const { hostDiagnosticIds, runHostDiagnostic } = await import("../../src/tools/hostDiagnostics.js");

const ssh: SshBatchOptions = { host: "pve.local", port: 22, user: "root", keyPath: "C:/id_ed25519", timeoutMs: 5_000 };

const succeed = (stdout = "ok\n") => runSshBatch.mockResolvedValue({ exitCode: 0, stdout, stderr: "" });

/**
 * The whole point of the tool is that it is NOT shell-on-host: every id maps
 * to a command fixed in the source. Pinning the exact strings means widening
 * the allowlist, or letting caller text reach a command, shows up as a diff
 * here rather than slipping through review.
 */
const expectedCommands: Record<string, string> = {
  corosync_link_status: "corosync-cfgtool -s",
  corosync_conf: "cat /etc/pve/corosync.conf",
  datacenter_cfg: "cat /etc/pve/datacenter.cfg",
  storage_cfg: "cat /etc/pve/storage.cfg",
  cluster_firewall_file: "cat /etc/pve/firewall/cluster.fw",
  network_interfaces: "cat /etc/network/interfaces",
  zpool_status: "zpool status",
  zfs_datasets: "zfs list",
  zfs_encryption: "zfs get encryption,keystatus",
  apt_repositories: "apt-cache policy",
  ha_status: "ha-manager status",
  ha_watchdog_config: "cat /etc/default/pve-ha-manager",
  pve_services_status: "systemctl is-active pve-cluster corosync pveproxy pvedaemon pve-firewall"
};

describe("pve_run_host_diagnostic", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("covers every allowlisted id in this test, and nothing more", () => {
    expect([...hostDiagnosticIds].sort()).toEqual([...Object.keys(expectedCommands), "node_firewall_file"].sort());
  });

  it.each(Object.entries(expectedCommands))("runs the fixed command for %s", async (id, command) => {
    succeed("output\n");

    const result = await runHostDiagnostic(ssh, id);

    expect(result.ok).toBe(true);
    expect(runSshBatch).toHaveBeenCalledTimes(1);
    expect(runSshBatch).toHaveBeenCalledWith(ssh, command);
    expect(result.data).toEqual({ diagnostic: id, command, stdout: "output\n" });
  });

  it("ignores a node passed to a diagnostic that does not take one", async () => {
    succeed();

    await runHostDiagnostic(ssh, "zpool_status", "pve1; reboot");

    expect(runSshBatch).toHaveBeenCalledWith(ssh, "zpool status");
  });

  it("builds the per-node firewall path from a valid node name", async () => {
    succeed();

    const result = await runHostDiagnostic(ssh, "node_firewall_file", "pve-node.2");

    expect(result.ok).toBe(true);
    expect(runSshBatch).toHaveBeenCalledWith(ssh, "cat /etc/pve/nodes/pve-node.2/host.fw");
  });

  it.each([undefined, "", "pve1; reboot", "../../etc/shadow", "pve1/../x", "-oProxyCommand=x", "pve$(id)", "a".repeat(64)])(
    "rejects node %j for node_firewall_file before touching ssh",
    async (node) => {
      const result = await runHostDiagnostic(ssh, "node_firewall_file", node);

      expect(result.ok).toBe(false);
      expect(result.error?.code).toBe("HOST_DIAGNOSTIC_NODE_REQUIRED");
      expect(runSshBatch).not.toHaveBeenCalled();
    }
  );

  it("rejects an id outside the allowlist before touching ssh", async () => {
    const result = await runHostDiagnostic(ssh, "cat /etc/shadow");

    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe("HOST_DIAGNOSTIC_NOT_ALLOWED");
    expect(result.error?.hint).toContain("corosync_link_status");
    expect(runSshBatch).not.toHaveBeenCalled();
  });

  it("does not resolve ids inherited from Object.prototype", async () => {
    const result = await runHostDiagnostic(ssh, "constructor");

    expect(result.ok).toBe(false);
    expect(runSshBatch).not.toHaveBeenCalled();
  });

  it("turns a non-zero exit into a failed result carrying the exit code and stderr", async () => {
    runSshBatch.mockResolvedValue({ exitCode: 1, stdout: "", stderr: "zpool: command not found\n" });

    const result = await runHostDiagnostic(ssh, "zpool_status");

    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain("exit 1");
    expect(result.error?.message).toContain("zpool: command not found");
  });
});
