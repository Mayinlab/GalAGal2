#!/usr/bin/env bash
# Prove the engine API path without opening the polish editor.
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
WEBGAL="${ROOT}/vendor/webgal"

cd "${WEBGAL}"
if [[ ! -d node_modules ]]; then
  yarn install --frozen-lockfile
fi
INIT_REGISTER="packages/webgal/src/Core/util/pixiPerformManager/initRegister.ts"
if [[ ! -f "${INIT_REGISTER}" ]]; then
  printf '%s\n' "import.meta.glob('../../gameScripts/pixi/performs/*.{ts,js,tsx,jsx}', { eager: true });" > "${INIT_REGISTER}"
fi
if [[ ! -f packages/webgal/dist/index.html ]]; then
  yarn parser:build
  yarn webgal:build
fi
yarn engine-api:prove
