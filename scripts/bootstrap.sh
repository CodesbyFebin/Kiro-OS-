#!/usr/bin/env bash
set -euo pipefail
command -v node >/dev/null || { echo 'Node.js 22+ is required' >&2; exit 1; }
node -e "const major=Number(process.versions.node.split('.')[0]); if (major < 22) process.exit(1)" || { echo 'Node.js 22+ is required' >&2; exit 1; }
corepack enable
pnpm install
