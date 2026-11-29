import { ModuleRef } from '@nestjs/core';

export type ToolSource = 'builtin' | 'mcp';

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute(input: unknown): Promise<unknown>;
  source?: ToolSource;
}

export type BuiltinToolFactory = (deps: { moduleRef: ModuleRef }) => ToolDefinition;
