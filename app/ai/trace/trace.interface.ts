import type { AiContext, RunEvent, RunResult, RunStep } from '../runtime/runtime.interface';
export interface TraceRecord { runId: string; status: 'running' | 'completed' | 'failed' | 'cancelled' | 'blocked'; events: RunEvent[]; steps: RunStep[]; result?: RunResult }
export interface TraceServiceContract { get(runId: string, context: AiContext): Promise<TraceRecord | undefined>; save(record: TraceRecord, context: AiContext): Promise<void> }
