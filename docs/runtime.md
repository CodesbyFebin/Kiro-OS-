# Browser Runtime Notes

The Kiro OS preview executes JavaScript in a browser Worker against a virtual filesystem and a compatibility layer for selected Node.js APIs. It provides a controlled browser workspace that is separate from the user's host shell.

It does not launch host processes or a Linux VM. The supported module list and unsupported operations are exposed in Settings. Network access and package resolution are limited by browser CORS and the configured package sources. The worker boundary protects UI responsiveness; by itself it is not a cross-origin security boundary for arbitrary hostile code.

The WebGPU model is separate from code execution. Selecting **WebGPU Local (1.5B)** requires a compatible browser and downloads model weights on demand. If that path is unavailable, the interface retains the labelled local stub and reports model load errors.
