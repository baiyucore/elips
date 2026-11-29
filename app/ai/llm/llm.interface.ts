export interface LlmToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: LlmToolCall[];
  tool_call_id?: string;
}

export interface LlmChatOptions {
  model?: string;
  tools?: unknown[];
  stream?: boolean;
}

export interface LlmProvider {
  chat(messages: LlmMessage[], options?: LlmChatOptions): Promise<LlmMessage>;
}
