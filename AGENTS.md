# GalAGal2 协作说明

任何代理或贡献者在对本仓库做 Git 操作之前，必须先阅读本文和 [BRANCHING.md](BRANCHING.md)。

本仓库是 `Mayinlab/GalAGal2`。不要把这里的规则用到其他 GalAGal 仓库。

## 每次 Git 操作前

1. 阅读 [BRANCHING.md](BRANCHING.md)。
2. 确认当前分支种类、允许的合并方向，以及本次操作对应的规则。
3. 运行下面的命令，打印本次操作的适用规则，再执行 Git。

```bash
scripts/show-branching-rule.sh commit
scripts/show-branching-rule.sh branch
scripts/show-branching-rule.sh merge
scripts/show-branching-rule.sh tag
```

也可以让包装脚本先打印规则，再执行 Git：

```bash
scripts/git-op.sh switch -c feature/example
scripts/git-op.sh commit -m "message"
scripts/git-op.sh merge --no-ff feature/example
scripts/git-op.sh tag -a v0.1.0 -m "v0.1.0"
```

## 启用本地 hook

克隆后在仓库根目录执行一次：

```bash
scripts/enable-git-hooks.sh
```

这只会写入本仓库的本地配置 `core.hooksPath=.githooks`，不改全局 Git 配置。

启用之后：

- `git commit` 之前，`.githooks/pre-commit` 打印提交适用规则。
- `git merge` 产生合并提交之前，`.githooks/pre-merge-commit` 打印合并适用规则。
- 创建分支或标签时，`.githooks/reference-transaction` 会再打印对应规则。Git 没有“创建分支前”和“打标签前”的专用 hook，所以这两类操作仍须先跑 `scripts/git-op.sh` 或 `scripts/show-branching-rule.sh`。

## 必须保持跟踪

`AGENTS.md`、`BRANCHING.md`、`.gitignore`、`scripts/` 和 `.githooks/` 必须留在版本库中。忽略规则仍以 `BRANCHING.md` 和 `.gitignore` 为准。
