import { LlmMessage } from '../llm/llm.interface';
import { ToolSource } from '../tool/tool.interface';

export const MAX_ITERATIONS = 5;

export type StepType = 'plan' | 'skill' | 'tool' | 'observe' | 'final' | 'guardrail';

export interface Step {
  type: StepType;
  iteration: number;
  name?: string;
  input?: unknown;
  output?: unknown;
  content?: string;
  toolCallId?: string;
  source?: ToolSource;
}

export type PlanAction =
  | { type: 'call'; name: string; input: unknown }
  | { type: 'final'; content: string };

export interface PlanResult {
  action: PlanAction;
  response: LlmMessage;
  toolCallId?: string;
}

export interface RunResult {
  runId: string;
  output: string;
  steps: Step[];
  threadId: string;
}

export interface RunHooks {
  onDelta?: (content: string) => void;
  onStep?: (step: Step) => void;
}
