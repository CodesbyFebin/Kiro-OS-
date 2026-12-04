#!/usr/bin/env bash
# This script validates and inventories the repository. It does not recreate
# the full source tree from empty files; authoritative contents are versioned.
set -euo pipefail
ROOT="${1:-.}"
cd "$ROOT"
python3 - <<'PY'
from pathlib import Path
root = Path('.')
for path in sorted(p for p in root.rglob('*') if p.is_file() and '.git' not in p.parts):
    if path.name == 'MANIFEST.md':
        continue
    if path.stat().st_size == 0:
        raise SystemExit(f'Empty file is not allowed: {path}')
print('Repository inventory check: no empty files found.')
PY
