#!/usr/bin/env bash
# Print the BRANCHING.md rule that applies to a Git operation.
# Usage: scripts/show-branching-rule.sh <commit|branch|merge|tag|auto> [git args...]

set -euo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [[ -z "${ROOT}" ]]; then
  ROOT="$(cd "$(dirname "$0")/.." && pwd)"
fi
RULES="${ROOT}/BRANCHING.md"

if [[ ! -f "${RULES}" ]]; then
  echo "缺少 BRANCHING.md，不能执行 Git 操作。" >&2
  exit 1
fi

op="${1:-auto}"
shift || true

current_branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"

classify_branch() {
  local name="$1"
  case "${name}" in
    main) echo "发布到生产环境的分支 main" ;;
    develop) echo "开发分支 develop" ;;
    test) echo "测试分支 test" ;;
    release/*) echo "发布分支 ${name}" ;;
    version/*) echo "版本分支 ${name}" ;;
    feature/*|fix/*|hotfix/*|chore/*|cursor/*) echo "工作分支 ${name}" ;;
    HEAD|unknown|"") echo "当前分支未知" ;;
    *) echo "未列入规则表的分支 ${name}" ;;
  esac
}

extract_sections() {
  local file="$1"
  shift
  awk -v wanted=" $* " '
    BEGIN { printing = 0; level = 0 }
    /^## / || /^### / {
      heading = $0
      sub(/^#+ /, "", heading)
      current = ($0 ~ /^### /) ? 3 : 2
      if (index(wanted, " " heading " ") > 0) {
        printing = 1
        level = current
      } else if (current == 2) {
        printing = 0
        level = 0
      } else if (printing && level == 3) {
        printing = 0
        level = 0
      }
    }
    printing { print }
  ' "${file}"
}

detect_op() {
  local cmd="${1:-}"
  shift || true
  case "${cmd}" in
    commit) echo commit ;;
    merge) echo merge ;;
    tag) echo tag ;;
    checkout)
      for arg in "$@"; do
        if [[ "${arg}" == "-b" || "${arg}" == "-B" ]]; then
          echo branch
          return
        fi
      done
      echo auto
      ;;
    switch)
      for arg in "$@"; do
        if [[ "${arg}" == "-c" || "${arg}" == "-C" || "${arg}" == "--create" ]]; then
          echo branch
          return
        fi
      done
      echo auto
      ;;
    branch)
      if [[ $# -eq 0 ]]; then
        echo auto
        return
      fi
      case "${1}" in
        -d|-D|-m|-M|-a|-r|-l|--list|--show-current|--contains|--merged|--no-merged|-v|-vv|--edit-description|--unset-upstream|--set-upstream-to|--set-upstream)
          echo auto
          ;;
        -*)
          echo auto
          ;;
        *)
          echo branch
          ;;
      esac
      ;;
    *)
      echo auto
      ;;
  esac
}

new_branch_name() {
  local cmd="${1:-}"
  shift || true
  case "${cmd}" in
    checkout|switch)
      local take_next=0
      for arg in "$@"; do
        if [[ "${take_next}" -eq 1 ]]; then
          echo "${arg}"
          return
        fi
        if [[ "${arg}" == "-b" || "${arg}" == "-B" || "${arg}" == "-c" || "${arg}" == "-C" || "${arg}" == "--create" ]]; then
          take_next=1
        fi
      done
      ;;
    branch)
      for arg in "$@"; do
        if [[ "${arg}" != -* ]]; then
          echo "${arg}"
          return
        fi
      done
      ;;
  esac
}

if [[ "${op}" == "auto" ]]; then
  op="$(detect_op "$@")"
fi

branch_label="$(classify_branch "${current_branch}")"
created_branch=""
if [[ "${op}" == "branch" ]]; then
  created_branch="$(new_branch_name "$@")"
fi

echo "======== GalAGal2 Git 规则 ========"
echo "操作前必须阅读 AGENTS.md 和 BRANCHING.md。"
echo "当前分支：${branch_label}"
echo "本次操作：${op}"
if [[ -n "${created_branch}" ]]; then
  echo "将创建的分支：$(classify_branch "${created_branch}")"
fi
echo

branch_section() {
  case "${current_branch}" in
    main) echo "2.1 发布到生产环境的分支" ;;
    develop) echo "2.2 开发分支" ;;
    test) echo "2.3 测试分支" ;;
    release/*) echo "2.4 发布分支" ;;
    version/*) echo "2.5 版本分支" ;;
    *) echo "2.6 工作分支" ;;
  esac
}

case "${op}" in
  commit)
    echo "适用规则：当前分支职责、工作分支禁令、必须忽略和必须跟踪的路径。"
    echo
    extract_sections "${RULES}" \
      "$(branch_section)" \
      "2.6 工作分支" \
      "5. 必须忽略的目录和文件" \
      "6. 必须保持跟踪的目录和文件"
    ;;
  branch)
    echo "适用规则：谁从谁拉出，以及工作分支从哪里创建。"
    echo
    extract_sections "${RULES}" \
      "2.6 工作分支" \
      "3. 分支关系" \
      "3.1 谁从谁拉出" \
      "7. 当前仓库状态"
    ;;
  merge)
    echo "适用规则：谁合入谁，以及合并禁令。"
    echo
    extract_sections "${RULES}" \
      "3. 分支关系" \
      "3.2 谁合入谁" \
      "3.3 禁止事项" \
      "2.1 发布到生产环境的分支" \
      "2.2 开发分支" \
      "2.3 测试分支"
    ;;
  tag)
    echo "适用规则：何时打标签、命名规则和标签禁令。"
    echo
    extract_sections "${RULES}" \
      "4. 标签" \
      "4.1 何时打标签" \
      "4.2 命名规则" \
      "4.3 标签禁令"
    ;;
  *)
    echo "适用规则：先读完整 BRANCHING.md，再执行 Git 操作。"
    echo
    cat "${RULES}"
    ;;
esac

echo
echo "完整规则见 BRANCHING.md。"
echo "======== 规则显示结束 ========"
