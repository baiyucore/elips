export const TRACE_STORE = Symbol('TRACE_STORE');
export const VECTOR_STORE = Symbol('VECTOR_STORE');

export interface TraceRun {
  runId: string;
  agent: string;
  input: string;
  output: string;
  steps: unknown[];
}

export interface TraceStore {
  save(run: TraceRun): Promise<void>;
  load(runId: string): Promise<TraceRun | undefined>;
}

export interface MemoryStore {}

export interface VectorRecord {
  id: string;
  docId: string;
  text: string;
  embedding: number[];
  meta?: Record<string, unknown>;
}

export interface VectorHit {
  id: string;
  docId: string;
  text: string;
  score: number;
  meta?: Record<string, unknown>;
}

export interface VectorStore {
  upsert(records: VectorRecord[]): Promise<void>;
  query(embedding: number[], topK: number): Promise<VectorHit[]>;
}
