export interface EmbeddingProvider { embed(texts: string[], context: unknown): Promise<number[][]> }
export interface EmbeddingServiceContract { embed(texts: string[], context: unknown): Promise<number[][]> }
