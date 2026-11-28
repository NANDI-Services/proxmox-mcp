<!-- doc-governance:map v1 -->
sealed_sha: 2ab28dfa893ef7d9f2c5707b36b7451680c30e43
sealed_at: 2026-11-28T21:08:28.927Z
tool_version: 0.9.5
sealed_dirty:
  - ea70461f350398893871f08cc09660360065b523 .github/workflows/release.yml
  - 891ea1e2baddbab0cada0c8a915c58d134e735bd .mcp/server.json
  - aa848c10d46820d661127b2e78c7d23dcef4bbda AGENTS.md
  - 61af3258e2364a155fb8723638bf60908af6afea CLAUDE.md
  - 64a8fcb35af005daee1ac78326f74fae092c6476 CONTRIBUTING.md
  - d7a59e1d10d570e3fdb74dd4e4b2b23736f61f4b COOKBOOK.md
  - 33b96d3941c42f6aa7c32d684bff642b21d69559 README.md
  - 03f99e576e9d515ac8e7c273f152aabb3cc5433f SECURITY.md
  - d0079438e1f498e2a88d13e4110587b60983a3d6 docs/CLAUDE_CODE_SETUP.md
  - 2d7778b2be64392ff9e083cf1bb2206eb04ae866 docs/EMPEZAR.md
  - 40c108bfe9e9dedb8c8e2ab6ce552406480171da docs/FAQ.md
  - a12ab5d6a9ce64fe6eb77c6f6f61cc364b90a438 docs/INSTALL_WINDOWS.md
  - 6cc4f02db23806f026f9771a0fc6f2f334863ae9 docs/PERMISSIONS.md
  - e03314f861d93f95fb8510f78875fc2b1be16aa7 docs/QUICKSTART.md
  - 3a3d26d628ae3fcffaaa02936d7939690e91c03c docs/RELEASE_NOTES_1.0.0.md
  - bc7c26b0e14d0fe0ba065995bfab81bfe084c218 docs/SECURITY.md
  - e0d1e2938294a9f358bc21cfb3e02ab530ddc82e docs/THREAT_MODEL.md
  - 02c4d143079086215b3fd201ecf9a6c4df591fb8 docs/TROUBLESHOOTING.md
  - e1ecea848e31eadcd44d76419eccad74863380ab docs/VSCODE_SETUP.md
  - f66027f82e2db4387faa73dc271a5f6fe15b0f79 marketplace/agent-plugin-marketplace/README.md
  - 11b7fca3679b8e073a36389211b9413abe2872ad marketplace/agent-plugin-marketplace/plugins/nandi-proxmox-mcp/commands/setup.md
  - f594f58cc506f50ec80005b3dfef07d99d279a20 marketplace/listing.md
  - 891ea1e2baddbab0cada0c8a915c58d134e735bd marketplace/mcp-registry/server.json
  - e598b514ca9c4ba6b7223df03da5708334749c3d marketplace/security.md
  - 1e1de410a5a57b51c99dc45c5d86985e43c3a62f mcp-manifest.json
  - 4584311f92562497945b6022feed6f19467dd1e0 package-lock.json
  - 8d10b4bb041e870deec854f5d0bfaf54edc9e7a8 package.json
  - da935eecf0a94fd5682bc88365f0786a6735bdb4 scripts/validate-live-tools.mjs
  - 8701891b01198910771123dd2cd47041ef27800b src/cli/main.ts
  - f6edc21a46651be01406aa595098a92e9a3b3f17 src/cli/setup.ts
  - abb9656117a724a4f4251202fed937a8d76c9882 src/codemode/constants.ts
  - b03419ea3a19babf667c884e2f6f378424d901d7 src/codemode/register.ts
  - 02e8db8e7eb46f9c2ed999240cb3bed43ec7d0d4 src/codemode/sandbox.ts
  - 5a3d470d3dd03f138132c77bbd14d652248dbbad src/codemode/search.ts
  - d78820301a88dc57ab6430ee0683b8e01fd4238f src/config/installDescriptor.ts
  - b89a4683fe4f8cdf20a272761c46e47593b238f0 src/config/permissions.ts
  - 9652ed538e3fa8f184192cf185ecf6e162aad7c1 src/server/invokeTool.ts
  - e39e97f5171bbee4094db4341f358616fa10f935 src/server/mcpResult.ts
  - 49d92b35fe2cbb135edd4ca159be077b62d091a9 src/server/policy.ts
  - b0bab5ff900259ebc5fd4202257ff05636b76e61 src/server/toolRegistry.ts
  - 0c5b1f6ee0986beb11cf259cbdec9fceb767acef tests/e2e/mcpHarness.ts
  - f8996e13acd7053fb387c6a372efbeb286d07d62 tests/integration/prompt-protocol.test.ts
  - 1978be6c0f3b182e01b6d9d2db80d10367d05e52 tests/unit/catalog-policy.test.ts
  - 17edf9cc404502766b1f772485a3012f7bf54dcf tests/unit/clients.test.ts
  - 10e9acb5b2ea2445986f46026d09778faf1361ad tests/unit/codemode-registration.test.ts
  - 5c9792046f13e10d45df3468316c47acd9be3883 tests/unit/codemode-sandbox.test.ts
  - 2eac15c019ee493a72b37ca54584dc66f90bc5f4 tests/unit/codemode-search.test.ts
  - 5e954d9430a23e995dde577f294070d7099124e8 tests/unit/host-tools-catalog.test.ts
  - 4b57ec16415d45e08106ea407b08c9832fd19ea3 tests/unit/human-gate.test.ts
  - af0f8a40acb4811e63a7c45b1b96e8b3112b77ef tests/unit/permissions.test.ts
  - 64036554435a26883a929dff3986b4b61098f226 tests/unit/setup-options.test.ts

