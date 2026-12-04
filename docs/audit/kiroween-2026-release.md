# KIRO OS — Kiroween 2026 audit and submission brief

**Category decision:** Frankenstein. **Pitch:** Approve an agent-proposed action. Verify the decision record.

A developer reviewing agent changes needs to see exactly what the agent proposed and be able to verify what was approved later. KIRO OS combines a browser workspace, a gate that binds the decision to the request, and a SHA-256 decision ledger. The release candidate demonstrates that interaction with a scripted proposal and a real verifier.

## Release verdict

| Priority | Finding | Evidence and disposition |
| --- | --- | --- |
| P0 | The competition repo and uploaded archive are different builds | Public GitHub HEAD `1040d9b8` is package 1.7.0. The uploaded Kiroween ZIP has a different backend, UI, CI and root package. The updated candidate uses the ZIP baseline. Review provenance and release the same checkout used in the video and test instructions. |
| P0 | GitHub’s demo script promotes simulated work as measured evidence | `backend/orchestrator/swarm.js` reports fixed scan results and fourteen passing tests after timers. `DEMO_SCRIPT.md` narrates them as live. `backend/verification/receipt.js` checks a digest-based zkVM stub. The new script records the candidate's tested gate and ledger path. |
| P0 | Approval binding was optional in the ZIP baseline | The original `backend/swarm.js` filled omitted fields from the pending operation. Candidate approval and rejection require the exact invocation ID and parameter hash, and reject unknown decisions. Browser controls now show the identifiers and send both fields. |
| P0 | Decision evidence and execution evidence were conflated | ZIP dispatch journals events and decisions. The named `file.write` fixture produces a decision receipt. A successful approval provides no evidence of a host write. The new quickstart and test output describe the observed actions. |
| P0 | Sponsor-tool usage must be demonstrated | Root `.kiro/` and MIT license exist on both baselines. Show real Kiro usage with a spec, the corresponding implementation and test, and a development artifact. Public hook JSON and ZIP Markdown hook notes require validation in the actual Kiro tool before claiming they ran. ACP tests use a mock. |
| P1 | Self-consistent hashes are insufficient for provenance | The verifier rejects an edit to an existing chain. A trusted checkpoint or signature is necessary to detect replacement of the whole chain. Reserve attestation language for evidence with an authenticated origin. |
| P1 | Bundles and hosted judge path require verification | The public bundle command emitted an HTML file. The uploaded archive's bundled HTML is separate from the changed source, and `dist/` is ignored by Git. Point judges at the candidate's source-served Kiro Gate. Ensure release CI has a reproducible dist strategy before shipping the bundled HTML as the entrypoint. |

## Test record

- **Public GitHub checkout:** Seven mock ACP bridge checks passed, and the standalone bundle command emitted HTML. Its demo and receipt claims were reviewed against source. The mock checks provide protocol evidence.
- **Uploaded Kiroween checkout:** Architecture metadata, auth/security checks, WebSocket handshake and Origin checks, seven mock ACP checks, and receipt verification ran successfully. The original ledger has four entries.
- **Updated candidate:** The golden-path test checks authenticated health, fixture dispatch, pause, missing or changed approval identifiers, exact approval, two valid decision receipts, and rejection of a mutated claim. The WebSocket integration check and assembly smoke test ran. Browser playback, public deployment, real Kiro CLI connectivity, and video upload remain unverified.

## Prize strategy

The official multiple-prize rule allows one overall **or** one category prize per project, plus any qualifying bonuses. Target first overall or Best Frankenstein, with Best Demo as the primary bonus. Best Demo also requires the entry to finish in the top 10% overall.

| Track | Recommendation |
| --- | --- |
| Overall and Best Frankenstein | Enter one Frankenstein submission. Show the browser UI, bound approval, and portable ledger working together. Overall awards are evaluated across eligible entries. |
| Best Demo | Open on the pending write and show the changed digest failing before the original succeeds. Close on the verifier rejecting a changed claim. The rules limit this prize to eligible entries in the overall top 10%. |
| Blog Post | Write a first-person account of a real Kiro-driven design or testing decision. Publish it on a third-party blog in the submission period, mention Kiroween 2026, and provide the link. |
| Social Blitz | Lead the public post with #KiroweenHackathon26. Share your actual favorite Kiro feature and how it changed one part of your workflow. Include the exact post URL. |
| Blog and Social Blitz | Publish a third-party build article that mentions Kiroween 2026 during the submission window. For Social Blitz, start the public post with `#KiroweenHackathon26` and describe one genuine Kiro workflow insight. Include the URLs in Devpost. |
| Best Kiro Crew App | Consider this only with a qualifying new, separate public Crew app repo and feature writeup. Personas and config files in KIRO OS do not supply that evidence. |
| Other categories and eligibility bonuses | Enter another main category only with a substantially different qualifying project. Claim founder, student, or 2025 participation bonuses only if the entrant meets the relevant requirements. |

## Devpost description

**KIRO OS — Approve the action. Verify the record.**

When an agent proposes a change, the reviewer needs the exact action, its scope, and a record they can inspect later. KIRO OS gives developers a browser workspace for that decision. The demo uses a scripted file-write proposal. Kiro Gate shows the pending action and binds approval to its invocation ID and SHA-256 parameter digest. A separate verifier checks the resulting decision ledger and flags an edited entry.

**Try it:** Open Kiro Gate and run the approval fixture. Inspect the proposed parameters and approve or reject. From the challenge checkout, run `npm run test:golden` to verify the backend decision flow and edited-ledger check.

## Final release gates

1. Confirm the candidate's source history, entrant ownership and disclosures for pre-existing work. The official rules require a newly created project during the submission period.
2. Publish the reviewed source with MIT licensing and root `.kiro/`. Serve Kiro Gate from the same commit and open the link logged out in a fresh browser profile.
3. Record the walkthrough in `demo/golden-path.md`. Show evidence of actual Kiro usage alongside the test. Upload the video publicly to YouTube and keep it under three minutes.
4. Supply the working app, GitHub and video URLs and a truthful Kiro writeup in Devpost. Add eligible bonus links before the deadline. The official deadline is **5 December 2026, 3:30 a.m. IST**.

[Kiroween event](https://kiroween.devpost.com/) · [Official rules](https://kiroween.devpost.com/rules) · [Audited GitHub repository](https://github.com/chithramathew/Kiro-OS--Agentic-Browser-Harness)
