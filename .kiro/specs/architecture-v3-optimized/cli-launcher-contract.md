# KIRO OS CLI Launcher Contract

## Purpose
Provide a single, predictable terminal entry point that boots KIRO OS and enters its browser workspace.

## Executable
Use the project-owned command \`kiro-os\`. Do not take over the name \`kiro\` or \`kiro-cli\`, which may refer to official Kiro tooling on the developer machine.

## Command grammar

\`\`\`text
kiro-os [command] [options]

Commands:
  boot       Preflight, start services, then open KIRO OS Workspace
  open       Open an already-running workspace URL
  status     Report API, worker, event stream, runtime and bridge health
  stop       Gracefully stop services started by this launcher
  doctor     Diagnose dependencies, config, ports and storage
  run        Submit a task to the active workspace
  version    Print launcher and server versions
  help       Show command help

Options:
  --port <number>
  --host <address>
  --no-open
  --headless
  --offline
  --workspace <path>
  --runtime <webvm|local|remote>
  --json
\`\`\`

## Boot contract
1. Resolve workspace root and load validated config.
2. Acquire process lock to prevent duplicate local instances.
3. Check Node version, dependencies, port and data directory.
4. Apply safe, non-destructive migrations.
5. Start API and event stream; wait for health readiness.
6. Start worker supervisor; wait for worker readiness.
7. Detect optional Kiro CLI executable and ACP support.
8. Start optional bridge only when configured and authorized.
9. Print actual status table and workspace URL.
10. Open browser unless --no-open or --headless.
11. Keep foreground process alive; Ctrl+C performs graceful shutdown.

## Failure semantics
- A failed mandatory service returns non-zero and tears down services started in this boot.
- Optional integrations report DEGRADED or SKIPPED and do not prevent standalone boot.
- Port collision reports the port and suggested --port alternative; never kill an unrelated process.
- Migration failure aborts startup and preserves diagnostic output.
- Ctrl+C requests graceful worker cancellation, sandbox cleanup and server shutdown.
- \`stop\` only stops processes owned by the launcher lock/PID metadata.
- Never print secret values or place tokens in command-line arguments.

## Exit codes
- 0 success
- 1 general startup/runtime failure
- 2 invalid arguments/configuration
- 3 prerequisite missing
- 4 port/resource conflict
- 5 health readiness timeout
- 6 authorization or capability denied

## Integration with Kiro CLI
- Detect the official Kiro CLI using executable discovery and version checks.
- Connect through its supported Agent Client Protocol (ACP) integration.
- Keep KIRO OS's own task, policy, approval and evidence services authoritative.
- Kiro CLI is an optional agent backend, not the KIRO OS kernel.
- Never fake an ACP connection or infer availability solely from a config file.
- If unavailable, offer supported alternatives (local Ollama, WebGPU, or offline mode) when configured.

## Package integration plan
- Add a small launcher entry point under \`bin/kiro-os.js\`.
- Add package \`bin\` mapping for \`kiro-os\`.
- Add \`npm run os\` as a repository-local alias.
- Preserve \`npm start\` as a backward-compatible server-only command until the launcher is proven.
- Test clean install, no Kiro CLI, Kiro CLI installed, port conflict, failed migration, worker crash, no browser, headless, offline and graceful stop.

## Security
- Bind local services to loopback by default.
- Require a random per-install bridge token; never use a hardcoded development token in production.
- Validate Origin and authentication for browser/bridge connections.
- Protect PID/lock files and workspace paths against symlink/path traversal attacks.
- Do not auto-enable Git push, deployment or destructive capabilities during boot.