## Inventory

### AGENTS.md
title: AGENTS.md
headings:
  - H1: AGENTS.md
  - H2: Release Fastpath (Lecciones de la sesión)
  - H3: Por qué se demoró
  - H3: Errores cometidos
  - H3: Qué se aprendió
  - H2: Releases: automáticas por push a main
  - H2: Runbook para releases manuales (fallback)
  - H3: 1) Gates técnicos (bloqueantes)
  - H3: 2) Runtime smoke (HTTP)
  - H3: 2b) Gate humano sobre operaciones destructivas (bloqueante)
  - H3: 3) Pre-publish de paquete
  - H3: 4) Publish npm
  - H3: 5) Publish MCP Registry / Marketplace
  - H3: 6) Regla de seguridad de release
  - H2: Documentation Sync Gate (Mandatory)
  - H3: Trigger
  - H3: Required doc check (always)
  - H3: Blocking rule
  - H3: Allowed exception: `no-doc-change`
  - H3: Closure report requirement
code_refs:
  - .nandi-proxmox-mcp/config.json
  - /health
  - /mcp
  - /ready
  - 0.3.1
  - 0.3.2
  - 127.0.0.1
  - AGENTS.md
  - CONTRIBUTING.md
  - NANDI-Services/proxmox-mcp
  - README.md
  - auto-release.yml
  - ci.yml
  - mcp-publish.yml
  - package.json
  - release.yml
  - scripts/set-version.mjs
  - set-version.mjs
  - tools/list
  - validate-package-metadata.mjs

### CHANGELOG.md
title: Changelog
headings:
  - H1: Changelog
  - H2: 0.4.1 - 2026-10-26
  - H3: Fixed
  - H2: 0.4.0 - 2026-10-26
  - H3: Added
  - H2: 0.3.3 - 2026-08-13
  - H3: Changed
  - H2: 0.3.2 - 2026-08-13
  - H3: Fixed
  - H2: 0.3.1 - 2026-08-13
  - H3: Added: a person has to approve destructive operations
  - H3: Fixed: the guided setup was unreachable
  - H3: Added: onboarding for people who have never used an MCP
  - H3: Corrected documentation
  - H3: Added: multiple Proxmox servers, and cluster-wide reach
  - H3: Behavior changes
  - H3: Fixed
  - H3: Added
  - H3: Documentation
  - H2: 0.2.4 - 2026-03-30
  - H2: 0.2.0 - 2026-03-29
  - H2: 0.1.4
  - H2: 0.1.3
  - H2: 0.1.2
  - H2: 0.1.1
  - H2: 0.1.0
