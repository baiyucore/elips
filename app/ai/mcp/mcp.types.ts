export interface McpConfig {
  enabled?: boolean;
  servers: McpServerConfig[];
}

export interface McpServerConfig {
  name: string;
  timeoutMs?: number;
  // stdio 本地拉起（与 url 二选一）
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
  // 远程已有服务（与 command 二选一）
  url?: string;
  headers?: Record<string, string>;
}

export interface McpToolDescriptor {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}
