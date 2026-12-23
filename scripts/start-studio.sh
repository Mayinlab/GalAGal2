#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "${ROOT}/apps/studio"

if ! command -v node >/dev/null; then
  echo "需要 Node.js 24.22.3 或更新版本。" >&2
  exit 1
fi

if [[ ! -d node_modules/@deepseek-ai/dsh ]]; then
  npm install
fi

exec npm start
