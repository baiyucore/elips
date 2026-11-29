import { Injectable } from '@nestjs/common';
import { ToolRegistryService } from '../tool/tool-registry.service';
import { McpLoadedServer } from './mcp.loader';

@Injectable()
export class McpRegistryService {
  registerAll(toolRegistry: ToolRegistryService, loaded: McpLoadedServer[]): void {
    for (const server of loaded) {
      const names: string[] = [];
      for (const tool of server.tools) {
        if (tool.source !== 'mcp') {
          throw new Error(`拒绝注册非 MCP tool: ${tool.name}`);
        }
        toolRegistry.register(tool);
        names.push(tool.name);
      }
      console.log(`已注册 MCP server ${server.name}: ${JSON.stringify(names)}`);
    }
  }
}
