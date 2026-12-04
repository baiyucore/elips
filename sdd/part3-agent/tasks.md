# Part3 tasks · Agent Runtime Harness

<<<<<<< Updated upstream
> 依据 [spec.md](./spec.md) 和 [plan.md](./plan.md)，沿用已确定的十四条路线。每条列出最终产出与约束，详细实现和验收随对应任务展开。

| 任务 | 完成标准 |
|------|----------|
| T1 目录骨架 | 十三层目录与公共接口骨架、npm 公共导出和类型声明；npm run build 通过，demo build:modules 产出 dist/skills/*.js；复用现有 Nest / Vite 结构，骨架不代表全部功能已实现 |
| T2 LLM 通路 | curl /api/ai/chat 有回复；curl -N chat/stream 逐字吐出；改 ai.llm.default 一行换厂商仍通；demo 自写 Provider 注册跑通 |
| T3 首个 Skill | Skill 编译产物扫描与注册、首个 project-query 业务技能；启动日志列出技能，查询返回数据库真实项目；查询逻辑与数据库资源留在 demo |
| T4 Tool + Agent 扫描 | 业务 Tool 接入、Agent 扫描与目录接口；/api/ai/tool/list 与 agent/list 返回注册表；Agent 保持纯声明，执行循环归框架 |
| T5 Orchestrator | POST /api/ai/agent/run 返回 runId+output+steps；steps 可见 skill 调用与轮次 |
| T6 流式协议 · Chat 组件 | agent-chat 逐字渲染；tool-call-card 渲染 step；打 /agent/run/stream 端到端通 |
| T7 Chat 页 · Trace 页 | demo 的 Agent 实验室与 Trace 回放页；dashboard 可对话，复制 runId 可回放；框架零改动，页面使用既有 custom 扩展位 |
| T8 MCP 客户端 | demo config 声明 server；Chat steps 出现外部进程 tool，形态同内置 Skill |
| T9 RAG 检索 | 框架 Embedding 能力及完整摄取、切分、索引、检索组合；fixture 灌库后回答带出处，steps 显示命中片段；修改 ai.rag.chunk 后重灌，切分粒度随配置变化，向量索引经 Store |
| T10 Thread · Checkpoint | 框架 Memory 上下文管理、Thread 与 Checkpoint 恢复；可回答上下文追问，重启后同 threadId 上下文仍在；持久化经业务方注入的 Store |
| T11 Guardrail · Eval | 危险输入被拦且 Trace 可见；npm run eval 跑出 pass/fail，eval 页看同一份报告；框架无 /api/ai/eval |
| T12 LangChain · LangGraph | steps 含 planner=langchain 或 node=plan\|execute\|observe；Chat/Trace 页不改 |
| T13 Multi-Agent | 复合任务 steps 可见委派链路；Chat 可见跨 agent 协同 |
| T14 Part3 复盘 | 完整 walkthrough、接入说明和 npm 可交付产物；覆盖流式/MCP/RAG/记忆/Guardrail/Trace/Eval/第三方编排/多 Agent；落实无状态边界和外部项目安装使用能力 |

## 共同约束

- 当前任务继承 spec 的稳定面和禁止项。所有 AI HTTP 端点复用既有登录与验签，运行接口保留 runId / output / steps，流式 done 与 JSON 成功结果同构。
- 框架提供通用服务与编排。业务定义、配置、页面和持久化资源在业务仓，Trace、记忆与向量索引经 Store。LangChain / LangGraph 和多 Agent 复用统一结果及步骤协议。
- T5 / T6 提供 T7 所需的 Trace 保存与读取能力，使增加页面时可以保持框架零改动。
- 现有代码已包含部分目标能力。推进任务时核对已有实现与预期产出，保留可复用部分，并处理 plan 中列出的相关差异。

任务表描述规划中的交付目标，本轮文档整理未逐条验证功能完成情况。仅依据文件存在不能记录任务完成。
=======
> 依据 [spec.md](./spec.md) 和 [plan.md](./plan.md)。一次只执行一条，开始 implement 前读取三件套并指定当前任务。未指定任务时不修改产品代码。

当前阶段：三件套按参考版完整路线对齐，尚未进入 implement。下表保留参考版十四条任务及其完成标准，只有“任务 / 完成标准”两列，不增加状态列；一节课只执行一条。

| 任务 | 完成标准 |
|------|----------|
| T1 目录骨架 | npm run build 通过；ls -R app/ai 分层完整；demo build:modules 产出 dist/skills/*.js |
| T2 LLM 通路 | curl /api/ai/chat 有回复；curl -N chat/stream 逐字吐出；改 ai.llm.default 一行换厂商仍通；demo 自写 Provider 注册跑通 |
| T3 首个 Skill | 启动日志打出 skill 列表；project-query 返回数据库真项目 |
| T4 Tool + Agent 扫描 | /api/ai/tool/list 与 agent/list 返回注册表；agent 是纯声明无执行逻辑 |
| T5 Orchestrator | POST /api/ai/agent/run 返回 runId+output+steps；steps 可见 skill 调用与轮次 |
| T6 流式协议 · Chat 组件 | agent-chat 逐字渲染；tool-call-card 渲染 step；打 /agent/run/stream 端到端通 |
| T7 Chat 页 · Trace 页 | dashboard Agent 实验室可对话；复制 runId 到 Trace 页回放；框架零改动 |
| T8 MCP 客户端 | demo config 声明 server；Chat steps 出现外部进程 tool，形态同内置 Skill |
| T9 RAG 检索 | fixture 灌库后 Chat 回答带出处；steps 可见检索命中片段；改 ai.rag.chunk 一行重灌，切分粒度跟着变 |
| T10 Thread · Checkpoint | 追问「刚才问什么」能答；重启服务同 threadId 上下文仍在 |
| T11 Guardrail · Eval | 危险输入被拦且 Trace 可见；npm run eval 跑出 pass/fail，eval 页看同一份报告；框架无 /api/ai/eval |
| T12 LangChain · LangGraph | steps 含 planner=langchain 或 node=plan\|execute\|observe；Chat/Trace 页不改 |
| T13 Multi-Agent | 复合任务 steps 可见委派链路；Chat 可见跨 agent 协同 |
| T14 Part3 复盘 | walkthrough 覆盖流式/MCP/RAG/记忆/Guardrail/Trace/Eval/多 Agent；无状态验收通过 |

T1 只完成骨架，T2—T14 在本 Part 中逐步完成全部功能；不把 MCP、完整 RAG、页面、Eval、第三方编排或多 Agent 推迟到其他 Part。具体业务由 demo 贡献，通用编排始终属于框架。

## 贯穿要求与验收对照

- **T1**：按 plan 建立十三层及公共类型出口，定义 RunResult、ChatResult、RunStep、RunEvent、Store 和调用身份上下文；不新增 AI 专用认证合同。Controller、DTO 与 JSON/SSE 传输处理归所属领域，登录与验签复用既有全局 Guard。步骤合同预留后续检索、planner/node、Agent 委派字段，避免页面随策略重写。npm 公开入口、无扩展启动与构建兼容从本任务开始保持。承接 A1、A4、A6、A7。
- **T2—T4**：T2 在首个 AI HTTP 端点交付时即验证 demo 全局 AuthTokenGuard 和框架 ApiSignGuard 的覆盖，并接通自定义 Provider；T3 扫描 dist/skills/*.js 并验证真实数据库；T4 补齐 Tool、Agent 目录及列表端点。扫描、注册错误和跨实例隔离按 plan 验证，不使用 dist/ai 的统一数组约定替代。承接 A2、A4、A9、A10。
- **T5—T7**：T5 建立 Orchestrator、RunResult 和基于 Store 的 Trace 写入/读取，T6 完成流式、共享 done、事件保存及 demo 组件，保证 T7 只在 demo 添加页面而框架零改动。验证轮次限制、错误、取消、SSE 分片与所有新增端点鉴权。承接 A3、A8、A9、A12、A13。
- **T8—T10**：MCP 使用真实外部进程；T9 实现框架 EmbeddingService 与完整 RAG 摄取/检索并验证 chunk 重灌；T10 实现框架 MemoryService、thread 和 checkpoint，验证身份/thread 隔离及重启恢复。存储与向量模型可替换，不能要求 demo 重写框架服务。承接 A11、A12、A14、A15。
- **T11—T13**：Guardrail 拦截要写入 Trace；Eval CLI 和 demo Eval 页共用报告，不建设框架 eval HTTP；LangChain/LangGraph 与多 Agent 通过框架适配，沿用统一 RunResult 和 Chat/Trace 页。承接 A16、A17、A18。
- **T14**：完成全部能力 walkthrough、构建/lint/回归、tarball 独立安装的 CommonJS 与 TypeScript 消费验证，以及跨框架实例恢复和更换 Store 的无状态验证。更新接入文档并核对 A1—A19；保留阶段真实联调证据，环境缺失或跳过不计为验收通过。不执行远端 npm publish。重点收口 A5、A6、A7、A12、A19。

## 当前进度

尚未执行 T1；本轮只对齐文档。后续在此处逐条记录完成项及验证证据，不增加任务状态列。

## 实施工单入口

执行某条任务时，施工单开头钉住：

```text
spec: sdd/part3-agent/spec.md
plan: sdd/part3-agent/plan.md
tasks: sdd/part3-agent/tasks.md
当前任务: Tn（仅这一条）
```

按当前任务完成标准实现和验证，完成后在任务表下记录完成项及验证证据，不增加状态列。发现合同或路线冲突时，先回到 spec / plan 处理。
>>>>>>> Stashed changes
