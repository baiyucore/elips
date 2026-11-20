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
    this.tools.set(tool.name, tool);
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): ToolDefinition[] {
    return [...this.tools.values()];
  }

  listNames(): string[] {
    return [...this.tools.keys()];
  }
}
