import { LlmChatOptions, LlmMessage, LlmProvider } from '../llm.interface';

export interface OpenAiCompatibleConfig {
  baseURL: string;
  model: string;
  apiKey: string;
}

interface ChatCompletionChunk {
  choices?: Array<{
    delta?: { content?: unknown };
    message?: { content?: unknown };
  }>;
}

export class OpenAiCompatibleProvider implements LlmProvider {
  constructor(private readonly config: OpenAiCompatibleConfig) {}

  async chat(messages: LlmMessage[], options?: LlmChatOptions): Promise<LlmMessage> {
    if (options?.stream) {
      let content = '';
      for await (const delta of this.stream(messages, options)) {
        content += delta;
      }
      return { role: 'assistant', content };
    }

    const response = await this.post(messages, options, false);
    const json = (await response.json()) as ChatCompletionChunk;
    return {
      role: 'assistant',
      content: readContent(json.choices?.[0]?.message?.content),
    };
  }

  async *stream(messages: LlmMessage[], options?: LlmChatOptions): AsyncIterable<string> {
    const response = await this.post(messages, options, true);
    let buffer = '';
    for await (const chunk of readBody(response.body)) {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const delta = parseSseLine(line);
        if (delta) {
          yield delta;
        }
      }
    }
    const tail = parseSseLine(buffer);
    if (tail) {
      yield tail;
    }
  }

  private endpoint(): string {
    return `${this.config.baseURL.replace(/\/$/, '')}/chat/completions`;
  }

  private async post(
    messages: LlmMessage[],
    options: LlmChatOptions | undefined,
    stream: boolean,
  ): Promise<LlmHttpResponse> {
    const body: Record<string, unknown> = {
      model: this.config.model,
      messages,
      stream,
    };
    if (options?.tools !== undefined) {
      body.tools = options.tools;
    }

    let response: LlmHttpResponse;
    try {
      response = await fetch(this.endpoint(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify(body),
      });
    } catch (error) {
      throw new Error(`无法连接 LLM (${this.endpoint()}): ${fetchCause(error)}`);
    }
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`LLM 请求失败 (${response.status}): ${detail}`);
    }
    return response;
  }
}

interface LlmHttpResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
  body: ReadableStream<Uint8Array> | null;
}

function fetchCause(error: unknown): string {
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: unknown }).cause;
    if (cause instanceof Error && cause.message) {
      return `${error.message}: ${cause.message}`;
    }
    return error.message;
  }
  return String(error);
}

function readContent(content: unknown): string {
  return typeof content === 'string' ? content : '';
}

function parseSseLine(line: string): string | undefined {
  const trimmed = line.trim();
  if (!trimmed.startsWith('data:')) {
    return undefined;
  }
  const data = trimmed.slice(5).trim();
  if (!data || data === '[DONE]') {
    return undefined;
  }
  try {
    const json = JSON.parse(data) as ChatCompletionChunk;
    const content = readContent(json.choices?.[0]?.delta?.content);
    return content.length > 0 ? content : undefined;
  } catch {
    return undefined;
  }
}

async function* readBody(body: ReadableStream<Uint8Array> | null): AsyncIterable<string> {
  if (!body) {
    throw new Error('LLM 响应没有可读取的流');
  }
  const reader = body.getReader();
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      yield decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  const end = decoder.decode();
  if (end) {
    yield end;
  }
}
