import { Module } from '@nestjs/common';
import { RagModule } from './rag/rag.module';
import { EmbeddingModule } from './embedding/embedding.module';
import { McpModule } from './mcp/mcp.module';
import { LlmModule } from './llm/llm.module';
import { AiController } from './ai.controller';
import { AiAuthGuard } from './auth/ai-auth.guard';
import { SkillModule } from './skill/skill.module';
import { ToolModule } from './tool/tool.module';
import { AgentModule } from './agent/agent.module';
import { TraceService } from './trace/trace.service';
import { TraceController } from './trace/trace.controller';
import { StoreModule } from './store/store.module';
import { PlannerService } from './runtime/planner.service';
import { ExecutorService } from './runtime/executor.service';
import { OrchestratorService } from './runtime/orchestrator.service';

@Module({
  imports: [RagModule, EmbeddingModule, LlmModule, SkillModule, AgentModule, StoreModule, ToolModule, McpModule],
  controllers: [AiController, TraceController],
  providers: [
    AiAuthGuard,
    TraceService,
    PlannerService,
    ExecutorService,
    OrchestratorService,
  ],
  exports: [
    RagModule,
    EmbeddingModule,
    LlmModule,
    SkillModule,
    AgentModule,
    ToolModule,
    TraceService,
    PlannerService,
    ExecutorService,
    OrchestratorService,
  ],
})
export class AiModule {}
