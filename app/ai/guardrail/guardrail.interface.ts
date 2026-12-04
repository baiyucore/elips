import type { AiContext } from '../runtime/runtime.interface';
export interface GuardrailResult { allowed: boolean; rule: string; reason?: string }
export interface GuardrailProvider { check(phase: 'input' | 'output', value: unknown, context: AiContext): Promise<GuardrailResult> }
