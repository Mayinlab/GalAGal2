#!/usr/bin/env bash
# Prove the engine API path without opening the polish editor.
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
WEBGAL="${ROOT}/vendor/webgal"

cd "${WEBGAL}"
if [[ ! -d node_modules ]]; then
  yarn install --frozen-lockfile
fi
if [[ ! -f packages/parser/build/es/index.js ]]; then
  yarn parser:build
fi
if [[ ! -f packages/webgal/dist/index.html ]]; then
  yarn webgal:build
fi
yarn engine-api:prove
