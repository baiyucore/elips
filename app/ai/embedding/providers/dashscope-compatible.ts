import { EmbeddingProvider } from '../embedding.interface';

export interface DashScopeCompatibleConfig {
  baseURL: string;
  model: string;
  apiKey: string;
}

const EMBEDDING_BATCH_LIMIT = 10;
const MAX_ATTEMPTS = 3;
const RETRY_BASE_MS = 200;

export class DashScopeCompatibleEmbedding implements EmbeddingProvider {
  constructor(private readonly config: DashScopeCompatibleConfig) {}

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }
    const vectors: number[][] = [];
    for (let offset = 0; offset < texts.length; offset += EMBEDDING_BATCH_LIMIT) {
      const batch = texts.slice(offset, offset + EMBEDDING_BATCH_LIMIT);
      const embedded = await this.embedBatch(batch);
      vectors.push(...embedded);
    }
    return vectors;
  }

  private async embedBatch(texts: string[]): Promise<number[][]> {
    let attempt = 0;
    while (attempt < MAX_ATTEMPTS) {
      attempt += 1;
      try {
        return await this.postBatch(texts);
      } catch (error) {
        if (attempt >= MAX_ATTEMPTS || !isRetryable(error)) {
          throw error;
        }
        await delay(RETRY_BASE_MS * 2 ** (attempt - 1));
      }
    }
    throw new Error('Embedding 请求失败');
  }

  private endpoint(): string {
    return `${this.config.baseURL.replace(/\/$/, '')}/embeddings`;
  }

  private async postBatch(texts: string[]): Promise<number[][]> {
    let response: EmbeddingHttpResponse;
    try {
      response = await fetch(this.endpoint(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: this.config.model,
          input: texts,
          encoding_format: 'float',
        }),
      });
    } catch (error) {
      throw new EmbeddingRequestError(`无法连接 Embedding (${this.endpoint()}): ${fetchCause(error)}`, true);
    }
    if (!response.ok) {
      const detail = await response.text();
      const retryable = response.status === 429 || response.status >= 500;
      throw new EmbeddingRequestError(`Embedding 请求失败 (${response.status}): ${detail}`, retryable);
    }
    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      throw new EmbeddingRequestError(`Embedding 响应不是 JSON: ${fetchCause(error)}`, false);
    }
    return readVectors(payload, texts.length);
  }
}

class EmbeddingRequestError extends Error {
  constructor(message: string, readonly retryable: boolean) {
    super(message);
    this.name = 'EmbeddingRequestError';
  }
}

interface EmbeddingHttpResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}

function isRetryable(error: unknown): boolean {
  return error instanceof EmbeddingRequestError && error.retryable;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

function readVectors(payload: unknown, expected: number): number[][] {
  if (!isPlainObject(payload)) {
    throw new EmbeddingRequestError('Embedding 响应缺少 data', false);
  }
  if (payload.error !== undefined) {
    throw new EmbeddingRequestError(`Embedding 请求失败: ${readError(payload.error)}`, false);
  }
  if (!Array.isArray(payload.data)) {
    throw new EmbeddingRequestError('Embedding 响应缺少 data', false);
  }
  const ordered = new Array<number[] | undefined>(expected);
  payload.data.forEach((item, position) => {
    if (!isPlainObject(item)) {
      return;
    }
    const embedding = readEmbedding(item.embedding);
    if (!embedding) {
      return;
    }
    const index = typeof item.index === 'number' && Number.isInteger(item.index) ? item.index : position;
    if (index < 0 || index >= expected || ordered[index]) {
      throw new EmbeddingRequestError('Embedding 响应 index 无效', false);
    }
    ordered[index] = embedding;
  });
  if (ordered.some((item) => !item)) {
    throw new EmbeddingRequestError('Embedding 响应数量与输入不一致', false);
  }
  return ordered as number[][];
}

function readEmbedding(value: unknown): number[] | undefined {
  if (!Array.isArray(value) || value.length === 0) {
    return undefined;
  }
  const vector: number[] = [];
  for (const item of value) {
    if (typeof item !== 'number' || !Number.isFinite(item)) {
      return undefined;
    }
    vector.push(item);
  }
  return vector;
}

function readError(error: unknown): string {
  if (isPlainObject(error) && typeof error.message === 'string' && error.message.length > 0) {
    return error.message;
  }
  if (typeof error === 'string' && error.length > 0) {
    return error;
  }
  try {
    return JSON.stringify(error);
  } catch {
    return '未知错误';
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
