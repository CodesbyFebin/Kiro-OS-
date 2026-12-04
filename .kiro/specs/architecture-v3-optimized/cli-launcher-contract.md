# KIRO OS v3.0 — CLI launcher contract

> Status: **IMPLEMENTED** (`scripts/kiro-os.js`)

## 1. Command surface

```
kiro-os <command> [options]
```

| Command             | Aliases | Flags        | Description                                                      |
| ------------------- | ------- | ------------ | ---------------------------------------------------------------- |
| `boot`              | —       | `--fg`       | Start backend, wait for /health, run readiness probes, print URLs. |
| `status`            | —       | —            | Show PID, URL, uptime, KIRO Crew / Kiro Receipt / Kiro Runtime.  |
| `stop`              | —       | —            | SIGTERM the running server.                                      |
| `doctor`            | —       | —            | Real diagnostics: files, syntax, receipt chain, arch gate, /health. |
| `--help` / `-h`     | —       | —            | Print usage.                                                     |
| (no command)        | —       | —            | Same as `--help` (exit 0).                                       |

## 2. Environment variables

| Variable             | Default     | Description                                |
| -------------------- | ----------- | ------------------------------------------ |
| `PORT`               | `7778`      | Server port.                               |
| `HOST`               | `127.0.0.1` | Bind host.                                 |
| `KIRO_BRIDGE_TOKEN`  | (unset)     | Auth token for `/actions` (optional, dev). |
| `KIRO_RECEIPTS_FILE` | `./evidence/receipts.jsonl` | On-disk receipt chain path. |

## 3. Process state

- **PID file:** `.kiro/runtime.pid` (created on `boot`, removed on `stop`).
- **Log file:** `.kiro/runtime.log` (appended on every `boot`).
- The `boot` command spawns `backend/server.js` with `detached: true` and
  `child.unref()` so the CLI can exit without killing the server.
- The `--fg` flag runs the server in the foreground (stdio inherited) instead.

## 4. Readiness probes (boot + doctor)

The `boot` command waits up to 4.5 seconds for `GET /boot-status` to return
`{ ok: true }`, then runs eight authenticated readiness probes against the live
services. The launcher generates (or reuses) a `KIRO_BRIDGE_TOKEN` and passes it
to the spawned server, so its probes can hit the protected `/health`, `/receipts`,
and `/receipts/verify` endpoints.

| Probe                  | Endpoint (authenticated)                          | Method |
| ---------------------- | ------------------------------------------------- | ------ |
| KIRO OS Core           | `/health`                                         | GET    |
| KIRO OS Worker         | `/health`                                         | GET    |
| KIRO OS Event Stream   | `/health`                                         | GET    |
| Kiro Runtime           | `/health` (`services.workspace.standalone`)       | GET    |
| Kiro Evidence          | `/receipts`                                       | GET    |
| Kiro Receipt           | `/receipts/verify`                                | POST   |
| KIRO Crew              | `/health` (`services.swarm`)                      | GET    |
| Kiro Workspace         | `/sandboxes/KIRO-OS-standalone.html`              | HEAD   |

Each probe has a 1.5-second timeout. The output is one line per probe:

```
  [READY]   KIRO OS Core — v3.0.0-dev · 2ms
  [FAILED]  Kiro Workspace — HTTP 404
```

If all probes are READY, the command exits 0. If any probe fails, the command
still exits 0 (the server is running) but prints a warning.

### Public `/boot-status` endpoint (for the browser boot screen)

The `sandboxes/kiro-boot.html` page cannot use a bearer token (it's served to
the browser), so the server exposes a **public** `/boot-status` endpoint that
returns ONLY readiness booleans — no counts, no PIDs, no uptime, no secrets:

```json
{
  "ok": true,
  "version": "3.0.0-dev",
  "authRequired": true,
  "services": {
    "core": true, "worker": true, "events": true, "runtime": true,
    "evidence": true, "receipt": true, "crew": true, "workspace": true
  },
  "detail": { "runtimeSurfaces": 24 }
}
```

The boot HTML fetches `/boot-status` once and resolves each of the 8 check rows
from the corresponding boolean. SEC-006 in `scripts/test-security.js` asserts
that `/boot-status` is public, returns booleans only, and does NOT expose
`pid`, `uptimeSec`, or receipt counts.

## 5. Doctor diagnostics

`kiro-os doctor` runs:

1. Node.js version check (>= 18).
2. Required file existence (12 files, including the v3 alias files and the spec doc).
3. `node --check` syntax validation on every backend/assets/scripts JS file.
4. `node scripts/verify-receipt.js` (Kiro Receipt chain integrity).
5. `bash scripts/verify-arch.sh` (architecture gate).
6. Live `/health` probe.

Exit code 0 if all checks pass, 1 if any fail.

## 6. package.json wiring

```json
{
  "bin": { "kiro-os": "./scripts/kiro-os.js" },
  "scripts": {
    "boot":   "node scripts/kiro-os.js boot",
    "status": "node scripts/kiro-os.js status",
    "stop":   "node scripts/kiro-os.js stop",
    "doctor": "node scripts/kiro-os.js doctor",
    "start":  "node backend/server.js",
    "verify": "node scripts/verify-receipt.js",
    "assemble": "bash scripts/assemble-final.sh"
  }
}
```

## 7. Project-owned command

`kiro-os` is the project-owned command. It does NOT take over `kiro-cli`, which
belongs to the installed Kiro tooling. KIRO OS boots independently and optionally
connects to the official Kiro CLI through ACP (M4 in the implementation roadmap).
