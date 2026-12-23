# Vendored source provenance

Imported as source snapshots. Nested `.git` directories were omitted.

GalAGal later added `vendor/webgal/packages/engine-api`, a Node API for AI, skills, MCP, and plugins. That package is MPL-2.0, matching WebGAL. Existing WebGAL playback sources and license files stay in place.

## DeepSeek Harness

DSH is pinned as an npm dependency of `apps/studio`, not vendored as a source tree.

- Upstream: https://github.com/deepseek-ai/deepseek-harness
- Tag: `dsh-v0.3.0-rc.5`
- Commit: `42235f1263a2e7bd2e07617d27f498dcbb77a261`
- npm: `@deepseek-ai/dsh@0.3.0-rc.5`
- License: MIT

## WebGAL

- Upstream: https://github.com/OpenWebGAL/WebGAL
- Tag: `4.7.0` (lightweight tag)
- Commit: `29459a7dee46dce82aa32cf35094f26d000b0658`
- Commit subject: `Merge pull request #1075 from OpenWebGAL/dev`
- Commit time: 2026-12-12 13:48:16 +0800 (Asia/Shanghai)
- Destination: `vendor/webgal`
- License: MPL-2.0 (`vendor/webgal/LICENSE`)

## WebGAL_Terre

- Upstream: https://github.com/OpenWebGAL/WebGAL_Terre
- Tag: `4.7.0` (lightweight tag)
- Commit: `51b9bfcb80c0122cfbd86066b385d2dc09661ca1`
- Commit subject: `Merge pull request #682 from OpenWebGAL/dev`
- Commit time: 2026-12-12 14:07:29 +0800 (Asia/Shanghai)
- Destination: `vendor/webgal-terre`
- License: MPL-2.0 (`vendor/webgal-terre/LICENSE`)
