import { ConfigService } from '../../../config/config.service';
import { LlmProvider } from '../llm.interface';
import { OpenAiCompatibleProvider } from '../providers/openai-compatible';

const PLACEHOLDER_API_KEY = 'xxxx';

interface LlmModelConfig {
  provider?: string;
  baseURL?: string;
  model?: string;
  apiKey?: string;
}

interface LlmConfig {
  default?: string;
  models?: Record<string, LlmModelConfig>;
}

const usedProviders = new Map<string, LlmProvider>();

export function useLlmProvider(name: string, provider: LlmProvider): void {
  usedProviders.set(name, provider);
}

export function resolveLlmProvider(configService: ConfigService, modelName?: string): LlmProvider {
  const ai = configService.get('ai');
  const llm = readLlm(ai);
  const name = modelName || llm.default;
  if (!name) {
    throw new Error('未指定模型，且 ai.llm.default 为空');
  }
  const entry = llm.models?.[name];
  if (!entry) {
    throw new Error(`未找到模型 ${name}`);
  }

  const kind = typeof entry.provider === 'string' ? entry.provider : '';
  if (kind === 'openai-compatible') {
    return new OpenAiCompatibleProvider({
      baseURL: requiredString(entry.baseURL, `模型 ${name} 缺少 baseURL`),
      model: requiredString(entry.model, `模型 ${name} 缺少 model`),
      apiKey: readApiKey(name, entry.apiKey),
    });
  }
  if (kind.startsWith('use:')) {
    const useName = kind.slice('use:'.length);
    const provider = usedProviders.get(useName);
    if (!provider) {
      throw new Error(`未注册 LLM Provider: ${useName}`);
    }
    return provider;
  }
  throw new Error(`不支持的 LLM provider: ${kind || '(空)'}`);
}

function readLlm(ai: unknown): LlmConfig {
  if (typeof ai !== 'object' || ai === null || !('llm' in ai)) {
    throw new Error('缺少 ai.llm 配置');
  }
  const llm = (ai as { llm?: unknown }).llm;
  if (typeof llm !== 'object' || llm === null) {
    throw new Error('缺少 ai.llm 配置');
  }
  return llm as LlmConfig;
}

function readApiKey(modelName: string, apiKey: unknown): string {
  if (typeof apiKey !== 'string' || apiKey.length === 0) {
    throw new Error(`模型 ${modelName} 缺少 apiKey`);
  }
  if (apiKey === PLACEHOLDER_API_KEY) {
    throw new Error(`模型 ${modelName} 的 apiKey 仍是占位 'xxxx'`);
  }
  return apiKey;
}

function requiredString(value: unknown, message: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(message);
  }
  return value;
}
