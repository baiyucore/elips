import type { AiIdentity } from '../auth/auth.interface';
import type { RetrievalSource } from '../rag/rag.interface';

export interface AgentRuntimeServiceContract { run(request: RunRequest, context: AiContext): Promise<RunResult>; stream(request: RunRequest, context: AiContext): AsyncIterable<RunEvent> }
export interface Orchestrator extends AgentRuntimeServiceContract {}

export interface AiContext { identity: AiIdentity; threadId?: string; metadata?: Record<string, unknown>; signal?: AbortSignal }
export interface RunRequest { agent: string; input: unknown; threadId?: string }
export interface RunStep {
  type: string; round?: number; source?: string; skill?: string; tool?: string;
  retrieval?: RetrievalSource[]; rule?: string; ruleResult?: string; planner?: string; node?: string;
  agentId?: string; parentRunId?: string; childRunId?: string; input?: unknown; output?: unknown;
}
export interface RunResult { runId: string; output: string; steps: RunStep[] }
export type RunEvent =
  | { type: 'start'; data: { runId: string } }
  | { type: 'delta'; data: { text: string } }
  | { type: 'step'; data: RunStep }
  | { type: 'done'; data: RunResult }
  | { type: 'error'; data: { message: string; code?: string } };
