# Part3 spec · Agent Runtime Harness

> 需求分析。先走完 spec → plan → tasks，再贴实现 Prompt（开头钉三件套）。本文件在 **elpis** 仓库。

## 目标

在已有 Vite + Nest 之上，给 elpis 加一层可上线的 Agent Runtime Harness。框架提供运行时、协议与横切能力；业务 Skill、页面、配置、Store 实现放在 elpis-demo。

## 稳定面（合同）

- `serverStart()` / `frontendBuild()` 不变
- `POST /api/ai/agent/run` → `{ runId, output, steps }`，字段名锁死
- 流式端点的 `done` 事件与 JSON 端点同构
- `/api/ai/*` 走登录 + 验签，不进白名单
- 前端全部在 elpis-demo，页面走已有的 custom 扩展位，框架不新增 `moduleType`

## 禁止

- demo 里自写 `runAgent()`
- 把「查项目」这类业务写进框架
- 为 Chat 另起 `index.html` 或独立前端工程
- 改 `runId` / `output` / `steps` 字段名
- 为演示关掉鉴权

## 验收（Part 结束）

- 登录后可在 dashboard Agent 实验室对话；流式、MCP、RAG、记忆、Guardrail、Trace、Eval、多 Agent 走通
- 同一 `runId` 的 JSON 与流式 `done` 字段一致；Chat / Trace 页只消费这套字段
- 框架无状态：Trace / 记忆 / 向量索引走 Store 接口，路径与实现由 demo 注入
- 框架无 `/api/ai/eval`；`npm run eval` 与 eval 页读同一份报告
- `serverStart` / `frontendBuild`、现有鉴权与 dashboard 行为未被本 Part 改坏
