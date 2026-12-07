import type { LlmProvider } from '../llm/llm.interface';
export interface Thread { id: string; messages: Parameters<LlmProvider['chat']>[0] }
export interface Checkpoint { threadId: string; runId: string; state: unknown }
export interface MemoryServiceContract { getThread(threadId: string, context: unknown): Promise<Thread | undefined>; saveThread(thread: Thread, context: unknown): Promise<void>; getCheckpoint(threadId: string, context: unknown): Promise<Checkpoint | undefined>; saveCheckpoint(checkpoint: Checkpoint, context: unknown): Promise<void> }