code_refs:
  - .mcp.json
  - .nandi-proxmox-mcp/config.json
  - .vscode/mcp.json
  - /cluster/resources
  - /cluster/status
  - /etc/pve/priv/authorized_keys
  - /health
  - /ready
  - 0.0.0.0
  - 0.1.1
  - 0.1.2
  - 0.1.3
  - 0.2.4
  - 0.3.0
  - 0.3.1
  - 0.3.2
  - @modelcontextprotocol/sdk
  - FAQ.md
  - NANDI-Services/proxmox-mcp
  - PROXMOX_SETUP.md
  - QUICKSTART.md
  - README.md
  - SSH_SETUP.md
  - config.json
  - dist/src/...
  - docs/CLAUDE_CODE_SETUP.md
  - docs/E2E_LIVE_REPORT.json
  - docs/EMPEZAR.md
  - docs/RELEASE.md
  - docs/TOOLS.md
  - emulator/
  - emulator/README.md
  - error.cause
  - io.github.NANDI-Services/nandi-proxmox-mcp
  - marketplace/mcp-registry/README.md
  - mcp-manifest.json
  - package.json
  - permissions.ask
  - release.yml

### CLAUDE.md
title: CLAUDE.md
headings:
  - H1: CLAUDE.md
  - H2: What this is
  - H2: Commands
  - H3: The CLI has an interactive path that is easy to disable by accident
  - H2: Architecture
  - H3: Tools are data, not handlers
  - H3: Code Mode is the default surface
  - H3: Every call goes through the guardian
  - H3: Which tools exist depends on the environment
  - H3: Destructive tools need a human, and the wiring is not inside the tool
  - H3: REST is cluster-wide; SSH is not
  - H3: One process per Proxmox
  - H3: Transports
  - H2: Testing
  - H2: Publishing boundaries
code_refs:
  - .agents/
  - .claude/
  - .mcp.json
  - .vscode/mcp.json
  - /cluster/resources
  - /etc/pve/priv/authorized_keys
  - AGENTS.md
  - anthropic/requiresUserInteraction
  - config.json
  - descriptor.execute
  - docs/E2E_LIVE_REPORT.json
  - docs/TOOLS.md
  - emulator/
  - emulator/README.md
  - error.cause
  - package.json
  - permissions.ask
  - process.env
  - register.ts
  - sandbox.ts
  - scripts/validate-live-tools.mjs
  - scripts/validate-package-metadata.mjs
  - search.ts
  - src/
  - src/codemode/
  - src/config/clients.ts
  - src/config/fileConfig.ts
  - src/config/instances.ts
  - src/config/permissions.ts
  - src/guardian/errorMap.ts
  - src/guardian/guardian.ts
  - src/proxmox/client.ts
  - src/server/invokeTool.ts
  - src/server/mcpServer.ts
  - src/server/policy.ts
  - src/server/prompts.ts
  - src/server/toolRegistry.ts
  - src/ssh/nodeRouter.ts
  - src/tools/catalog.ts
  - tests/
  - tests/unit/human-gate.test.ts
  - tests/unit/prompts.test.ts
  - tests/unit/retry-policy.test.ts
  - tests/unit/setupWizard.test.ts
  - tools/list
  - vitest.config.ts
  - vitest.e2e.config.ts

### CODE_OF_CONDUCT.md
title: Code of Conduct
headings:
  - H1: Code of Conduct
  - H2: Our Commitment
  - H2: Expected Behavior
  - H2: Unacceptable Behavior
  - H2: Scope
  - H2: Reporting
  - H2: Enforcement
code_refs: []

### CONTRIBUTING.md
title: Contributing
headings:
  - H1: Contributing
  - H2: Requirements
  - H2: Local workflow
  - H2: Design rules
  - H2: Documentation sync gate (pre-commit)
  - H2: Pull request checklist
code_refs:
  - AGENTS.md
  - CONTRIBUTING.md
  - README.md
  - src/server/schemas.ts

