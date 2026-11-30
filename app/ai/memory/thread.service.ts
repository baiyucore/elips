import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ConfigService } from '../../config/config.service';
import { LlmMessage } from '../llm/llm.interface';
import { MemoryEntry, ThreadCheckpoint } from '../store/store.interface';
import { resolveMemoryMaxTurns } from './internal/load-memory-config';

@Injectable()
export class ThreadService {
  constructor(private readonly configService: ConfigService) {}

  createThread(): string {
    return randomUUID();
  }

  ensureThread(threadId?: string): string {
    if (typeof threadId === 'string' && threadId.length > 0) {
      return threadId;
    }
    return this.createThread();
  }

  buildContextMessages(checkpoint: ThreadCheckpoint): LlmMessage[] {
    const messages: LlmMessage[] = [];
    for (const entry of checkpoint.messages) {
      if ((entry.role !== 'user' && entry.role !== 'assistant') || typeof entry.content !== 'string') {
        continue;
      }
      messages.push({ role: entry.role, content: entry.content });
    }
    return messages;
  }

  truncate(messages: MemoryEntry[], maxTurns?: number): MemoryEntry[] {
    const turns = this.windowSize(maxTurns);
    if (messages.length <= turns) {
      return messages;
    }
    return messages.slice(-turns);
  }

  appendTurn(checkpoint: ThreadCheckpoint, user: string, assistant: string): ThreadCheckpoint {
    return {
      threadId: checkpoint.threadId,
      messages: [
        ...checkpoint.messages,
        { role: 'user', content: user },
        { role: 'assistant', content: assistant },
      ],
      updatedAt: Date.now(),
    };
  }

  private windowSize(maxTurns?: number): number {
    if (typeof maxTurns === 'number' && Number.isFinite(maxTurns) && maxTurns > 0) {
      const turns = Math.floor(maxTurns);
      if (turns > 0) {
        return turns;
      }
    }
    return resolveMemoryMaxTurns(this.configService);
  }
}
