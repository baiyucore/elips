import type { AiContext } from '../runtime/runtime.interface';
export interface RagDocument { id: string; content: string; source?: string; metadata?: Record<string, unknown> }
export interface RagChunkOptions { size: number; overlap?: number }
export interface RagDataSource { load(context: AiContext): Promise<RagDocument[]> }
export interface RagServiceContract { ingest(documents: RagDocument[], options: RagChunkOptions, context: AiContext): Promise<void>; search(query: string, context: AiContext): Promise<RetrievalSource[]> }

export interface RetrievalSource { id: string; content: string; source?: string; score?: number; metadata?: Record<string, unknown> }
