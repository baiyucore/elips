import { Module } from '@nestjs/common';
import { AgentModule } from './agent/agent.module';
import { AiController } from './ai.controller';
import { EmbeddingModule } from './embedding/embedding.module';
import { EvalRunnerService } from './eval/eval-runner.service';
import { GuardrailService } from './guardrail/guardrail.service';
import { LlmModule } from './llm/llm.module';
import { McpModule } from './mcp/mcp.module';
import { MemoryModule } from './memory/memory.module';
import { RagModule } from './rag/rag.module';
import { RuntimeModule } from './runtime/runtime.module';
import { SkillModule } from './skill/skill.module';
import { StoreModule } from './store/store.module';
import { ToolModule } from './tool/tool.module';

@Module({
  imports: [
    LlmModule,
    EmbeddingModule,
    StoreModule,
    SkillModule,
    ToolModule,
    McpModule,
    AgentModule,
    RuntimeModule,
    RagModule,
    MemoryModule,
  ],
  controllers: [AiController],
  providers: [GuardrailService, EvalRunnerService],
})
export class AiModule {}
