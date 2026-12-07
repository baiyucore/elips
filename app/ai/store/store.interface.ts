import type { TraceRecord } from '../trace/trace.interface';
export interface StoreKey { namespace: string; key: string }
export interface StoreProvider { get<T>(key: StoreKey): Promise<T | undefined>; set<T>(key: StoreKey, value: T): Promise<void>; delete(key: StoreKey): Promise<void> }
export const TRACE_STORE = Symbol.for('elpis.ai.trace.store');
export interface TraceStore { save(record: TraceRecord): Promise<void>; load(runId: string): Promise<TraceRecord | undefined> }
export interface MemoryStoreReference extends StoreProvider {}
export interface VectorStoreReference extends StoreProvider {}
