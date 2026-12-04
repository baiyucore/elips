import type { AiContext } from '../runtime/runtime.interface';
import type { InputSchema } from '../tool/tool.interface';
export interface McpServerConfig { name: string; command: string; args?: string[]; env?: Record<string, string> }
export interface McpTool { name: string; description?: string; inputSchema: InputSchema; server: string }
export interface McpClient { listTools(context: AiContext): Promise<McpTool[]>; callTool(name: string, input: unknown, context: AiContext): Promise<unknown>; close(): Promise<void> }
