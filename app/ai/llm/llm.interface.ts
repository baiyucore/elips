export interface LlmMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
}

export interface LlmChatOptions {
  model?: string;
  tools?: unknown[];
  stream?: boolean;
}

export interface LlmProvider {
  chat(messages: LlmMessage[], options?: LlmChatOptions): Promise<LlmMessage>;
}
