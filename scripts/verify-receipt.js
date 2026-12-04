#!/usr/bin/env node
/**
 * scripts/verify-receipt.js — offline SHA-256 receipt chain verifier.
 *
 * Reads the on-disk receipt chain (default: ./evidence/receipts.jsonl, override
 * with KIRO_RECEIPTS_FILE env var) and asserts that every receipt's hash matches
 * sha256(prevHash + canonical(event)). Prints a summary and exits 0 on success,
 * non-zero on failure.
 *
 * Usage:
 *   node scripts/verify-receipt.js
 *   KIRO_RECEIPTS_FILE=/tmp/receipts.jsonl node scripts/verify-receipt.js
 */

'use strict';

const path = require('path');
const fs = require('fs');
const RECEIPT = require(path.resolve(__dirname, '..', 'backend', 'receipt.js'));

const file = process.env.KIRO_RECEIPTS_FILE ||
             path.resolve(__dirname, '..', 'evidence', 'receipts.jsonl');

function readChain() {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    return raw.split('\n').filter(Boolean).map((line) => JSON.parse(line));
  } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e;
  }
}

const chain = readChain();
const result = RECEIPT.verify();

/* verify() reads from the same file (via loadChain), but we want a clear
 * standalone report too. */
console.log(JSON.stringify({
  file,
  ok: result.ok,
  count: result.count,
  brokenAt: result.brokenAt,
  reason: result.reason || null,
  head: chain.length ? chain[chain.length - 1].hash : null,
  genesis: RECEIPT.GENESIS,
}, null, 2));

if (chain.length === 0) {
  console.error('(no receipts on disk yet — chain is trivially valid)');
}

if (!result.ok) {
  console.error('\n✗ chain broken at receipt #' + result.brokenAt + ': ' + result.reason);
  process.exit(1);
}
console.error('\n✓ chain valid — ' + result.count + ' receipts verified');
process.exit(0);