### COOKBOOK.md
title: COOKBOOK
headings:
  - H1: COOKBOOK
  - H2: 1) Cluster inventory and visibility
  - H3: Get a quick cluster overview
code_refs:
  - Promise.all

### README.md
title: NANDI Proxmox MCP
headings:
  - H1: NANDI Proxmox MCP
  - H2: What stays enabled
  - H2: Required permissions
  - H2: Destructive confirmations
  - H2: Human approval
  - H2: Access tiers
  - H2: Runtime configuration
  - H3: Environment variables
  - H3: Local config file
  - H2: Code Mode
  - H2: Quick start
  - H2: Security Model & Residual Risk
  - H3: Trust Assumptions
  - H3: Residual Risks
  - H3: Security Responsibilities
  - H3: Safety Controls Implemented
  - H2: HTTP hardening
  - H2: SSH and command-execution hardening
  - H2: Security posture
  - H2: Publish flow
  - H2: Development
  - H2: Documentation Maintenance Policy
  - H2: Docs
  - H2: Registry and marketplace
  - H2: License
code_refs:
  - .claude/settings.json
  - .git/hooks/pre-commit
  - .github/workflows/ci.yml
  - .mcp.json
  - .nandi-proxmox-mcp/config.json
  - .vscode/mcp.json
  - /mcp
  - 0.0.0.0
  - 0.2.4
  - 0.3.1
  - 0.x
  - 1.0.0
  - 127.0.0.1
  - AGENTS.md
  - CONTRIBUTING.md
  - Promise.all
  - README.md
  - anthropic/requiresUserInteraction
  - auto-release.yml
  - core.hooksPath
  - docs/TOOLS.md
  - package.json
  - permissions.ask
  - pve.tools
  - release.yml
  - scripts/set-version.mjs
  - scripts/validate-package-metadata.mjs

### SECURITY.md
title: Security Policy
headings:
  - H1: Security Policy
  - H2: Security Model & Residual Risk
  - H3: Trust Assumptions
  - H3: Residual Risks
  - H3: Security Responsibilities
  - H3: Safety Controls Implemented
  - H2: Reporting
code_refs:
  - permissions.ask

### docs/CI_SECRETS.md
title: CI Secrets Policy
headings:
  - H1: CI Secrets Policy
  - H2: Allowed CI secrets
  - H2: Not allowed in CI
  - H2: Separation model
  - H2: Validation
code_refs: []

### docs/CLAUDE_CODE_SETUP.md
title: Using this MCP with Claude Code (and any other agent CLI)
headings:
  - H1: Using this MCP with Claude Code (and any other agent CLI)
  - H2: Before you start
  - H2: Setup
  - H3: Tool mode: Code Mode by default (1.0.0)
  - H3: Start read-only
  - H2: More than one Proxmox
  - H2: Clusters
  - H2: Other clients
  - H2: Verify
  - H2: If something fails
  - H2: A note on trust
code_refs:
  - .mcp.json
  - .nandi-proxmox-mcp/config.json
  - .vscode/mcp.json
  - /mcp
  - PROXMOX_SETUP.md
  - Promise.all
  - SSH_SETUP.md
  - anthropic/requiresUserInteraction
  - docs/THREAT_MODEL.md
  - permissions.ask
  - pve.call
  - tools/list

### docs/EMPEZAR.md
title: Empezar de cero
headings:
  - H1: Empezar de cero
  - H2: Qué es esto, en tres oraciones
  - H2: Antes de empezar
  - H2: Paso 1 — Crear el token en Proxmox
  - H3: Por qué el bloque dice `--privsep 0`
  - H3: Si preferís hacerlo a mano
  - H2: Paso 2 — Conectar
  - H3: «¿Cuánto puede hacer la IA?»
  - H3: «¿Necesitás ejecutar comandos adentro de los contenedores?»
  - H3: Qué escribe
  - H2: Paso 3 — Comprobar que anda
  - H2: Los dos caminos de instalación
  - H2: Cuando algo falla
  - H2: Preguntas que hace todo el mundo
  - H2: Una advertencia que conviene leer
  - H2: Seguir leyendo
