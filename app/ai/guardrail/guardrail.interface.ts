export interface GuardrailResult { allowed: boolean; rule: string; reason?: string }
export interface GuardrailProvider { check(phase: 'input' | 'output', value: unknown, context: unknown): Promise<GuardrailResult> }
