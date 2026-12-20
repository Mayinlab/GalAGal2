#!/usr/bin/env bash
# Print the applicable BRANCHING.md rule, then run the Git command.
# Usage: scripts/git-op.sh <git args...>
# Example: scripts/git-op.sh switch -c feature/example

set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
if [[ $# -lt 1 ]]; then
  echo "用法: scripts/git-op.sh <git 参数...>" >&2
  echo "例如: scripts/git-op.sh commit -m 'message'" >&2
  exit 1
fi

"${ROOT}/scripts/show-branching-rule.sh" auto "$@"
exec git "$@"