code_refs:
  - .gitignore
  - .mcp.json
  - .nandi-proxmox-mcp/
  - .vscode/mcp.json
  - /
  - CLAUDE_CODE_SETUP.md
  - PERMISSIONS.md
  - THREAT_MODEL.md
  - TOOLS.md
  - TROUBLESHOOTING.md

### docs/FAQ.md
title: FAQ
headings:
  - H1: FAQ
  - H2: Does npm give me a Proxmox token?
  - H2: Can I run without global install?
  - H2: Is Windows the only platform?
  - H2: Where are secrets stored?
  - H2: Is HTTP transport supported?
  - H2: Why does my client show only three tools?
  - H2: I have never used an MCP before. Where do I start?
code_refs: []

### docs/INSTALL_WINDOWS.md
title: Install on Windows
headings:
  - H1: Install on Windows
  - H2: 1. Install prerequisites
  - H2: 2. Install package
  - H2: 3. Run guided setup
  - H2: 4. Validate
  - H2: 5. One-command script
code_refs: []

### docs/MARKETPLACE_GO_LIVE.md
title: Marketplace Go-Live Checklist
headings:
  - H1: Marketplace Go-Live Checklist
  - H2: Before publishing
  - H2: MCP Registry
  - H2: Marketplace / plugin artifacts
  - H2: Post-publish checks
  - H2: Security review items
code_refs:
  - .mcp/server.json
  - docs/SECURITY.md
  - marketplace/agent-plugin-marketplace/plugins/nandi-proxmox-mcp/.mcp.json
  - marketplace/agent-plugin-marketplace/plugins/nandi-proxmox-mcp/plugin.json
  - marketplace/listing.md
  - marketplace/mcp-registry/server.json
  - marketplace/security.md

### docs/MIGRATION_0_2.md
title: Migration Notes 0.2.x
headings:
  - H1: Migration Notes 0.2.x
  - H2: Summary
  - H2: Compatibility
  - H2: Key Runtime Changes
  - H2: Destructive Operations
  - H2: Legacy Aliases
  - H2: Recommended Post-upgrade Checks
code_refs:
  - 0.2.x

### docs/PERMISSIONS.md
title: Permissions and Trust Boundaries
headings:
  - H1: Permissions and Trust Boundaries
  - H2: Proxmox API token
  - H2: SSH access
  - H2: Why SSH is not removed
  - H2: Confirmation model
  - H2: Tier model
  - H2: Network exposure
code_refs:
  - /etc/network
  - /etc/pve
  - 0.0.0.0

### docs/PROXMOX_SETUP.md
title: Proxmox Setup (API Token + ACL)
headings:
  - H1: Proxmox Setup (API Token + ACL)
  - H2: Important
  - H2: The short way
  - H2: Create API token by hand
  - H3: Privilege separation is the one to get right
  - H3: The Token ID is case-sensitive
  - H2: Assign minimum ACL
  - H2: 403 ACL runbook
  - H3: Symptom
  - H3: Cause
  - H3: Fix
code_refs:
  - /
  - /vms/101

### docs/QUICKSTART.md
title: Quickstart
headings:
  - H1: Quickstart
  - H2: Fast install (Windows)
  - H2: Fast run (without global install)
  - H2: Fast repeatable setup (existing Proxmox server)
  - H2: Tool mode (new in 1.0.0)
  - H2: Doctor against your real Proxmox
  - H2: One-command Windows install
  - H2: What you need before setup
code_refs:
  - .nandi-proxmox-mcp/config.json
  - .vscode/mcp.json
  - CLAUDE_CODE_SETUP.md
  - EMPEZAR.md
  - PROXMOX_SETUP.md
  - SSH_SETUP.md
  - VSCODE_SETUP.md

### docs/RELEASE.md
title: Release and Publish Guide
headings:
  - H1: Release and Publish Guide
  - H2: Required order
  - H2: npm
  - H2: MCP Registry
  - H2: Marketplace
  - H2: CI/CD behavior
  - H2: Troubleshooting
  - H3: A release published to npm but the registry or the GitHub Release never happened
  - H3: The release job refuses to start, naming the ref
  - H3: `npm audit` fails because of a withdrawn or dev-only advisory
  - H3: npm package verification complains about repository/source
  - H3: Registry publish fails after npm publish succeeded
  - H3: Marketplace listing does not refresh
