# T0-2 后端工程初始化（留档）

本目录是任务 T0-2 产出的留档副本，内容与仓库根目录的 `worker/` 完全一致，后续开发以 `worker/` 为准。

## 内容

| 文件 | 说明 |
|---|---|
| `worker/wrangler.toml` | Workers 配置：`main = src/index.ts`，`compatibility_date = 2026-12-01`，绑定 `DB`（D1）、`CONFIG`（KV）、`BUCKET`（R2）；D1 与 KV 的 ID 为占位值 |
| `worker/src/index.ts` | 最小 `fetch` 处理，返回 404；用 `satisfies ExportedHandler<Env>` 关联生成的绑定类型 |
| `worker/tsconfig.json` | 后端严格模式类型检查配置 |
| `worker/worker-configuration.d.ts` | `wrangler types` 生成的环境绑定与 runtime 类型 |

## 验证记录

| 检查 | 命令 | 结果 |
|---|---|---|
| 绑定类型生成 | `npx wrangler types --cwd worker` | 无错，生成 `Env`（`DB` / `CONFIG` / `BUCKET`） |
| 类型检查 | `npx tsc -p worker/tsconfig.json` | 通过 |
| 本地启动 | `npx wrangler dev --cwd worker` | Ready on `http://127.0.0.1:8787`，三个绑定均为 local，`GET /` 返回 404 |
| 打包检查 | `npx wrangler deploy --dry-run --cwd worker` | 通过 |
| D1 本地绑定 | `npx wrangler d1 execute DB --local --cwd worker --command "SELECT 1 AS ok"` | 成功 |

## 环境约束

- wrangler 使用 4.170.0：本机 Node v22.14.0 可运行，最新 4.172.1 要求 Node ≥ 22.19.0。
- D1 `database_id` 与 KV `id` 为占位值，Cloudflare 账号就绪后创建资源并替换；R2 只需桶名。
- 前后端共用根 `package.json`，wrangler 作为 devDependency 由 T0-1 统一安装。

任务定义与对比见 [docs/tech-stack-plan.md](../docs/tech-stack-plan.md) 阶段 0。
