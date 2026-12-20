#!/usr/bin/env bash
# Point this clone at the checked-in hooks. Local config only; no global Git config.

set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "${ROOT}"

git config --local core.hooksPath .githooks
chmod +x \
  .githooks/pre-commit \
  .githooks/pre-merge-commit \
  .githooks/reference-transaction \
  scripts/show-branching-rule.sh \
  scripts/git-op.sh \
  scripts/enable-git-hooks.sh

echo "已为本仓库启用 .githooks。"
echo "当前 core.hooksPath=$(git config --local --get core.hooksPath)"
echo "之后 commit、merge 会自动打印 BRANCHING.md 中的适用规则。"
echo "创建分支和打标签请使用 scripts/git-op.sh，以便在操作前打印规则。"
