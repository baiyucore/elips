import type { AiContext } from '../runtime/runtime.interface';
import type { InputSchema } from '../tool/tool.interface';
export interface SkillDefinition { name: string; description: string; inputSchema: InputSchema; instructions?: string; execute(input: unknown, context: AiContext): Promise<unknown> }
