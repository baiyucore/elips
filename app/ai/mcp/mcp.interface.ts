import type { InputSchema } from '../tool/tool.interface';
export interface McpServerConfig { name: string; command: string; args?: string[]; env?: Record<string, string> }
export interface McpTool { name: string; description?: string; inputSchema: InputSchema; server: string }
export interface McpClient { listTools(context: unknown): Promise<McpTool[]>; callTool(name: string, input: unknown, context: unknown): Promise<unknown>; close(): Promise<void> }
