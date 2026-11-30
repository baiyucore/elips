import { Module } from '@nestjs/common';
import { AgentModule } from '../agent/agent.module';
import { GuardrailModule } from '../guardrail/guardrail.module';
import { LlmModule } from '../llm/llm.module';
import { MemoryModule } from '../memory/memory.module';
import { SkillModule } from '../skill/skill.module';
import { StoreModule } from '../store/store.module';
import { ToolModule } from '../tool/tool.module';
import { TraceService } from '../trace/trace.service';
import { ExecutorService } from './executor.service';
import { OrchestratorService } from './orchestrator.service';
import { PlannerService } from './planner.service';

@Module({
  imports: [LlmModule, StoreModule, MemoryModule, SkillModule, ToolModule, AgentModule, GuardrailModule],
  providers: [PlannerService, ExecutorService, OrchestratorService, TraceService],
  exports: [PlannerService, ExecutorService, OrchestratorService, TraceService],
})
export class RuntimeModule {}
