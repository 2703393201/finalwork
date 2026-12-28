# 校园生活通

“校园生活通”是 AI 辅助编程课程的期末作业，整合课程表、自习室查询和二手书信息板三个模块。项目采用前后端分离架构：前端使用 Vue 3 + TypeScript（MVVM 分层），后端基于 Cloudflare Workers，存储使用 D1、KV 和 R2。

## 目录结构

```text
finalwork/
├─ AGENTS.md   项目入口指引与协作约束
├─ docs/       需求、技术栈、分工、实现计划与执行方案
└─ worker/     Cloudflare Workers 后端（源码、D1 迁移、种子数据与绑定配置）
```

前端工程（T0-1）尚未初始化，根目录目前不包含 `package.json` 和 `src/`。

## 当前进度

- 后端（`worker/`）已完成阶段 0～5 的必做接口与数据隔离专项验证，包含账号鉴权、课程、教室与占用分布、二手书、收藏、学期配置、个人偏好、封面上传与读取、备份导出/导入/清空接口。
- 验证记录见 [docs/tech-stack-plan.md](docs/tech-stack-plan.md) 第 10 节。
- 前端工程与页面待初始化。

## 后端本地运行

后端命令统一带 `--cwd worker`。本机 Node v22.14.0 需使用 `wrangler@4.170.0`（4.172.1 要求 Node ≥ 22.19.0）。

```bash
# 应用本地 D1 迁移
npx wrangler@4.170.0 d1 migrations apply finalwork --local --cwd worker

# 启动本地开发服务
npx wrangler@4.170.0 dev --cwd worker

# 后端类型检查
npx tsc -p worker/tsconfig.json

# 打包检查（不实际部署）
npx wrangler@4.170.0 deploy --dry-run --cwd worker
```

`worker/wrangler.toml` 中 D1 的 `database_id` 与 KV 的 `id` 当前为占位值，Cloudflare 账号就绪后创建对应资源并替换。调整绑定后重新执行 `npx wrangler@4.170.0 types --cwd worker` 并提交 `worker/worker-configuration.d.ts`。

## 文档入口

- [AGENTS.md](AGENTS.md)：项目规则、约束与文档目录。
- [docs/tech-stack.md](docs/tech-stack.md)：技术栈与架构约束。
- [docs/common.md](docs/common.md)：公共基础功能与数据划分边界。
- [docs/interactions.md](docs/interactions.md)：通用交互规则与边界场景。
- [docs/schedule.md](docs/schedule.md)、[docs/classroom.md](docs/classroom.md)、[docs/books.md](docs/books.md)：三个模块的功能说明。
- [docs/team.md](docs/team.md)：四人团队分工与协作约定。
- [docs/implementation-plan.md](docs/implementation-plan.md)：实现计划。
- [docs/tech-stack-plan.md](docs/tech-stack-plan.md)：技术栈职责细化与执行方案。
