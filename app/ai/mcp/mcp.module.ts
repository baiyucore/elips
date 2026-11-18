import { Module } from '@nestjs/common';
import { McpClient } from './mcp.client';
import { McpLoader } from './mcp.loader';
import { McpRegistryService } from './mcp-registry.service';

@Module({
  providers: [McpClient, McpLoader, McpRegistryService],
  exports: [McpClient, McpLoader, McpRegistryService],
})
export class McpModule {}
