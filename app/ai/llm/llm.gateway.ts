import { Injectable } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { loadLlmConfig } from './internal/load-llm-config';
import type { LlmChatOptions, LlmMessage } from './llm.interface';

@Injectable()
export class LlmGateway {
  constructor(private readonly config: ConfigService) {}

  chat(messages: LlmMessage[], options: LlmChatOptions = {}): Promise<LlmMessage> {
    const provider = loadLlmConfig(this.config, options.model);
    return provider.chat(messages, { ...options, stream: false });
  }

  stream(messages: LlmMessage[], options: LlmChatOptions = {}): AsyncIterable<string> {
    const provider = loadLlmConfig(this.config, options.model);
    return provider.stream(messages, { ...options, stream: true });
  }
}
