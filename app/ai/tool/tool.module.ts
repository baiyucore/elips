import { Module, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { resolveRagOptions } from '../rag/internal/load-rag-config';
import { RagModule } from '../rag/rag.module';
import { RetrieverService } from '../rag/retriever.service';
import { ToolRegistryService } from './tool-registry.service';
import { ToolDefinition } from './tool.interface';

@Module({
  imports: [RagModule],
  providers: [ToolRegistryService],
  exports: [ToolRegistryService],
})
export class ToolModule implements OnModuleInit {
  constructor(
    private readonly toolRegistry: ToolRegistryService,
    private readonly retriever: RetrieverService,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit(): void {
    const tool = this.createRetrieveTool();
    this.toolRegistry.register(tool);
    console.log(`已注册内置 tool: ${tool.name}`);
  }

  private createRetrieveTool(): ToolDefinition {
    const { tool } = resolveRagOptions(this.configService);
    return {
      name: tool.name,
      description: tool.description,
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string' },
        },
        required: ['query'],
      },
      source: 'builtin',
      execute: (input: unknown) => this.retriever.retrieve(readQuery(input)),
    };
  }
}

function readQuery(input: unknown): string {
  if (!isPlainObject(input) || typeof input.query !== 'string' || input.query.trim().length === 0) {
    throw new Error('query 不能为空');
  }
  return input.query.trim();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