code_refs:
  - .mcp/server.json
  - 0.2.4
  - 0.3.1
  - ci.yml
  - marketplace/agent-plugin-marketplace/plugins/nandi-proxmox-mcp/.mcp.json
  - marketplace/agent-plugin-marketplace/plugins/nandi-proxmox-mcp/plugin.json
  - marketplace/mcp-registry/server.json
  - mcp-publish.yml
  - package.json
  - package.json.bugs
  - package.json.homepage
  - package.json.repository
  - release.yml

### docs/RELEASE_NOTES_0.1.4.md
title: Release Notes - v0.1.4
headings:
  - H1: Release Notes - v0.1.4
  - H2: nandi-proxmox-mcp v0.1.4 is live
  - H3: Highlights
  - H3: Install
  - H3: Registry verification
  - H2: Public announcement copy (short)
  - H2: Launch checklist
code_refs:
  - 0.1.4
  - io.github.NANDI-Services/nandi-proxmox-mcp
  - v0.1.4

### docs/RELEASE_NOTES_0.2.0.md
title: Release Notes 0.2.0
headings:
  - H1: Release Notes 0.2.0
  - H2: What’s New
  - H2: Security & Reliability
  - H2: Migration Notes
code_refs:
  - docs/MIGRATION_0_2.md
  - docs/TOOLS.md

### docs/RELEASE_NOTES_0.2.1.md
title: Release Notes 0.2.1
headings:
  - H1: Release Notes 0.2.1
  - H2: Highlights
  - H2: Notes
code_refs: []

### docs/RELEASE_NOTES_1.0.0.md
title: nandi-proxmox-mcp 1.0.0: Code Mode
headings:
  - H1: nandi-proxmox-mcp 1.0.0: Code Mode
  - H2: Why
  - H2: What changes
  - H2: What does not change
  - H2: Sandbox limits
  - H2: Upgrading
  - H2: New dependency
code_refs:
  - .claude/settings.json
  - .mcp.json
  - .vscode/mcp.json
  - Promise.all
  - anthropic/requiresUserInteraction
  - console.log
  - permissions.ask
  - pve.call

### docs/SECURITY.md
title: Security Guide
headings:
  - H1: Security Guide
  - H2: Scope
  - H2: What changed in the hardened release
  - H2: Secret handling
  - H2: Required permissions and why
  - H3: Proxmox API token
  - H3: SSH batch access
  - H2: Access control model
  - H3: Code Mode sandbox
  - H2: Destructive operations
  - H2: HTTP transport hardening
  - H2: Config and file handling
  - H2: TLS
  - H2: Logging
  - H2: Vulnerability reporting
  - H2: Related docs
code_refs:
  - .nandi-proxmox-mcp/config.json
  - /mcp
  - 0.0.0.0
  - anthropic/requiresUserInteraction
  - pve.call

### docs/SSH_SETUP.md
title: SSH Setup (Windows)
headings:
  - H1: SSH Setup (Windows)
  - H2: 0. Let the tool do both steps
  - H2: 1. Generate key
  - H2: 2. Copy public key to Proxmox host
  - H2: 3. Validate interactive SSH
  - H2: 4. Validate non-interactive batch SSH (required)
code_refs:
  - .pub
  - /root/.ssh/authorized_keys

### docs/THREAT_MODEL.md
title: Threat Model
headings:
  - H1: Threat Model
  - H2: Assets
  - H2: Trust boundaries
  - H2: Main abuse paths and mitigations
  - H3: 1. Cross-client state leakage in HTTP transport
  - H3: 2. DNS rebinding / host confusion
  - H3: 3. Command injection into local `ssh`
  - H3: 4. Command injection into helper commands
  - H3: 5. Memory pressure from unbounded subprocess output
  - H3: 6. Oversized or abusive HTTP requests
  - H3: 7. Supply-chain drift and unverifiable artifacts
  - H3: 8. Model-written scripts in Code Mode
  - H2: Residual risks
code_refs:
  - /mcp
  - anthropic/requiresUserInteraction
  - pve.call

