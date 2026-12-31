# 全栈 TypeScript 仓库 Bug 审计会话纪要

## 1. 会话概要

- 日期：2026-12-29
- 仓库：`2703393201/finalwork`
- 审计基线提交：`9528685`
- 目标模块：Vue 3 前端、Cloudflare Worker 后端、D1/KV/R2 存储与相关文档
- 审计目标：只读排查类型契约、安全鉴权、并发一致性和可靠性问题，汇总可复现缺陷并提交面向维护者的报告。
- 最后阶段：将审计报告、工作区协作约束和前后端 Agent 修复任务整理到 `main` 分支。

## 2. 仓库结构与静态基线

### 2.1 技术栈

- 仓库采用 npm workspaces，包含 `frontend` 与 `worker` 两个工作区。
- 前端使用 Vue 3、TypeScript、Vite、Tailwind CSS、vue-router 和 Zod，并按 Model、ViewModel、View 分层。
- 后端使用 Cloudflare Workers、D1、KV 和 R2，通过手写 Router 注册 REST API；当前未启用 Durable Objects。
- 前端当前通过 `frontend/src/models/api.ts` 读写 `localStorage`，没有实际调用 Worker HTTP API。
- 前后端没有共享类型包，课程和书目 DTO 存在命名差异。

### 2.2 关键入口

- Worker 入口和全局处理：`worker/src/index.ts`、`worker/src/lib/{auth,http,router,config}.ts`
- Worker 业务处理器：`worker/src/handlers/`
- 后端校验和记录映射：`worker/src/lib/{validators,records}.ts`
- 初始化逻辑：`worker/src/seed.ts`
- 数据库迁移：`worker/migrations/0001_init.sql`
- 前端入口和路由：`frontend/src/{main.ts,App.vue,router/index.ts}`
- 前端模型与状态：`frontend/src/models/`、`frontend/src/viewmodels/`
- 前端页面与组件：`frontend/src/views/`、`frontend/src/components/`

### 2.3 静态检查情况

- 仓库未包含 `node_modules`，当前环境缺少可用的 `npm`、`tsc` 和 `vue-tsc`，因此未能运行 `noEmit` 类型检查。
- 数字隐式转换、价格归一化溢出、极大分页偏移量及非法百分号路径解码均通过无文件写入的内存级命令复现。
- 其余结论来自源码调用链追踪和上游兜底检查。

## 3. 审计覆盖范围

### 3.1 类型与接口契约

- 检查 `as`、泛型断言、`JSON.parse` 及运行时校验器。
- 对比 Worker 返回结构与前端本地模型、字段命名、可选性和分页结构。
- 检查请求体、查询参数、路径参数和上传请求的边界处理。

### 3.2 安全与鉴权

- 检查注册、登录、登出、会话 Cookie、密码哈希和会话解析。
- 检查课程、书目、收藏、偏好、上传和备份操作的资源归属。
- 检查 SQL 参数化、路径穿越、SSRF、Mass Assignment 和前端危险渲染入口。
- 结论：未确认可绕过归属校验、SQL 参数化或封面键归属校验的高置信度缺陷；未发现 `v-html`、`innerHTML` 或不安全 `href` 等渲染入口。
- CORS 回显任意 `Origin` 并允许凭证，但会话 Cookie 设置 `SameSite=Lax`，当前同域部署下未确认完整跨站利用链路，因此未列为已核实缺陷。

### 3.3 并发与状态一致性

- 检查示例数据初始化、偏好部分更新、收藏幂等、备份批处理及前端异步状态。
- 确认新账号并发首次读取可能重复写入示例数据。
- 确认偏好并行部分更新存在读取后整行覆盖的丢失更新问题。

### 3.4 可靠性与生命周期

- 检查异常转换、空值、极端数值、分页、本地存储、R2 对象回收和批处理失败恢复。
- 确认备份导入缺少跨批原子性，损坏本地数据可阻止 SPA 启动。
- 确认极大分页参数、畸形 multipart 和非法 URL 编码会返回通用 500。

## 4. 已核实问题总览

最终保留 11 项问题：P0 0 项、P1 2 项、P2 9 项。完整细节见
[`docs/bug-audit-report-20261229.md`](bug-audit-report-20261229.md)。

### 4.1 P1 问题

| 位置 | 问题 | 影响 | 修复方向 |
|---|---|---|---|
| `frontend/src/models/api.ts:44` | 前端完全未接入 Worker HTTP API | 账号隔离、跨设备共享、D1/R2 存储和权限控制均不参与页面业务 | 实现带凭证的统一 HTTP Repository，统一 DTO 和错误信封 |
| `worker/src/handlers/backup.ts:79` | 备份导入跨多个 `DB.batch()` 执行 | 后批失败时原数据已删除且只恢复部分数据 | 使用单次原子批次，或临时写入校验后原子切换 |

### 4.2 P2 问题

