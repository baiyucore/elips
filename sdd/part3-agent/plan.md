# Part3 plan · Agent Runtime Harness

> 技术方案。回答：怎么拆层、改哪、对照怎么做。
> 需求见 spec.md，顺序见 tasks.md。

## 改哪 / 不改哪

| 改 | 不改 |
|----|------|
| 框架新建 `app/ai/`（按分层落目录） | `serverStart()` / `frontendBuild()` 签名、8080、Vite 双终端 |
| 框架挂 `/api/ai/*` Controller，走现有 Guard | 验签白名单、登录管道；不为演示关掉鉴权 |
| demo：Skill / Tool / Agent 声明、Store 实现、`config.default.js` → `ai.llm` | 框架不写「查项目」等业务 |
| demo 前端：dashboard custom 页（Chat / Trace / Eval） | 框架不新增 `moduleType`；不另起 `index.html` 或独立前端工程 |
| 扫描 `dist/skills`（及对等的 tool / agent 产物） | demo 不自写 `runAgent()`；编排只在框架 Orchestrator |

## 策略

- **框架乘数、demo 举例**：Runtime / 协议 / 横切在 elpis；业务 Skill、页面、配置、持久化实现在 elpis-demo
- **先骨架后通路**：先 `app/ai` 分层与扫描，再 LLM，再 Skill / Tool / Agent，再 Orchestrator 锁死合同
- **先 JSON 后流式**：`POST /api/ai/agent/run` 字段先锁死，流式 `done` 与之同构，再接 Chat 组件
- **无状态框架**：Trace / 记忆 / 向量索引一律走 Store 接口，实现与路径由 demo 注入
- **模型不逐家写**：一份 OpenAI 兼容 provider 覆盖大部分厂商；选型走 demo `config.default.js` → `ai.llm`；框架没有的模型由 demo 实现 `LlmProvider` 注册进来

## 三种复用方式

| 方式 | 用在哪 |
|------|--------|
| 扫描注册 | Skill / Tool / Agent 声明、MCP server 配置；demo 编译到 `dist/skills/*.js` 等，启动时扫进注册表 |
| 接口 + 换实现 | `LlmProvider`、Embedding、Store；demo 可换厂商或自写 Provider |
| 纯框架逻辑 | Orchestrator、流式协议、Guardrail 管道、Eval runner 形态、Trace 记录形状 |

## 分层（`app/ai/`）

llm / embedding / store / skill / tool / mcp / agent / runtime / rag / memory / guardrail / trace / eval

职责不能丢（实现可微调文件名）：

- **llm**：OpenAI 兼容默认实现 + `LlmProvider` 接口；`/api/ai/chat` 与 `chat/stream`
- **embedding / rag**：切分粒度读 `ai.rag.chunk`；检索命中进 `steps`
- **store**：Trace、记忆、向量索引的持久化接口；框架不写死路径
- **skill / tool / mcp**：可调用单元；MCP 外部进程 tool 在 `steps` 里与内置 Skill 同形态
- **agent**：纯声明（无执行逻辑）；列表接口只返回注册表
- **runtime**：Orchestrator；唯一 `runAgent` 入口；产出 `{ runId, output, steps }`
- **memory**：Thread / Checkpoint，keyed by `threadId`，经 Store
- **guardrail**：输入拦截，结果进 Trace
- **trace**：按 `runId` 回放
- **eval**：CLI `npm run eval` 写报告；框架不提供 `/api/ai/eval`

## 关键机制

- **HTTP 合同**：`POST /api/ai/agent/run` 返回 `{ runId, output, steps }`；流式 `/api/ai/agent/run/stream` 的 `done` 事件同构。禁止改这三个字段名。
- **鉴权**：`/api/ai/*` 与现有 `/api` 一样走登录 + `ApiSignGuard`，不进 `apiSignVerify.whiteList`。
- **扫描**：对齐 Part2 的 `dist/modules`：业务 Skill 等先 `build:modules` 再扫产物，不扫源码、不把业务写进 `ElpisModule`。
- **页面**：Chat / Trace / Eval 在 elpis-demo，用已有 `moduleType: custom` + `customConfig.path`；组件消费 `steps`（含 skill 调用、轮次、MCP tool、检索片段、委派链路）。框架 `app/pages` 不新增 Agent 入口。
- **LangChain / LangGraph / Multi-Agent**：作为 runtime 可插策略，只丰富 `steps`（如 `planner=langchain`、`node=plan|execute|observe`、委派链路）；Chat / Trace 页不改字段假设。
- **Eval**：报告文件由 CLI 写出，demo eval 页读同一份；框架无 eval HTTP API。
