import { Injectable, OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { builtinTools } from './builtin';
import { ToolDefinition } from './tool.interface';

@Injectable()
export class ToolRegistryService implements OnModuleInit {
  private readonly tools = new Map<string, ToolDefinition>();

  constructor(private readonly moduleRef: ModuleRef) {}

  onModuleInit(): void {
    for (const factory of builtinTools) {
      this.register(factory({ moduleRef: this.moduleRef }));
    }
    console.log(`已注册 tool: ${JSON.stringify(this.listNames())}`);
  }

  register(tool: ToolDefinition): void {
    this.tools.set(tool.name, {
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      execute: tool.execute,
      source: tool.source,
    });
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): ToolDefinition[] {
    return [...this.tools.values()].map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      execute: tool.execute,
      source: tool.source,
    }));
  }

  listNames(): string[] {
    return [...this.tools.keys()];
  }
}
