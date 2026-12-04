import type { AiContext } from '../runtime/runtime.interface';
import type { LlmProvider } from '../llm/llm.interface';
export interface Thread { id: string; messages: Parameters<LlmProvider['chat']>[0] }
export interface Checkpoint { threadId: string; runId: string; state: unknown }
export interface MemoryServiceContract { getThread(threadId: string, context: AiContext): Promise<Thread | undefined>; saveThread(thread: Thread, context: AiContext): Promise<void>; getCheckpoint(threadId: string, context: AiContext): Promise<Checkpoint | undefined>; saveCheckpoint(checkpoint: Checkpoint, context: AiContext): Promise<void> }
