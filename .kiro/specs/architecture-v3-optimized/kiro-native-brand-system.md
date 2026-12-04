# KIRO OS — Native Brand and Terminology System

**Goal:** Remove generic prototype terminology and make the product read as one cohesive KIRO OS environment.

## Brand hierarchy

- Product: **KIRO OS**
- Tagline: **Build. Delegate. Execute. Verify.**
- Launcher: **KIRO OS Launcher** (\`kiro-os\`)
- Workspace shell: **KIRO OS Workspace**
- Agent team: **KIRO Crew**
- Agent roles: **Kiro Architect, Kiro Developer, Kiro Tester, Kiro Sentinel, Kiro Verifier, Kiro Coordinator**
- Project intake: **Kiro Launchpad**
- Execution runtime registry: **Kiro Runtime**
- Local Linux emulator: **Kiro WebVM** (powered by v86; do not imply Kiro built v86)
- Git workspace: **Kiro Source**
- Approval engine: **Kiro Gate**
- Evidence ledger: **Kiro Evidence**
- Signed result bundle: **Kiro Receipt**
- Model routing: **Kiro Model Hub**
- Integration directory: **Kiro Connect**
- Terminal: **Kiro Terminal**
- Browser and preview: **Kiro Browser**
- Local developer bridge: **Kiro CLI Bridge** (integration to the installed Kiro CLI ACP; not the official CLI itself)

## Rename map

| Existing / generic label | KIRO-native label |
|---|---|
| Verse Control Tower | KIRO OS Workspace |
| ShipOS intake | Kiro Launchpad |
| Swarm | Kiro Crew |
| JEVS Gatekeeper | Kiro Gate |
| Problem-Solved Receipt | Kiro Receipt |
| Evidence ledger | Kiro Evidence |
| Model picker / gateway | Kiro Model Hub |
| Sandbox manager | Kiro Runtime |
| Apps preview | Kiro Studio |
| CLI sandbox | Kiro Terminal |
| MCP panel | Kiro Connect |
| Repo browser | Kiro Source |
| Settings | Kiro Settings |

Legacy names may remain in migration notes and API compatibility aliases, but must not be visible in primary navigation or fresh product copy.

## Visual language
- Keep the existing ghost mark as the KIRO OS mascot, consistently used in launcher, favicon, boot screen and empty states.
- Deep charcoal background, restrained violet identity, cyan active/focus accent, green only for verified healthy state, amber for attention and red for blocked/error.
- Use one icon family, one spacing scale, one typography system and shared component tokens.
- Avoid imitating AWS Kiro product logos or implying official endorsement. KIRO OS is an independent project that integrates with Kiro tooling.

## Copy rules
- Say "KIRO OS is starting" only after the launcher begins real startup.
- Say "Kiro CLI connected" only after a real ACP connection succeeds.
- Say "Linux booted" only after v86 reports the guest ready; otherwise say "WebVM starting".
- Say "Tests passed" only with captured runner exit code zero.
- Say "Receipt verified" only when the independent verifier returns valid.
- Distinguish "powered by" dependencies from KIRO OS-owned modules.
- Never claim official AWS/Kiro affiliation or native product ownership of third-party runtimes.

## Branding acceptance
- Browser title, metadata, manifest, favicon, boot screen, navigation, CLI help, README, docs and error messages use the same KIRO OS identity.
- No old "Verse Control Tower" or "ShipOS" labels remain in primary user-facing surfaces after migration.
- Third-party product names remain accurate and are attributed.
- API identifiers are not renamed without versioning and compatibility tests.