export interface LlmMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>;
  tool_call_id?: string;
}

export interface LlmChatOptions {
  model?: string;
  tools?: unknown[];
  stream?: boolean;
  signal?: AbortSignal;
}

export interface LlmProvider {
  chat(messages: LlmMessage[], options: LlmChatOptions): Promise<LlmMessage>;
  stream(messages: LlmMessage[], options: LlmChatOptions): AsyncIterable<string>;
}

export interface LlmModelConfig {
  provider?: string;
  baseURL?: string;
  model?: string;
  apiKey?: string;
  use?: LlmProvider | ((config: LlmModelConfig) => LlmProvider) | (new (config: LlmModelConfig) => LlmProvider) | string;
  [key: string]: unknown;
}

export interface LlmConfig { default?: string; defualt?: string; models: Record<string, LlmModelConfig> }
