import { Inject, Injectable } from '@nestjs/common';
import { MEMORY_STORE, MemoryStore, ThreadCheckpoint } from '../store/store.interface';

@Injectable()
export class CheckpointService {
  constructor(@Inject(MEMORY_STORE) private readonly store: MemoryStore) {}

  load(threadId: string): Promise<ThreadCheckpoint | null> {
    return this.store.load(threadId);
  }

  async save(checkpoint: ThreadCheckpoint): Promise<void> {
    await this.store.save({
      threadId: checkpoint.threadId,
      messages: checkpoint.messages
        .filter((message) => message.role === 'user' || message.role === 'assistant')
        .map((message) => ({ role: message.role, content: message.content })),
      updatedAt: checkpoint.updatedAt,
    });
  }
}
