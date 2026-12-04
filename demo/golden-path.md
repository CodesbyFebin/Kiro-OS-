# KIRO OS demo — Approve the action. Verify the record.

**Category:** Frankenstein. KIRO OS brings together a browser workspace, a policy gate, and a portable SHA-256 decision ledger for people reviewing agent-proposed changes.

The checked path uses scripted proposals. The gate checks the actual request identifiers and the verifier reads the real records from disk. The fixture's `file.write` name represents a proposed write. Approval produces a decision receipt. Run the web surface and the backend proof as two explicitly labeled views.

## Judge quickstart

With Node.js 22 or newer, run from the root:

```sh
npm run test:golden
```

The command boots a temporary authenticated loopback server, records a scripted `spec.new` proposal, pauses on a proposed `file.write`, rejects an omitted binding and a changed hash, accepts the exact invocation ID and parameter hash, and verifies two on-disk receipts. It then edits the temporary receipt and checks that the verifier rejects it. It uses port 17891 and cleans up its temporary ledger.

For the browser walkthrough, serve the repository on loopback with `python3 -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000/sandboxes/shipos.html`. Use a fresh browser profile. Run the scripted plan, inspect the pending invocation and digest, and accept or reject it.

Receipt verification checks ledger integrity against its recorded hashes. Provenance and resistance to wholesale rewriting require an independently trusted checkpoint. The fixture does not attest to real repository edits, scans, model work, or zkVM execution.

## Public video script (2:25)

| Time | Screen | Narration |
| --- | --- | --- |
| 0:00–0:15 | Pending proposal in Kiro Gate | “An agent asks to write a file. Can you tell what you’re approving, and prove what you approved later?” |
| 0:15–0:45 | Browser fixture reaches a pause | “This scripted proposal stops at the gate. Here are the parameters, invocation ID and digest.” |
| 0:45–1:10 | Approve and inspect the receipt | “I approve this exact request. The decision is added to the ledger with its hash.” |
| 1:10–1:45 | Run the real backend test | “The backend refuses a decision with missing bindings or a changed digest. It accepts the pending request only with the original binding.” |
| 1:45–2:05 | Show verifier accepting originals and rejecting an edit | “The verifier reads the ledger from disk. Two original receipts pass. One edited claim makes the chain fail.” |
| 2:05–2:25 | Genuine Kiro spec, corresponding code and test | “Here is the spec that drove this check and the test that exercises it.” Show only Kiro work you can substantiate. |
