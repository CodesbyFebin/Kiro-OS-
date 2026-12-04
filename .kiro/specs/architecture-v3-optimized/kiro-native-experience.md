# KIRO OS v3.0 — Native boot-to-workspace experience

> Status: **IMPLEMENTED** (boot, status, stop, doctor, boot HTML probes, workspace handoff)

## 1. The experience

A user opens a terminal and types:

```
$ kiro-os boot
```

The launcher:
1. Spawns `backend/server.js` as a detached child process.
2. Polls `GET /health` until it returns `{ ok: true, ... }` (up to 4.5 seconds).
3. Runs **real readiness probes** against eight services.
4. Prints a `[READY]` / `[FAILED]` row for each.
5. Prints the entry URLs.
6. Says "Entering KIRO OS...".

The user opens the **Boot screen** URL in a browser. The boot HTML runs the same
eight probes in the page, showing each row going `PENDING → PROBING → READY/FAILED`.
When all probes resolve, the **Enter KIRO OS Workspace** button activates. The user
presses any key and the browser navigates to `KIRO-OS-standalone.html` — the full
KIRO OS Workspace.

## 2. The eight readiness probes

| Probe                  | Endpoint                                          | Method | READY condition                                            |
| ---------------------- | ------------------------------------------------- | ------ | ---------------------------------------------------------- |
| KIRO OS Core           | `/health`                                         | GET    | `data.ok === true`                                         |
| KIRO OS Worker         | `/health`                                         | GET    | `data.ok === true`                                         |
| KIRO OS Event Stream   | `/health`                                         | GET    | `data.services.websocket === 'ready'`                      |
| Kiro Runtime           | `/health`                                         | GET    | `data.services.workspace.standalone === true`              |
| Kiro Evidence          | `/receipts`                                       | GET    | `data.ok === true`                                         |
| Kiro Receipt           | `/receipts/verify`                                | POST   | `data.ok && data.result.ok === true`                       |
| KIRO Crew              | `/health`                                         | GET    | `data.services.swarm.ready === true`                       |
| Kiro Workspace         | `/sandboxes/KIRO-OS-standalone.html`              | HEAD   | `res.status === 200`                                       |

Each probe has a 2-second timeout. A probe that times out or errors is reported
as `FAILED` with an honest detail (`timeout`, `unreachable`, `HTTP 500`, etc.).

## 3. Workspace handoff

The boot HTML's `enter()` function:

1. Checks that `ready === true` (all probes resolved).
2. Adds the `entering` class to `<body>` (triggers a fade-out).
3. `fetch('KIRO-OS-standalone.html', { method: 'HEAD' })` to verify the file exists.
4. On 200: `window.location.href = 'KIRO-OS-standalone.html'`.
5. On missing file: shows the `no-workspace` notice.
6. On `file://` (where fetch is blocked): navigates directly; the browser
   honestly reports a 404 if the file is missing.

## 4. Degraded mode

If any probe fails, the boot still completes — the user can still enter the
workspace, but the status pill reads `degraded` and the hint says *"press any key
to enter the workspace (some services failed)"*. The user is never lied to.

## 5. CLI commands

| Command             | What it does                                                      |
| ------------------- | ---------------------------------------------------------------- |
| `kiro-os boot [--fg]` | Start backend, wait for /health, run readiness probes, print URLs. |
| `kiro-os status`    | Show PID, URL, uptime, KIRO Crew / Kiro Receipt / Kiro Runtime.  |
| `kiro-os stop`      | SIGTERM the running server.                                      |
| `kiro-os doctor`    | Real diagnostics: files, syntax, receipt chain, arch gate, /health. |
| `kiro-os --help`    | Print usage.                                                     |

## 6. What is NOT done (honest limits)

- The 50-second scripted boot animation from v2.0 has been removed. The new boot
  is real probes only (~2-4 seconds).
- The workspace handoff navigates to `KIRO-OS-standalone.html` but does not (yet)
  pass the probe results to the workspace as URL params or postMessage. The
  workspace re-establishes its own connection to the backend.
- The `kiro-os` CLI does not (yet) open the browser automatically. The user
  clicks the printed URL. (Adding `open` / `xdg-open` would require platform
  detection and is deferred.)
- The deeper integration milestones (M2–M13 in `implementation-roadmap.md`) are
  out of scope for this spec.