| 位置 | 问题 | 触发与影响 | 修复方向 |
|---|---|---|---|
| `worker/src/lib/http.ts:113`、`worker/src/lib/validators.ts:77` | 数字字段隐式转换且价格归一化可溢出 | 布尔值、数组可绕过校验；`1e308` 归一化为 `Infinity` | 严格限制 JSON number，设置价格上限并在归一化后复核 |
| `worker/src/handlers/preferences.ts:28` | 偏好并行更新互相覆盖 | 两个请求分别读取旧行并整行写回，后写覆盖先写 | 动态字段更新或乐观并发控制 |
| `worker/src/seed.ts:76` | 新账号并发首次读取重复写入示例数据 | 课程和书目并行初始化各自插入一套随机 ID 记录 | 原子抢占 `seeded` 状态后再插入种子 |
| `frontend/src/models/api.ts:48` | 损坏本地数据导致启动白屏 | 模块初始化时解析失败，Vue 尚未挂载 | 安全解析、隔离损坏数据并回退 |
| `worker/src/lib/http.ts:225` | 极大页码令 OFFSET 溢出 | `page=1e308` 产生 `Infinity`，D1 请求落入 500 | 限制页码和偏移量为安全整数 |
| `worker/src/handlers/uploads.ts:54` | 畸形 multipart 请求返回 500 | `request.formData()` 解析异常未转换为客户端错误 | 校验 boundary，将解析异常映射为 400/415 |
| `worker/src/lib/router.ts:52` | 非法百分号路径参数返回 500 | `decodeURIComponent()` 抛出 `URIError` | 路径解码异常转换为 400 |
| `worker/src/handlers/backup.ts:121`、`worker/src/handlers/uploads.ts:76` | R2 对象缺少生命周期回收 | 导出快照持续累积，未绑定书目的封面无法回收 | 设置快照 TTL/保留数量，并清理未引用封面 |
| `worker/src/handlers/classrooms.ts:153` | 教室占用详情收藏状态恒为 `false` | 查询缺少 `favorited` 列，类型断言掩盖漏列 | 连接当前用户收藏并拆分查询与响应类型 |

## 5. 去重与过滤结论

- 共归并 6 条重复候选，主要重复集中在：
  - 前端未接入 Worker API；
  - 数字字段宽松转换与价格溢出；
  - 损坏 `localStorage` 导致启动白屏。
- 将导出快照和未绑定封面两项 R2 存储增长问题合并为一条生命周期问题。
- 剔除 2 类不成立候选：
  - CORS 回显凭证在现有 `SameSite=Lax` 与同域部署下未确认可跨站利用；
  - 未登录共享演示账号的写操作属于文档明确约定，不作为缺陷。

## 6. Git 与 PR 交付记录

- 审计报告文件：`docs/bug-audit-report-20261229.md`
- 报告通过 PR #1 合并到 `main`：`d323f87`
- PR 地址：<https://github.com/2703393201/finalwork/pull/1>
- 工作区协作约束已写入 `AGENTS.md`：
  - 直接提交并推送到 `main` 分支；
  - 不创建或使用额外功能分支。
- 工作区约束提交：`8fd1aad`（`docs: record main-only Git workflow`）
- 当前 `main` 包含审计报告、PR 记录和上述协作约束。

## 7. 前后端 Agent 修复任务

### 7.1 建议 PR 标题

```text
fix: 前后端 Agent 完成 API 联调并修复全栈审计问题
```

### 7.2 建议 PR 正文

```markdown
## 背景

根据 `docs/bug-audit-report-20261229.md` 的审计结果，当前仍有 2 项 P1 和 9 项 P2 问题需要修复。

请前端 Agent 与后端 Agent 按以下边界并行处理，并在完成后逐项更新处理状态及验证结果。所有修改不得破坏其他模块既有功能。

## 前端 Agent 修复范围

- [ ] 将 `frontend/src/models/api.ts` 的纯 `localStorage` 实现替换为真实的 `/api` HTTP 客户端，请求统一携带 `credentials: 'include'`。
- [ ] 接入 Worker 的账号、课程、教室、二手书、收藏、偏好、封面上传及备份接口。
- [ ] 对接统一响应结构 `{ data, error }`、分页结构和错误码。
- [ ] 统一前端与 Worker 的课程、书目 DTO，优先抽取共享类型、Schema 和字段映射。
- [ ] 正常构建中不得默认使用本地模拟数据。
- [ ] 修复损坏或旧版本 `localStorage` 导致 SPA 启动白屏的问题。
- [ ] 验证页面登录、保存、导入导出、收藏、上传和重置流程均通过 Worker 完成。

## 后端 Agent 修复范围

- [ ] 将备份导入改为整体原子操作。
- [ ] JSON 数字字段只接受实际 `number`，拒绝布尔值、数组和对象。
- [ ] 为价格设置上限，并在舍入计算后复核有限性。
- [ ] 将偏好部分更新改为数据库字段级更新或乐观并发控制。
- [ ] 修复新账号并发初始化重复写入示例数据。
- [ ] 限制分页 `page` 和派生 `offset` 为安全整数。
- [ ] 将 multipart 和非法 URL 编码等解析错误转换为 400/415。
- [ ] 为导出快照和未绑定封面的 R2 对象增加清理或 TTL 策略。
- [ ] 修复教室占用详情的 `classroom.favorited` 状态。
- [ ] 补充并发初始化、偏好并发更新、备份批次失败和畸形输入测试。

## 联调与验收

- [ ] 正常前端构建不再依赖 `localStorage` 保存个人业务数据。
- [ ] D1、R2、账号隔离、跨设备数据一致性和权限控制通过联调验证。
- [ ] 审计报告中的 2 项 P1 与 9 项 P2 均已修复或有明确无法复现说明。
- [ ] `npm run typecheck`、规则测试、接口测试和前端构建通过。
- [ ] 相关 `docs/` 文档已同步更新。
```

## 8. 后续工作

1. 前端 Agent 完成 Worker API 接入、DTO 统一和本地存储容错。
2. 后端 Agent 完成原子性、输入校验、并发控制、错误边界和 R2 生命周期修复。
3. 前后端联调后执行类型检查、接口测试、规则测试和前端构建。
4. 对照审计报告逐项关闭问题，并同步更新接口文档与交互说明。