### docs/TOOLS.md
title: Tool Catalog
headings:
  - H1: Tool Catalog
  - H2: Count By Category
  - H2: Tools
code_refs: []

### docs/TROUBLESHOOTING.md
title: Troubleshooting
headings:
  - H1: Troubleshooting
  - H2: 1) Proxmox 403 Forbidden (highest priority)
  - H3: Symptoms
  - H3: Likely cause
  - H3: Fix
  - H2: 2) SSH interactive works, batch fails
  - H3: Symptoms
  - H3: Fix checklist
  - H2: 3) TLS certificate errors
  - H2: 4) Token invalid/expired
  - H2: 5) MCP server missing in VS Code
  - H2: 6) Remote operation timeouts
  - H2: 7) MCP config invalid or not discovered
  - H3: Symptoms
  - H3: Fix
  - H2: 8) Client shows only 3 tools, or a script cannot call a tool
  - H3: Symptoms
  - H3: Fix
  - H2: 9) Manifest install fails
  - H3: Symptoms
  - H3: Fix
code_refs:
  - .vscode/mcp.json
  - /
  - mcp-manifest.json
  - tools/list

### docs/VSCODE_SETUP.md
title: VS Code MCP Setup
headings:
  - H1: VS Code MCP Setup
  - H2: 1. Run setup
  - H2: 2. Option A: Add server manually (Custom server)
  - H2: 3. Option B: Install from manifest
  - H2: 4. Validate response
  - H2: 5. Validate local compatibility
  - H2: 6. Common issues
code_refs:
  - .vscode/mcp.json
  - mcp-manifest.json

### emulator/README.md
title: Proxmox workflow emulator
headings:
  - H1: Proxmox workflow emulator
  - H2: Run it
  - H2: Driven by the test suite
  - H2: Fault injection
  - H2: Scope and honesty
code_refs:
  - emulator/
  - package.json
  - scripts/validate-live-tools.mjs
  - src/ssh/pctExec.ts
  - tests/e2e/globalSetup.ts

### marketplace/agent-plugin-marketplace/README.md
title: Agent Plugin Marketplace scaffold
headings:
  - H1: Agent Plugin Marketplace scaffold
  - H2: How to use
  - H2: Plugin payload
  - H2: Tool mode
  - H2: Notes
code_refs:
  - .mcp.json
  - NANDI-Services/nandi-plugins-marketplace
  - plugins/nandi-proxmox-mcp/.mcp.json
  - plugins/nandi-proxmox-mcp/plugin.json

### marketplace/agent-plugin-marketplace/plugins/nandi-proxmox-mcp/commands/setup.md
title: (untitled)
headings:
  - H2: 1. Find out where they are
  - H2: 2. Get an API token
  - H2: 3. Run setup
  - H2: 4. Check it
  - H2: 5. Prove it works
  - H2: Ground rules
code_refs: []

### marketplace/listing.md
title: nandi-proxmox-mcp Marketplace Listing
headings:
  - H1: nandi-proxmox-mcp Marketplace Listing
  - H2: Short Description
  - H2: Long Description
  - H3: Why this server
  - H3: Security Notes
  - H3: Install Source
  - H3: Support
  - H3: Category Suggestions
  - H3: Assets
code_refs:
  - marketplace/icon.png
  - marketplace/screenshot-setup.png
  - mcp-manifest.json

### marketplace/mcp-registry/README.md
title: MCP Registry manual fallback
headings:
  - H1: MCP Registry manual fallback
  - H2: Publish
  - H2: Verify
  - H2: Notes
code_refs:
  - .mcp/server.json
  - marketplace/mcp-registry/server.json
  - release.yml

### marketplace/security.md
title: Marketplace Security Notes
headings:
  - H1: Marketplace Security Notes
  - H2: Authentication model
  - H2: Secret handling
  - H2: Minimum ACL
  - H2: Known high-impact failure modes
  - H2: Runtime hardening
  - H2: TLS self-signed caution
  - H2: Token rotation
code_refs:
  - .nandi-proxmox-mcp/config.json
  - docs/TROUBLESHOOTING.md
