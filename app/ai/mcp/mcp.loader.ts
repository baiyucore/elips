import { Injectable } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { ToolDefinition } from '../tool/tool.interface';
import { loadMcpConfig } from './internal/load-mcp-config';
import { McpClient } from './mcp.client';
import { McpToolDescriptor } from './mcp.types';

export interface McpLoadedServer {
  name: string;
  tools: ToolDefinition[];
}

@Injectable()
export class McpLoader {
  private readonly clients: McpClient[] = [];

  constructor(private readonly configService: ConfigService) {}

  async load(): Promise<McpLoadedServer[]> {
    const { enabled, servers } = loadMcpConfig(this.configService);
    if (!enabled || servers.length === 0) {
      return [];
    }

    const loaded: McpLoadedServer[] = [];
    try {
      for (const server of servers) {
        const client = new McpClient(server);
        this.clients.push(client);
        try {
          await client.connect();
          const descriptors = await client.listTools();
          loaded.push({
            name: server.name,
            tools: descriptors.map((descriptor) => toTool(client, descriptor)),
          });
        } catch (error) {
          throw new Error(`MCP server ${server.name} 连接失败: ${errorText(error)}`);
        }
      }
      return loaded;
    } catch (error) {
      await this.close().catch((closeError) => {
        console.error(`MCP 关闭失败: ${errorText(closeError)}`);
      });
      throw error;
    }
  }

  async close(): Promise<void> {
    const clients = this.clients.splice(0, this.clients.length);
    await Promise.all(clients.map((client) => client.close()));
  }
}

function toTool(client: McpClient, descriptor: McpToolDescriptor): ToolDefinition {
  const name = descriptor.name;
  return {
    name,
    description: descriptor.description ?? '',
    inputSchema: descriptor.inputSchema ?? { type: 'object', properties: {} },
    source: 'mcp',
    execute(input: unknown): Promise<unknown> {
      return client.callTool(name, input);
    },
  };
}

function errorText(error: unknown): string {
  return error instanceof Error && error.message ? error.message : '未知错误';
}
