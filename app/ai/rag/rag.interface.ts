export interface RagDocument { id: string; content: string; source?: string; metadata?: Record<string, unknown> }
export interface RagChunkOptions { size: number; overlap?: number }
export interface RagDataSource { load(context: unknown): Promise<RagDocument[]> }
export interface RagServiceContract { ingest(documents: RagDocument[], options: RagChunkOptions, context: unknown): Promise<void>; search(query: string, context: unknown): Promise<RetrievalSource[]> }

export interface RetrievalSource { id: string; content: string; source?: string; score?: number; metadata?: Record<string, unknown> }
