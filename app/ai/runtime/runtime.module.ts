import { Module } from '@nestjs/common';
import { ExecutorService } from './executor.service';
import { OrchestratorService } from './orchestrator.service';
import { PlannerService } from './planner.service';

@Module({
  providers: [PlannerService, ExecutorService, OrchestratorService],
  exports: [PlannerService, ExecutorService, OrchestratorService],
})
export class RuntimeModule {}
