import fs from 'fs/promises';
import path from 'path';
import { MemoryEntry, MemoryStore, ThreadCheckpoint } from '../store.interface';

const THREAD_ID = /^[A-Za-z0-9_-]+$/;

export class FileMemoryStore implements MemoryStore {
  constructor(private readonly rootDir: string) {}

  async save(checkpoint: ThreadCheckpoint): Promise<void> {
    const stored = toCheckpoint(checkpoint);
    await fs.mkdir(this.rootDir, { recursive: true });
    await fs.writeFile(this.file(stored.threadId), JSON.stringify(stored), 'utf8');
  }

  async load(threadId: string): Promise<ThreadCheckpoint | null> {
    let text: string;
    try {
      text = await fs.readFile(this.file(threadId), 'utf8');
    } catch (error) {
      if (isNotFound(error)) {
        return null;
      }
      throw error;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      throw new Error('记忆文件损坏');
    }
    return readCheckpoint(parsed, threadId);
  }

  async delete(threadId: string): Promise<void> {
    try {
      await fs.unlink(this.file(threadId));
    } catch (error) {
      if (isNotFound(error)) {
        return;
      }
      throw error;
    }
  }

  private file(threadId: string): string {
    if (!THREAD_ID.test(threadId)) {
      throw new Error('非法 threadId');
    }
    return path.join(this.rootDir, `${threadId}.json`);
  }
}

function toCheckpoint(checkpoint: ThreadCheckpoint): ThreadCheckpoint {
  if (typeof checkpoint?.threadId !== 'string' || !THREAD_ID.test(checkpoint.threadId)) {
    throw new Error('非法 threadId');
  }
  if (!Array.isArray(checkpoint.messages)) {
    throw new Error('记忆缺少 messages');
  }
  return {
    threadId: checkpoint.threadId,
    messages: turnsOnly(checkpoint.messages),
    updatedAt: finiteTime(checkpoint.updatedAt),
  };
}

function readCheckpoint(value: unknown, threadId: string): ThreadCheckpoint | null {
  if (!isPlainObject(value) || value.threadId !== threadId || !Array.isArray(value.messages)) {
    return null;
  }
  return {
    threadId,
    messages: turnsOnly(value.messages),
    updatedAt: finiteTime(value.updatedAt),
  };
}

function turnsOnly(messages: unknown[]): MemoryEntry[] {
  const turns: MemoryEntry[] = [];
  for (const message of messages) {
    if (!isPlainObject(message)) {
      continue;
    }
    if ((message.role !== 'user' && message.role !== 'assistant') || typeof message.content !== 'string') {
      continue;
    }
    turns.push({ role: message.role, content: message.content });
  }
  return turns;
}

function finiteTime(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isNotFound(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && (error as { code?: unknown }).code === 'ENOENT';
}
