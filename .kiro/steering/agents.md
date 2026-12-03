# Agents — KIRO OS 6-Agent Crew

## Crew roster

| Agent | Role | Layer | Skills used |
|---|---|---|---|
| recon-agent | Codebase analysis, knowledge graph | Layer 4 | kirograph, codebase-memory-mcp |
| code-agent | UI rebuild, README, pitch deck | Layer 4+5 | agentic-awesome-skills, ui-ux-pro-max-skill |
| security-agent | OWASP/NIST/MITRE scan | Layer 6 | UnitOneAI/SecuritySkills |
| verifier-agent | Playwright test suite, screenshot hash | Layer 4 | playwright MCP |
| gatekeeper | Human-in-the-loop approval gate | Layer 6 | JEVS policy engine |
| receipt-agent | zkVM proof + ledger seal | Layer 4+6 | RISC Zero zkVM (stub → Bonsai) |

## Coordination

1. recon-agent runs first, writes /workspace/.kiro/recon.md.
2. code-agent + security-agent run in parallel, reading the recon report.
3. security-agent can PAUSE the pipeline by flagging a high-risk CVE — the JEVS Gatekeeper fires.
4. Human approves or rejects via the Gatekeeper banner.
5. verifier-agent runs the full test suite, captures screenshot.
6. receipt-agent seals the Problem-Solved Receipt and appends to the ledger.

## A2A

Each agent exposes a Signed Agent Card (A2A protocol).
The Verse Control Tower validates cards before delegation.
kiro-a2a-bridge translates A2A calls into Kiro tools via MCP.
