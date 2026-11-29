import { ConfigService } from '../../../config/config.service';
import { McpConfig, McpServerConfig } from '../mcp.types';

export function loadMcpConfig(configService: ConfigService): { enabled: boolean; servers: McpServerConfig[] } {
  const mcp = readMcp(configService.get('ai'));
  return {
    enabled: mcp.enabled === true,
    servers: normalizeServers(mcp.servers),
  };
}

function readMcp(ai: unknown): Partial<McpConfig> {
  if (!isPlainObject(ai) || !isPlainObject(ai.mcp)) {
    return {};
  }
  return ai.mcp;
}

function normalizeServers(value: unknown): McpServerConfig[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const servers: McpServerConfig[] = [];
  for (const item of value) {
    const server = normalizeServer(item);
    if (server) {
      servers.push(server);
    }
  }
  return servers;
}

function normalizeServer(value: unknown): McpServerConfig | undefined {
  if (!isPlainObject(value)) {
    return undefined;
  }
  const name = readString(value.name);
  if (!name) {
    return undefined;
  }
  const command = readString(value.command);
  const url = readString(value.url);
  if (!command && !url) {
    return undefined;
  }
  if (command && url) {
    throw new Error(`MCP server ${name} 同时声明了 command 和 url`);
  }

  const server: McpServerConfig = { name };
  const timeoutMs = value.timeoutMs;
  if (typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0) {
    server.timeoutMs = timeoutMs;
  }
  if (command) {
    server.command = command;
    const args = readStringList(value.args);
    if (args) {
      server.args = args;
    }
    const env = readStringRecord(value.env);
    if (env) {
      server.env = env;
    }
    const cwd = readString(value.cwd);
    if (cwd) {
      server.cwd = cwd;
    }
    return server;
  }
  if (!url) {
    return undefined;
  }

  server.url = url;
  const headers = readStringRecord(value.headers);
  if (headers) {
    server.headers = headers;
  }
  return server;
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const text = value.trim();
  return text.length > 0 ? text : undefined;
}

function readStringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const items = value.filter((item): item is string => typeof item === 'string');
  return items.length > 0 ? items : undefined;
}

function readStringRecord(value: unknown): Record<string, string> | undefined {
  if (!isPlainObject(value)) {
    return undefined;
  }
  const record: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string') {
      record[key] = item;
    }
  }
  return Object.keys(record).length > 0 ? record : undefined;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
