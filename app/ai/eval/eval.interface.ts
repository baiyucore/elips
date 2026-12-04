import type { AiContext, RunResult } from '../runtime/runtime.interface';
export interface EvalCase { id: string; input: unknown; expected?: unknown }
export interface EvalCaseResult { caseId: string; passed: boolean; runId?: string; reason?: string }
export interface EvalReport { id: string; results: EvalCaseResult[] }
export interface EvalProvider { evaluate(item: EvalCase, result: RunResult, context: AiContext): Promise<EvalCaseResult> }
export interface EvalRunner { run(cases: EvalCase[], context: AiContext): Promise<EvalReport> }
