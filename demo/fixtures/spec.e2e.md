# Fixture Spec — Demo Workspace

Goal: validate a minimal project task with a deterministic test command.

Acceptance conditions:
- The task graph contains explicit dependencies and no cycles.
- Any file write and process execution pass through policy.
- Runtime output and exit status are captured independently from agent narrative.
- The receipt exposes unavailable evidence rather than assuming success.

This fixture is a test input only. It is not a real executed workspace.
