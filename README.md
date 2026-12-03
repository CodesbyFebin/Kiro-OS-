# Kiro OS — Browser Harness

Kiro OS is a browser control plane for agentic work: one workspace for planning, editing, running code, supervising a crew, and inspecting evidence.

This repository now contains the complete browser harness preview from the supplied ecosystem bundle, including the source tree and its prebuilt standalone HTML. It is an executable product preview; it does not yet claim to be a production agent service or a production security boundary.

## Run the browser harness

Use a local static server so workers and asset requests have a stable origin:

```bash
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in a current Chrome based browser. For the local WebGPU model, use Chrome 113+ with WebGPU enabled. You can also open `dist/KIRO-OS-standalone.html`; it bundles the interface and browser workers into one file.

The first local model download is large (about 900 MB). It starts only when you choose **Download** for **WebGPU Local (1.5B)**. Until weights are downloaded, the UI uses a clearly labelled local stub. Hosted model choices require your own provider key.

## What is included

- Unified desktop shell with Sessions, IDE, CLI, Browser, Mobile, Crew, Evidence, Registry, Knowledge, MCP, and Settings surfaces.
- Shared JSON-RPC gateway, local workspace VFS, worker based JavaScript runtime, npm registry cache, and hash linked evidence preview.
- Four workspace personalities with different agent rosters and starter files.
- WebGPU model selection and an explicit no-weights fallback.

The runtime is browser native and Node compatible in the areas listed in [the runtime notes](docs/runtime.md). It is not a host Node installation, full Linux container, Kiro IDE product, or Kiro CLI process. Agent rosters, sessions, approvals, evidence, browser checks, and several service panels in this build are local preview state; they are not backed by a production ACP gateway, BrowserPod, PostgreSQL, or real remote agent sessions.

## Source and build

The modular source is in `assets/`, `sandboxes/`, and `workers/`. `index.html` loads that source directly. Rebuild the bundled single file with:

```bash
node tools/bundle.mjs
```

Rebuild the bundled npm registry separately with:

```bash
python3 tools/make_registry.py
```

## Current implementation boundary

The supplied M0–M2 architecture documents are preserved under [`docs/reference`](docs/reference). They describe a separate control-plane architecture and are reference material, not evidence that those services are integrated into this browser preview.

The current preview has no remote agent ACP session, production BrowserPod sandbox, durable database, authenticated approval service, cryptographic signatures, or independent receipt verifier. The UI must not be used to represent these capabilities as production ready. See [`docs/implementation-status.md`](docs/implementation-status.md) and the detailed [runtime limitations](docs/runtime.md).

## Project status

**Development preview.** The interface and in-browser runtime are usable locally. Production use remains blocked on real runtime isolation, authenticated approvals, durable event storage, independent verification, and end-to-end integration.

## Naming

Kiro OS is an independent project. It is not an AWS product, is not endorsed by AWS, and does not claim affiliation with Kiro. The project name is provisional and should receive trademark review before commercial launch.
