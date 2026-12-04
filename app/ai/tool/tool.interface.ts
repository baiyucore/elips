import type { AiContext } from '../runtime/runtime.interface';
export interface ToolProvider { name: string; description: string; inputSchema: InputSchema; execute(input: unknown, context: AiContext): Promise<unknown> }

export interface InputSchema { [key: string]: unknown }
