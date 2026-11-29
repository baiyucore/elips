import { ChildProcessWithoutNullStreams, spawn } from 'child_process';
import { McpServerConfig, McpToolDescriptor } from './mcp.types';

const PROTOCOL_VERSION = '2025-03-26';
const DEFAULT_TIMEOUT_MS = 30_000;

interface JsonRpcMessage {
  id?: number | string | null;
  method?: string;
  result?: unknown;
  error?: { message?: string };
}

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface Transport {
  send(message: Record<string, unknown>): Promise<void>;
  close(): Promise<void>;
}

interface HttpResponse {
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
  body: ReadableStream<Uint8Array> | null;
}

export class McpClient {
  private readonly timeoutMs: number;
  private nextId = 1;
  private readonly pending = new Map<number, PendingRequest>();
  private transport: Transport | undefined;
  private closing = false;

  constructor(private readonly server: McpServerConfig) {
    this.timeoutMs = server.timeoutMs && server.timeoutMs > 0 ? server.timeoutMs : DEFAULT_TIMEOUT_MS;
  }

  async connect(): Promise<void> {
    const command = readText(this.server.command);
    const url = readText(this.server.url);
    if (command && url) {
      throw new Error(`MCP server ${this.server.name} 同时声明了 command 和 url`);
    }
    if (command) {
      this.transport = new StdioTransport(
        this.server,
        (message) => this.handleMessage(message),
        (error) => this.handleDisconnect(error),
      );
    } else if (url) {
      this.transport = new HttpTransport(this.server, this.timeoutMs, (message) => this.handleMessage(message));
    } else {
      throw new Error(`MCP server ${this.server.name} 缺少 command 或 url`);
    }

    await this.request('initialize', {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'elpis', version: '1.0.0' },
    });
    await this.notify('notifications/initialized');
  }

  async listTools(): Promise<McpToolDescriptor[]> {
    const result = await this.request('tools/list', {});
    return readToolDescriptors(result, this.server.name);
  }

  async callTool(name: string, args: unknown): Promise<unknown> {
    return this.request('tools/call', {
      name,
      arguments: isPlainObject(args) ? args : {},
    });
  }

  async close(): Promise<void> {
    if (this.closing) {
      return;
    }
    this.closing = true;
    this.rejectPending(new Error(`MCP server ${this.server.name} 已断开`));
    try {
      await this.transport?.close();
    } catch (error) {
      console.error(`[mcp:${this.server.name}] 关闭失败: ${errorText(error)}`);
    }
  }

  private async notify(method: string): Promise<void> {
    const transport = this.requireTransport();
    await transport.send({ jsonrpc: '2.0', method });
  }

  private request(method: string, params?: unknown): Promise<unknown> {
    if (this.closing) {
      return Promise.reject(new Error(`MCP server ${this.server.name} 已断开`));
    }
    const transport = this.requireTransport();
    const id = this.nextId;
    this.nextId += 1;
    const payload: Record<string, unknown> = { jsonrpc: '2.0', id, method };
    if (params !== undefined) {
      payload.params = params;
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!this.pending.has(id)) {
          return;
        }
        this.pending.delete(id);
        reject(new Error(`MCP server ${this.server.name} 超时: ${method}`));
      }, this.timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      transport.send(payload).catch((error) => {
        const pending = this.pending.get(id);
        if (!pending) {
          return;
        }
        clearTimeout(pending.timer);
        this.pending.delete(id);
        pending.reject(asError(error, `MCP server ${this.server.name} 调用失败: ${method}`));
      });
    });
  }

  private requireTransport(): Transport {
    if (!this.transport) {
      throw new Error(`MCP server ${this.server.name} 尚未连接`);
    }
    return this.transport;
  }

  private handleMessage(message: JsonRpcMessage): void {
    if (typeof message.method === 'string') {
      return;
    }
    const id = numericId(message.id);
    if (id === undefined) {
      return;
    }
    const pending = this.pending.get(id);
    if (!pending) {
      return;
    }
    clearTimeout(pending.timer);
    this.pending.delete(id);
    if (message.error) {
      const text = readText(message.error.message) ?? `MCP server ${this.server.name} 调用失败`;
      pending.reject(new Error(text));
      return;
    }
    pending.resolve(message.result);
  }

  private handleDisconnect(error: Error): void {
    if (this.closing) {
      return;
    }
    this.rejectPending(error);
  }

  private rejectPending(error: Error): void {
    const pending = [...this.pending.values()];
    this.pending.clear();
    for (const item of pending) {
      clearTimeout(item.timer);
      item.reject(error);
    }
  }
}

class StdioTransport implements Transport {
  private child: ChildProcessWithoutNullStreams | undefined;
  private buffer = '';

