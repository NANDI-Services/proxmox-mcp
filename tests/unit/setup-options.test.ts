import { afterEach, describe, expect, it } from "vitest";
import { resolveSetupConfig, resolveToolMode } from "../../src/cli/setup.js";

describe("setup options", () => {
  afterEach(() => {
    delete process.env.PROXMOX_TOKEN_SECRET;
  });

  it("resolves the tool mode to code by default and rejects unknown values", () => {
    expect(resolveToolMode(undefined)).toBe("code");
    expect(resolveToolMode("Classic")).toBe("classic");
    expect(resolveToolMode("both")).toBe("both");
    expect(() => resolveToolMode("turbo")).toThrowError(/Unknown tool mode "turbo"/);
  });

  it("builds runtime config from non-interactive flags", () => {
    const config = resolveSetupConfig({
      proxmoxHost: "pve.local",
      proxmoxUser: "svc_mcp",
      tokenName: "nandi-mcp",
      tokenSecret: "super-secret-token",
      sshKeyPath: "C:/Users/test/.ssh/id_ed25519"
    });

    expect(config).toMatchObject({
      proxmoxHost: "pve.local",
      proxmoxPort: 8006,
      proxmoxUser: "svc_mcp",
      proxmoxRealm: "pve",
      tokenName: "nandi-mcp",
      sshHost: "pve.local",
      sshPort: 22,
      sshUser: "root",
      sshKeyPath: "C:/Users/test/.ssh/id_ed25519"
    });
  });

  it("reads the token secret from PROXMOX_TOKEN_SECRET when --token-secret is absent", () => {
    process.env.PROXMOX_TOKEN_SECRET = "secret-from-env";
    const config = resolveSetupConfig({
      proxmoxHost: "pve.local",
      proxmoxUser: "svc_mcp",
      tokenName: "nandi-mcp",
      sshKeyPath: "C:/Users/test/.ssh/id_ed25519"
    });
    expect(config.tokenSecret).toBe("secret-from-env");
  });

  it("fails fast when required flags are missing", () => {
    expect(() =>
      resolveSetupConfig({
        proxmoxHost: "pve.local",
        proxmoxUser: "svc_mcp"
      })
    ).toThrowError(/--token-name, --token-secret/);
  });
});
