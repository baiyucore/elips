import fs from 'fs/promises';
import path from 'path';
import { VectorHit, VectorRecord, VectorStore } from '../store.interface';

export class FileVectorStore implements VectorStore {
  constructor(private readonly rootDir: string) {}

  async upsert(records: VectorRecord[]): Promise<void> {
    if (records.length === 0) {
      return;
    }
    const incoming = records.map(cloneRecord);
    const existing = await this.read();
    const replacedDocIds = new Set(incoming.map((record) => record.docId));
    const byId = new Map<string, VectorRecord>();
    for (const record of existing) {
      if (!replacedDocIds.has(record.docId)) {
        byId.set(record.id, record);
      }
    }
    for (const record of incoming) {
      byId.set(record.id, record);
    }
    await this.write([...byId.values()]);
  }

  async query(embedding: number[], topK: number): Promise<VectorHit[]> {
    const limit = Math.floor(topK);
    if (!Number.isFinite(limit) || limit <= 0 || embedding.length === 0) {
      return [];
    }
    const records = await this.read();
    const ranked: VectorHit[] = [];
    for (const record of records) {
      if (record.embedding.length !== embedding.length) {
        throw new Error('向量维度与索引不一致，请重新灌库');
      }
      const hit: VectorHit = {
        id: record.id,
        docId: record.docId,
        text: record.text,
        score: cosine(embedding, record.embedding),
      };
      if (record.meta) {
        hit.meta = { ...record.meta };
      }
      ranked.push(hit);
    }
    ranked.sort((left, right) => right.score - left.score || left.id.localeCompare(right.id));
    return ranked.slice(0, limit);
  }

  private file(): string {
    return path.join(this.rootDir, 'index.json');
  }

  private async read(): Promise<VectorRecord[]> {
    let text: string;
    try {
      text = await fs.readFile(this.file(), 'utf8');
    } catch (error) {
      if (isNotFound(error)) {
        return [];
      }
      throw error;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      throw new Error('向量索引损坏');
    }
    if (!Array.isArray(parsed) || !parsed.every(isStoredRecord)) {
      throw new Error('向量索引损坏');
    }
    return parsed;
  }

  private async write(records: VectorRecord[]): Promise<void> {
    await fs.mkdir(this.rootDir, { recursive: true });
    const file = this.file();
    const tmp = `${file}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(records), 'utf8');
    await fs.rename(tmp, file);
  }
}

function cloneRecord(record: VectorRecord): VectorRecord {
  assertRecord(record);
  const stored: VectorRecord = {
    id: record.id,
    docId: record.docId,
    text: record.text,
    embedding: record.embedding.slice(),
  };
  if (record.meta !== undefined) {
    stored.meta = { ...record.meta };
  }
  return stored;
}

function assertRecord(record: VectorRecord): void {
  if (typeof record?.id !== 'string' || record.id.length === 0) {
    throw new Error('向量记录缺少 id');
  }
  if (typeof record.docId !== 'string' || record.docId.length === 0) {
    throw new Error('向量记录缺少 docId');
  }
  if (typeof record.text !== 'string') {
    throw new Error('向量记录缺少 text');
  }
  if (!Array.isArray(record.embedding) || record.embedding.some((item) => typeof item !== 'number' || !Number.isFinite(item))) {
    throw new Error('向量记录 embedding 无效');
  }
  if (record.embedding.length === 0) {
    throw new Error('向量记录缺少 embedding');
  }
  if (record.meta !== undefined && !isPlainObject(record.meta)) {
    throw new Error('向量记录 meta 无效');
  }
}

function isStoredRecord(value: unknown): value is VectorRecord {
  if (!isPlainObject(value)) {
    return false;
  }
  if (typeof value.id !== 'string' || typeof value.docId !== 'string' || typeof value.text !== 'string') {
    return false;
  }
  if (!Array.isArray(value.embedding) || value.embedding.length === 0) {
    return false;
  }
  if (value.embedding.some((item) => typeof item !== 'number' || !Number.isFinite(item))) {
    return false;
  }
  return value.meta === undefined || isPlainObject(value.meta);
}

function cosine(left: number[], right: number[]): number {
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  if (leftNorm === 0 || rightNorm === 0) {
    return 0;
  }
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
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