  constructor(
    private readonly server: McpServerConfig,
    private readonly onMessage: (message: JsonRpcMessage) => void,
    private readonly onDisconnect: (error: Error) => void,
  ) {
    const command = readText(server.command);
    if (!command) {
      throw new Error(`MCP server ${server.name} 缺少 command`);
    }
    const child = spawn(command, server.args ?? [], {
      cwd: readText(server.cwd) ?? process.cwd(),
      env: childEnv(server),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.child = child;
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => this.onStdout(chunk));
    child.stdout.on('error', (error) => {
      this.onDisconnect(new Error(`MCP server ${server.name} 已断开: ${error.message}`));
    });
    child.stderr.on('data', (chunk: string) => {
      const text = chunk.trim();
      if (text) {
        console.error(`[mcp:${server.name}] ${text}`);
      }
    });
    child.stderr.on('error', () => undefined);
    child.stdin.on('error', (error) => {
      this.onDisconnect(new Error(`MCP server ${server.name} 已断开: ${error.message}`));
    });
    child.on('error', (error) => {
      this.onDisconnect(new Error(`MCP server ${server.name} 启动失败: ${error.message}`));
    });
    child.on('exit', (code, signal) => {
      this.child = undefined;
      this.onDisconnect(new Error(`MCP server ${server.name} 已退出 (code=${code ?? 'null'}, signal=${signal ?? 'null'})`));
    });
  }

  async send(message: Record<string, unknown>): Promise<void> {
    const child = this.child;
    if (!child || child.stdin.destroyed) {
      throw new Error(`MCP server ${this.server.name} 已断开`);
    }
    const line = `${JSON.stringify(message)}\n`;
    await new Promise<void>((resolve, reject) => {
      child.stdin.write(line, (error) => {
        if (error) {
          reject(new Error(`MCP server ${this.server.name} 已断开: ${error.message}`));
          return;
        }
        resolve();
      });
    });
  }

  async close(): Promise<void> {
    const child = this.child;
    this.child = undefined;
    if (!child || child.exitCode !== null || child.signalCode !== null) {
      return;
    }
    try {
      child.kill();
    } catch (error) {
      console.error(`[mcp:${this.server.name}] 结束子进程失败: ${errorText(error)}`);
    }
  }

  private onStdout(chunk: string): void {
    this.buffer += chunk;
    while (true) {
      const newline = this.buffer.indexOf('\n');
      if (newline < 0) {
        break;
      }
      const line = this.buffer.slice(0, newline).replace(/\r$/, '').trim();
      this.buffer = this.buffer.slice(newline + 1);
      if (!line) {
        continue;
      }
      try {
        const parsed = JSON.parse(line) as unknown;
        this.dispatch(parsed);
      } catch {
        console.error(`[mcp:${this.server.name}] 无法解析 stdout: ${line.slice(0, 200)}`);
      }
    }
  }

  private dispatch(payload: unknown): void {
    if (Array.isArray(payload)) {
      for (const item of payload) {
        const message = asJsonRpcMessage(item);
        if (message) {
          this.onMessage(message);
        }
      }
      return;
    }
    const message = asJsonRpcMessage(payload);
    if (message) {
      this.onMessage(message);
    }
  }
}

class HttpTransport implements Transport {
  private sessionId: string | undefined;
  private readonly stopped = new AbortController();

  constructor(
    private readonly server: McpServerConfig,
    private readonly timeoutMs: number,
    private readonly onMessage: (message: JsonRpcMessage) => void,
  ) {}

  async send(message: Record<string, unknown>): Promise<void> {
    const url = readText(this.server.url);
    if (!url) {
      throw new Error(`MCP server ${this.server.name} 缺少 url`);
    }
    if (this.stopped.signal.aborted) {
      throw new Error(`MCP server ${this.server.name} 已断开`);
    }

    const headers: Record<string, string> = {
      ...(this.server.headers ?? {}),
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': PROTOCOL_VERSION,
    };
    if (this.sessionId) {
      headers['mcp-session-id'] = this.sessionId;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onStopped = () => controller.abort();
    this.stopped.signal.addEventListener('abort', onStopped);
    let response: HttpResponse;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(message),
        signal: controller.signal,
      });
    } catch (error) {
      if (this.stopped.signal.aborted) {
        throw new Error(`MCP server ${this.server.name} 已断开`);
      }
      if (controller.signal.aborted) {
        throw new Error(`MCP server ${this.server.name} 超时`);
      }
      throw new Error(`MCP server ${this.server.name} 请求失败: ${errorText(error)}`);
    } finally {
      clearTimeout(timer);
      this.stopped.signal.removeEventListener('abort', onStopped);
    }

    const sessionId = response.headers.get('mcp-session-id');
    if (sessionId) {
      this.sessionId = sessionId;
    }
    if (!response.ok && response.status !== 202) {
      const detail = await response.text().catch(() => '');
      const suffix = detail.trim() ? `: ${detail.trim().slice(0, 500)}` : '';
      throw new Error(`MCP server ${this.server.name} HTTP ${response.status}${suffix}`);
    }

