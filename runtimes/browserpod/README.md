# BrowserPod Runtime Adapter — Proposed MVP

The adapter is a stub. The current public docs describe BrowserPod as a browser-hosted WebAssembly microVM, with a Linux-like kernel and Node.js/Rust/C++ workloads; Python is documented as preview. The filesystem is virtual and persisted through IndexedDB with origin scoping. Browser fetch is CORS-constrained; BrowserPod Edge adds allowed-domain TCP and inbound Portals.

Do not claim arbitrary native npm packages, unrestricted Linux, unrestricted TCP, headless service hosting, GPU support, or cloud-grade availability. PTY, signals, concurrency limits, and storage lock semantics require version-pinned tests and remain unknown in this baseline.

Before implementation, pin the package version, review licensing, verify the security model, probe runtime capabilities, and add cancellation/output/persistence tests.

Sources reviewed 2026-12-03: https://browserpod.io/docs/overview and https://browserpod.io/docs/understanding-browserpod/filesystem
