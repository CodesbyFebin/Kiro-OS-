/**
 * Standalone receipt verifier — called by the on-commit-verify hook
 * and usable from the CLI: node tools/test/verify-receipt.mjs [receipt.json]
 */
import { readFileSync } from 'node:fs';
import { verifyReceipt } from '../../backend/verification/receipt.js';

const file = process.argv[2];
let receipt;

if (file) {
  receipt = JSON.parse(readFileSync(file, 'utf8'));
} else {
  // Self-test with a stub receipt
  const { generateProblemSolvedReceipt } = await import('../../backend/verification/receipt.js');
  receipt = generateProblemSolvedReceipt({
    taskId:          'test-' + Date.now().toString(36),
    repoUrl:         'https://github.com/chithramathew/Kiro-OS--Agentic-Browser-Harness',
    upstreamProxy:   'TsinHzl/kiro2cc-proxy',
    agentTrace:      ['[ReconAgent] done', '[CodeAgent] done', '[VerifierAgent] done'],
    testOutput:      { exitCode: 0, passed: 14, failed: 0 },
    gatekeeperApproval: { approved: true, operator: 'test', timestamp: new Date().toISOString() },
    skillVersions:   ['agentic-awesome-skills@3.1.2'],
    diffSummary:     '+3 files',
  });
  console.log('Generated stub receipt:', receipt.receiptHash);
}

const { ok, checks } = verifyReceipt(receipt);
let passed = 0;
for (const c of checks) {
  const icon = c.pass ? '✓' : '✗';
  console.log(`  ${icon} ${c.name}`);
  if (c.pass) passed++;
}
console.log(`\n${passed}/${checks.length} checks passed — ${ok ? 'RECEIPT VALID' : 'RECEIPT INVALID'}`);
process.exit(ok ? 0 : 1);
