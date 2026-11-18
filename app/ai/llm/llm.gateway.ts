import { Injectable } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { resolveLlmProvider } from './internal/load-llm-config';
import { LlmChatOptions, LlmMessage, LlmProvider } from './llm.interface';

@Injectable()
export class LlmGateway implements LlmProvider {
  constructor(private readonly configService: ConfigService) {}

  chat(messages: LlmMessage[], options?: LlmChatOptions): Promise<LlmMessage> {
    return resolveLlmProvider(this.configService, options?.model).chat(messages, options);
  }

  stream(messages: LlmMessage[], options?: LlmChatOptions): AsyncIterable<string> {
    const provider = resolveLlmProvider(this.configService, options?.model);
    const stream = streamOf(provider);
    if (stream) {
      return stream(messages, options);
    }
    return chunksFromChat(provider, messages, options);
  }
}

function streamOf(
  provider: LlmProvider,
): ((messages: LlmMessage[], options?: LlmChatOptions) => AsyncIterable<string>) | undefined {
  const candidate = provider as LlmProvider & {
    stream?: (messages: LlmMessage[], options?: LlmChatOptions) => AsyncIterable<string>;
  };
  if (typeof candidate.stream !== 'function') {
    return undefined;
  }
  return candidate.stream.bind(provider);
}

async function* chunksFromChat(
  provider: LlmProvider,
  messages: LlmMessage[],
  options?: LlmChatOptions,
): AsyncIterable<string> {
  const message = await provider.chat(messages, options);
  if (message.content) {
    yield message.content;
  }
}
