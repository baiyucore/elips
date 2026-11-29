import { Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ToolModule } from '../tool/tool.module';
import { ToolRegistryService } from '../tool/tool-registry.service';
import { McpLoader } from './mcp.loader';
import { McpRegistryService } from './mcp-registry.service';

@Module({
  imports: [ToolModule],
  providers: [McpLoader, McpRegistryService],
  exports: [McpLoader, McpRegistryService],
})
export class McpModule implements OnModuleInit, OnModuleDestroy {
  constructor(
    private readonly loader: McpLoader,
    private readonly registry: McpRegistryService,
    private readonly toolRegistry: ToolRegistryService,
  ) {}

  async onModuleInit(): Promise<void> {
    const loaded = await this.loader.load();
    this.registry.registerAll(this.toolRegistry, loaded);
  }

  async onModuleDestroy(): Promise<void> {
    await this.loader.close();
  }
}
