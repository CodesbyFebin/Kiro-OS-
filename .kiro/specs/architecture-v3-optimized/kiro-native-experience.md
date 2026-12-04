# KIRO OS — Native Boot-to-Workspace Experience

**Status:** Proposed product and implementation specification  
**Principle:** KIRO OS is the product. Kiro CLI is the launcher/agent interface where installed and supported; it is not a separate competing product identity.

## Product journey

The experience must feel like booting into KIRO OS, not opening a generic dashboard.

1. User opens a terminal in the repository.
2. User runs the KIRO OS launcher command.
3. The launcher checks prerequisites and detects available Kiro CLI integration.
4. A branded boot sequence reports real startup checks.
5. The local KIRO OS services start (API, worker, event stream, optional bridge).
6. Browser opens the KIRO OS workspace at the local URL.
7. The user enters the KIRO OS Home/Workspace shell.
8. A first-run setup wizard helps select a project, connect a supported model, and choose an execution runtime.
9. The user creates a KIRO OS session and starts a Crew run.

## Command design

Preferred user-facing command namespace:
- \`kiro-os\` — unambiguous product launcher.
- \`kiro-os boot\` — run checks, start services and open the workspace.
- \`kiro-os status\` — show service, worker, provider and bridge status.
- \`kiro-os stop\` — graceful shutdown.
- \`kiro-os doctor\` — diagnose missing dependencies and configuration.
- \`kiro-os open\` — open an already-running workspace.
- \`kiro-os run "<task>"\` — create a run through the same policy/API path.

Do not shadow or impersonate the official \`kiro-cli\` executable. When Kiro CLI is installed, detect it and integrate through its documented ACP interface. KIRO OS remains independently launchable if Kiro CLI is absent; show "Kiro CLI integration unavailable" rather than failing the whole OS boot.

For repository development, support \`npm start\` as a compatibility alias and add a package script such as \`npm run os\` only after the launcher implementation exists. Do not document a command as available until it is implemented and tested.

## Boot sequence and screen states

### 0. Preflight
- Node version and package availability.
- Port availability.
- writable data/cache directories.
- configuration validity.
- database mode and migration status.
- Kiro CLI presence/version (optional integration).
- provider credentials availability without printing secret values.

### 1. Kernel / service startup
Display only checks that actually ran:
- KIRO OS Core API
- KIRO OS Worker
- KIRO OS Event Stream
- KIRO OS Runtime Registry
- Kiro CLI ACP Bridge (optional)
- Evidence Store
- Workspace UI

Each item reports CHECKING, READY, DEGRADED, SKIPPED or FAILED with a reason. Never animate fake progress or show green checks before the check completes.

### 2. Boot summary
Show:
- KIRO OS version and environment (local/dev/production).
- workspace path and local URL.
- selected execution runtime (Browser WebVM, local worker or remote provider).
- model route and whether it is local, hosted or unavailable.
- bridge status.
- warnings requiring user action.

### 3. Enter workspace
Open the browser automatically only when requested or when no existing workspace tab is detected. Print the URL and leave the terminal process attached with logs and Ctrl+C shutdown. Headless mode must be supported.

### 4. First-run onboarding
- Create or select a workspace.
- Open an existing repository or initialize a demo workspace.
- Select model route: local Ollama, browser WebGPU, configured hosted provider, or offline/no-model mode.
- Select runtime: Browser WebVM for interactive local demos, local worker for trusted development, or remote isolated provider when configured.
- Explain permission levels and ask before enabling external writes.
- Run a self-test that creates a real temporary artifact and verifies its digest.

## KIRO OS workspace shell

Persistent global navigation:
- **Home** — current workspace, recent runs and health.
- **Projects** — repository intake and project graph.
- **Crew** — six KIRO agents and task graph.
- **Workspaces** — files, editor, terminal and preview.
- **Runtimes** — WebVM, local and remote sandbox inventory.
- **Browser** — controlled browser sessions and previews.
- **Models** — local/hosted model routes, actual usage and budgets.
- **Approvals** — exact diffs and side-effect authorization.
- **Evidence** — artifacts, event history, receipts and verification.
- **Integrations** — Kiro CLI ACP, MCP and provider connections.
- **Settings** — identity, policy, keys, limits and preferences.

## Core interaction model

A user begins with an intent, not a disconnected tool:
1. New Session → describe desired outcome.
2. KIRO Planner → proposes tasks, dependencies, risk and required capabilities.
3. User reviews plan and budget.
4. KIRO Crew runs bounded tasks.
5. User inspects live diffs, previews, tests and security evidence.
6. Approval is requested for each policy-gated external side effect.
7. KIRO Verifier checks evidence and builds the receipt.
8. Session ends with a result summary and exportable evidence bundle.

## Offline-first behavior

- The shell and local workspace must boot without cloud account or external model.
- Local Ollama is an optional local model route; browser WebGPU is another optional route.
- Offline mode supports local file browsing, deterministic utilities and cached docs; do not pretend an unavailable model can answer.
- Remote integrations show explicit disconnected state.
- Queue local work safely and mark any action requiring network as WAITING_FOR_CONNECTION.
- Do not silently upload source files, prompts or artifacts.

## Accessibility and usability
- Keyboard-first navigation and command palette.
- Terminal output is copyable and screen-reader accessible.
- Clear empty, loading, offline, degraded, permission-denied and failure states.
- Responsive layout and reduced-motion support.
- Every risky action explains its target and consequence before approval.

## Acceptance criteria
- One documented launcher command starts the real services and opens the real workspace.
- Boot screen reflects actual health checks and startup failures.
- Missing Kiro CLI does not prevent standalone KIRO OS startup.
- When Kiro CLI exists, ACP bridge status is detected and accurately reported.
- Browser UI and CLI use the same authenticated API and policy decisions.
- Restart, stop, port conflict and partial-start failures have tested behavior.
- No simulated agent activity, fake metrics or synthetic success states appear in boot.
- The product is consistently named KIRO OS across title, navigation, CLI output and docs.