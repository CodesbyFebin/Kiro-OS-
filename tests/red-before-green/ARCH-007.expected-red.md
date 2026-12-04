# ARCH-007 red-before-green evidence target

The security acceptance test must be demonstrated against a real receipt projector before the security gate is eligible to pass. The current repository has only a stub receipt generator, so the test is tracked as pending rather than causing the baseline CI to fail or being counted as passing.

When implementation begins, create an isolated red-before-green commit or branch where the runtime evidence is fixed (exit code 1, framework output contains failures, agent narrative says passed) and the projector incorrectly claims success. Preserve the failing test output as evidence. The next implementation commit must make the same test pass without weakening the assertion.

This file is a test plan, not a recorded red run. No such run has been performed yet.
