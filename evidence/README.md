# Evidence

The SHA-256 receipt chain is written here as `receipts.jsonl` by
`backend/server.js` (when running) and by `backend/swarm.js` (when invoked
from Node directly). The browser path stores the same chain in
`localStorage['kiro-os.v2.receipts']`.

To verify the on-disk chain:

```bash
node scripts/verify-receipt.js
```

The chain is empty by default. Run the ShipOS surface, KiroGit, or any of the
native capability apps (Wallet, Email, WhatsApp, Mobile) to produce receipts.
