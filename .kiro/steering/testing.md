# Steering — Testing and Evidence

- Test the boundary, not merely the UI state.
- Every critical authorization test must prove the runtime did not execute the denied operation.
- Test approval replay, changed parameters, cross-workspace use, expired grants, and principal mismatch.
- TestsPassed is derived from captured runtime exit code or structured framework output; agent narrative is ignored.
- A verification run is a distinct actor/process with read-only access to immutable artifacts and a recorded method.
- A skipped/todo test is pending, not passing.
- Record runtime version, adapter version, test command, environment digest, output hash, and limitations.
