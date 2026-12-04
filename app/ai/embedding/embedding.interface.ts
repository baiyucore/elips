import type { AiContext } from '../runtime/runtime.interface';
export interface EmbeddingProvider { embed(texts: string[], context: AiContext): Promise<number[][]> }
export interface EmbeddingServiceContract { embed(texts: string[], context: AiContext): Promise<number[][]> }
