import { ConfigService } from '../../../config/config.service';
import { EmbeddingProvider } from '../embedding.interface';
import { DashScopeCompatibleEmbedding } from '../providers/dashscope-compatible';

const PLACEHOLDER_API_KEY = 'xxxx';

interface EmbeddingModelConfig {
  provider?: string;
  baseURL?: string;
  model?: string;
  apiKey?: string;
}

interface EmbeddingConfig {
  default?: string;
  models?: Record<string, EmbeddingModelConfig>;
}

const usedProviders = new Map<string, EmbeddingProvider>();

export function useEmbeddingProvider(name: string, provider: EmbeddingProvider): void {
  usedProviders.set(name, provider);
}

export function resolveEmbeddingProvider(configService: ConfigService, modelName?: string): EmbeddingProvider {
  const embedding = readEmbedding(configService.get('ai'));
  const name = modelName || embedding.default;
  if (!name) {
    throw new Error('未指定向量模型，且 ai.embedding.default 为空');
  }
  const entry = embedding.models?.[name];
  if (!entry) {
    throw new Error(`未找到向量模型 ${name}`);
  }

  const kind = typeof entry.provider === 'string' ? entry.provider : '';
  if (kind === 'dashscope-compatible' || kind === 'openai-compatible') {
    return new DashScopeCompatibleEmbedding({
      baseURL: requiredString(entry.baseURL, `向量模型 ${name} 缺少 baseURL`),
      model: requiredString(entry.model, `向量模型 ${name} 缺少 model`),
      apiKey: readApiKey(name, entry.apiKey),
    });
  }
  if (kind.startsWith('use:')) {
    const useName = kind.slice('use:'.length);
    const provider = usedProviders.get(useName);
    if (!provider) {
      throw new Error(`未注册 Embedding Provider: ${useName}`);
    }
    return provider;
  }
  throw new Error(`不支持的 Embedding provider: ${kind || '(空)'}`);
}

function readEmbedding(ai: unknown): EmbeddingConfig {
  if (typeof ai !== 'object' || ai === null || !('embedding' in ai)) {
    throw new Error('缺少 ai.embedding 配置');
  }
  const embedding = (ai as { embedding?: unknown }).embedding;
  if (typeof embedding !== 'object' || embedding === null) {
    throw new Error('缺少 ai.embedding 配置');
  }
  return embedding as EmbeddingConfig;
}

function readApiKey(modelName: string, apiKey: unknown): string {
  if (typeof apiKey !== 'string' || apiKey.length === 0) {
    throw new Error(`向量模型 ${modelName} 缺少 apiKey`);
  }
  if (apiKey === PLACEHOLDER_API_KEY) {
    throw new Error(`向量模型 ${modelName} 的 apiKey 仍是占位 'xxxx'`);
  }
  return apiKey;
}

function requiredString(value: unknown, message: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(message);
  }
  return value;
}