    if (message.id === undefined) {
      await response.body?.cancel().catch(() => undefined);
      return;
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('text/event-stream') && response.body) {
      await readSse(response.body, (payload) => this.dispatch(payload), numericId(message.id));
      return;
    }
    const text = await response.text();
    this.dispatchBody(text, contentType);
  }

  async close(): Promise<void> {
    this.stopped.abort();
  }

  private dispatchBody(text: string, contentType: string): void {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }
    if (contentType.includes('text/event-stream') || trimmed.startsWith('data:') || trimmed.startsWith('event:')) {
      for (const payload of parseSseBuffer(trimmed, true)) {
        this.dispatch(payload);
      }
      return;
    }
    try {
      this.dispatch(JSON.parse(trimmed) as unknown);
    } catch {
      throw new Error(`MCP server ${this.server.name} 响应不是 JSON-RPC`);
    }
  }

  private dispatch(payload: unknown): void {
    if (Array.isArray(payload)) {
      for (const item of payload) {
        const message = asJsonRpcMessage(item);
        if (message) {
          this.onMessage(message);
        }
      }
      return;
    }
    const message = asJsonRpcMessage(payload);
    if (message) {
      this.onMessage(message);
    }
  }
}

function childEnv(server: McpServerConfig): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (!server.env) {
    return env;
  }
  for (const [key, value] of Object.entries(server.env)) {
    env[key] = value;
  }
  return env;
}

async function readSse(
  body: ReadableStream<Uint8Array>,
  onPayload: (payload: unknown) => void,
  untilId: number | undefined,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let found = false;
  try {
    while (!found) {
      const { done, value } = await reader.read();
      if (value) {
        buffer += decoder.decode(value, { stream: !done });
        const drained = drainSse(buffer);
        buffer = drained.rest;
        for (const payload of drained.payloads) {
          onPayload(payload);
          if (untilId !== undefined && payloadMatchesId(payload, untilId)) {
            found = true;
          }
        }
      }
      if (done) {
        if (!found && buffer.trim()) {
          for (const payload of parseSseBuffer(buffer, true)) {
            onPayload(payload);
          }
        }
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

function drainSse(buffer: string): { payloads: unknown[]; rest: string } {
  const payloads: unknown[] = [];
  let rest = buffer;
  while (true) {
    const match = /\r?\n\r?\n/.exec(rest);
    if (!match) {
      break;
    }
    const event = rest.slice(0, match.index);
    rest = rest.slice(match.index + match[0].length);
    const payload = parseSseEvent(event);
    if (payload !== undefined) {
      payloads.push(payload);
    }
  }
  return { payloads, rest };
}

function parseSseBuffer(buffer: string, flush: boolean): unknown[] {
  const drained = drainSse(buffer);
  const payloads = drained.payloads;
  if (flush && drained.rest.trim()) {
    const tail = parseSseEvent(drained.rest);
    if (tail !== undefined) {
      payloads.push(tail);
    }
  }
  return payloads;
}

function parseSseEvent(event: string): unknown | undefined {
  const data: string[] = [];
  for (const line of event.split(/\r?\n/)) {
    if (!line.startsWith('data:')) {
      continue;
    }
    data.push(line.slice(5).replace(/^ /, ''));
  }
  if (data.length === 0) {
    return undefined;
  }
  const text = data.join('\n').trim();
  if (!text || text === '[DONE]') {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function payloadMatchesId(payload: unknown, id: number): boolean {
  if (Array.isArray(payload)) {
    return payload.some((item) => payloadMatchesId(item, id));
  }
  const message = asJsonRpcMessage(payload);
  return message !== undefined && numericId(message.id) === id;
}

function readToolDescriptors(result: unknown, serverName: string): McpToolDescriptor[] {
  if (!isPlainObject(result) || !Array.isArray(result.tools)) {
    throw new Error(`MCP server ${serverName} tools/list 响应无效`);
  }
  const tools: McpToolDescriptor[] = [];
  for (const item of result.tools) {
    if (!isPlainObject(item)) {
      continue;
    }
    const name = readText(item.name);
    if (!name) {
      continue;
    }
    const descriptor: McpToolDescriptor = { name };
    const description = readText(item.description);
    if (description) {
      descriptor.description = description;
    }
    if (isPlainObject(item.inputSchema)) {
      descriptor.inputSchema = item.inputSchema;
    }
    tools.push(descriptor);
  }
  return tools;
}

function asJsonRpcMessage(value: unknown): JsonRpcMessage | undefined {
  if (!isPlainObject(value)) {
    return undefined;
  }
  return value as JsonRpcMessage;
}

function numericId(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^[0-9]+$/.test(value)) {
    return Number(value);
  }
  return undefined;
}

function readText(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const text = value.trim();
  return text.length > 0 ? text : undefined;
}

function asError(error: unknown, fallback: string): Error {
  if (error instanceof Error && error.message) {
    return new Error(error.message);
  }
  return new Error(fallback);
}

function errorText(error: unknown): string {
  return error instanceof Error && error.message ? error.message : '未知错误';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
