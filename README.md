# GalAGal2

GalAGal2 vendors WebGAL and WebGAL_Terre source so later work can add AI-facing engine interfaces, skills, MCP, and plugins on top of those trees.

## Engine API

`vendor/webgal/packages/engine-api` is the Node interface for AI, skills, MCP, and plugins. Callers can create a local project, write scenes, register assets, start preview, and export a game directory without opening the Terre polish editor. See that package README for methods, errors, CLI, and MCP.

The Terre polish console in `vendor/webgal-terre` uses that same engine API to create projects, edit scenes, replace backgrounds, portraits, voices and BGM, start preview, and export a web game. Set `GALAGAL_WORKSPACE` to share one project directory between the API and the console.

## Local studio

`apps/studio` is the local settings window and DSH dialog. It pins `@deepseek-ai/dsh@0.3.0-rc.5` (`dsh-v0.3.0-rc.5`, commit `42235f1263a2e7bd2e07617d27f498dcbb77a261`). Fill a chat API key in the local settings window, then ask the dialog to create a project and edit a scene. Keys stay in `$GALAGAL_HOME` and are not written into game projects. See `apps/studio/README.md`.

A clean checkout builds the playback runtime with:

```bash
cd vendor/webgal
yarn install
yarn parser:build
yarn webgal:build
```

`yarn webgal:build` writes the gitignored WebGAL 4.7.0 `initRegister.ts` glob file before compiling. Then, from the repository root:

```bash
scripts/prove-engine-api.sh
```

This repository is separate from the old GalAGal project.

## Vendored sources

| Directory | Upstream | Tag | Commit |
|---|---|---|---|
| `vendor/webgal` | https://github.com/OpenWebGAL/WebGAL | `4.7.0` | `29459a7dee46dce82aa32cf35094f26d000b0658` |
| `vendor/webgal-terre` | https://github.com/OpenWebGAL/WebGAL_Terre | `4.7.0` | `51b9bfcb80c0122cfbd86066b385d2dc09661ca1` |

Upstream `LICENSE` files and copyright headers are kept in those trees. Both projects are licensed under MPL-2.0. See `vendor/PROVENANCE.md`.

## 分支规则

任何 Git 操作之前，先阅读 [AGENTS.md](AGENTS.md) 和 [BRANCHING.md](BRANCHING.md)。

分支种类、合并方向、标签命名，以及必须忽略和必须跟踪的目录，见 [BRANCHING.md](BRANCHING.md)。

克隆后执行 `scripts/enable-git-hooks.sh`，让 commit 和 merge 自动打印适用规则。创建分支和打标签前，先运行 `scripts/git-op.sh` 或 `scripts/show-branching-rule.sh`。
