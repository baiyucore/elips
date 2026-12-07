import { Module } from '@nestjs/common';
import { RegistryService } from './registry/registry.service';
import { DiscoveryService } from './discovery/discovery.service';
import { LlmModule } from './llm/llm.module';
import { AiController } from './ai.controller';
import { AiAuthGuard } from './auth/ai-auth.guard';
import { EmbeddingService } from './embedding/embedding.service';
import { StoreService } from './store/store.service';
import { SkillModule } from './skill/skill.module';
import { ToolService } from './tool/tool.service';
import { AgentService } from './agent/agent.service';
import { AgentModule } from './agent/agent.module';
import { ToolRegistryService } from './tool/tool-registry.service';
import { GuardrailService } from './guardrail/guardrail.service';
import { TraceService } from './trace/trace.service';
import { EvalService } from './eval/eval.service';
import { AuthService } from './auth/auth.service';
import { StoreModule } from './store/store.module';
import { PlannerService } from './runtime/planner.service';
import { ExecutorService } from './runtime/executor.service';
import { OrchestratorService } from './runtime/orchestrator.service';

@Module({
  imports: [LlmModule, SkillModule, AgentModule, StoreModule],
  controllers: [AiController],
  providers: [
    AiAuthGuard,
    RegistryService,
    DiscoveryService,
    EmbeddingService,
    StoreService,
    ToolService,
    ToolRegistryService,
    AgentService,
    GuardrailService,
    TraceService,
    PlannerService,
    ExecutorService,
    OrchestratorService,
    EvalService,
    AuthService,
  ],
  exports: [
    LlmModule,
    SkillModule,
    AgentModule,
    RegistryService,
    DiscoveryService,
    EmbeddingService,
    StoreService,
    ToolService,
    ToolRegistryService,
    AgentService,
    GuardrailService,
    TraceService,
    PlannerService,
    ExecutorService,
    OrchestratorService,
    EvalService,
    AuthService,
  ],
})
export class AiModule {}
