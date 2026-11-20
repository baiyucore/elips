import { ModuleRef } from '@nestjs/core';

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute(input: unknown): Promise<unknown>;
  source?: string;
}

export type BuiltinToolFactory = (deps: { moduleRef: ModuleRef }) => ToolDefinition;
