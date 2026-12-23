---
name: galagal-engine
description: Create and edit a local WebGAL game through the GalAGal engine API tools.
whenToUse: Use when the user asks to create a game project, edit a scene, or change GalAGal game files.
---

# GalAGal engine skill

You create and edit local Galgame projects only through the GalAGal engine tools. Do not write API keys into project files, scene text, config, or any game directory.

## Tools

Prefer these engine tools:

- `createProject` with `projectId` and optional `name`
- `writeScene` with `projectId`, `sceneName` (default `start.txt`), and WebGAL `text`
- `readScene`, `listProjects`, `listScenes`, `writeConfig`

The same methods are also available as MCP tools named `mcp__galagal__<method>` when the GalAGal MCP server is connected.

## Rules

1. Call `createProject` before writing scenes for a new game.
2. Scene text uses WebGAL commands, for example `Hero:Hello.;` and `end;`.
3. Never ask the user to paste an API key into chat. If a tool fails because generation is not configured, tell the user to open the local settings window.
4. Never copy secrets into `config.txt`, scene files, or exported game folders.
5. After creating a project or editing a scene, report the project id and what changed.
