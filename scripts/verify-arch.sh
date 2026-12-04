#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
echo 'Checking plane contract count and unique IDs...'
node --input-type=module <<'NODE'
import fs from 'node:fs';
const source = fs.readFileSync('packages/shared-contracts/src/planes.ts', 'utf8');
const ids = [...source.matchAll(/id: '([a-z-]+)'/g)].map((m) => m[1]);
if (ids.length !== 7 || new Set(ids).size !== 7) throw new Error(`Expected seven unique plane ids; found ${ids.length}`);
console.log('Plane metadata check: PASS');
NODE
if grep -R --line-number --fixed-strings 'it.todo' tests/security >/dev/null; then
  echo 'Security acceptance gates remain todo/pending. Release must remain blocked until implemented and passing.' >&2
  exit 2
fi
