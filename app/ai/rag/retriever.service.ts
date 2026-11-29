import { Inject, Injectable } from '@nestjs/common';
import { statSync } from 'fs';
import fs from 'fs/promises';
import { sync as globSync } from 'glob';
import path from 'path';
import { ConfigService } from '../../config/config.service';
import { EmbeddingGateway } from '../embedding/embedding.gateway';
import { VECTOR_STORE, VectorHit, VectorRecord, VectorStore } from '../store/store.interface';
import { resolveChunker, resolveRagOptions } from './internal/load-rag-config';
import { Chunk } from './rag.interface';

const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.markdown']);

export interface IngestResult {
  ingested: number;
  chunks: number;
}

export interface RetrieveResult {
  hits: VectorHit[];
}

@Injectable()
export class RetrieverService {
  constructor(
    private readonly configService: ConfigService,
    private readonly embedding: EmbeddingGateway,
    @Inject(VECTOR_STORE) private readonly vectorStore: VectorStore,
  ) {}

  async ingestFromDirectory(dir: string): Promise<IngestResult> {
    const root = path.resolve(dir);
    await assertDirectory(root);
    const chunker = resolveChunker(this.configService);
    const records: VectorRecord[] = [];
    const files = listDocuments(root);
    for (const file of files) {
      const text = await fs.readFile(file, 'utf8');
      const docId = toDocId(root, file);
      const pieces = chunker.chunk(text, { docId });
      if (!Array.isArray(pieces)) {
        throw new Error('Chunker 必须返回 Chunk[]');
      }
      pieces.forEach((piece, index) => {
        records.push(toRecord(docId, index, piece));
      });
    }
    const embeddable = records.filter((record) => record.text.length > 0);
    if (embeddable.length === 0) {
      return { ingested: files.length, chunks: 0 };
    }
    const vectors = await this.embedding.embed(embeddable.map((record) => record.text));
    if (vectors.length !== embeddable.length) {
      throw new Error('Embedding 数量与切片不一致');
    }
    await this.vectorStore.upsert(embeddable.map((record, index) => ({
      ...record,
      embedding: vectors[index],
    })));
    return { ingested: files.length, chunks: embeddable.length };
  }

  async retrieve(query: string, topK?: number): Promise<RetrieveResult> {
    if (query.trim().length === 0) {
      throw new Error('query 不能为空');
    }
    const configured = resolveRagOptions(this.configService).topK;
    const limit = resolveTopK(topK, configured);
    const vectors = await this.embedding.embed([query]);
    const embedding = vectors[0];
    if (!embedding || embedding.length === 0) {
      throw new Error('query 向量为空');
    }
    const hits = await this.vectorStore.query(embedding, limit);
    return {
      hits: hits.map((hit) => ({
        id: hit.id,
        docId: hit.docId,
        text: hit.text,
        score: hit.score,
        ...(hit.meta ? { meta: hit.meta } : {}),
      })),
    };
  }
}

function toRecord(docId: string, index: number, piece: Chunk): VectorRecord {
  if (!piece || typeof piece.text !== 'string') {
    throw new Error('Chunk.text 必须是字符串');
  }
  if (piece.meta !== undefined && !isPlainObject(piece.meta)) {
    throw new Error('Chunk.meta 无效');
  }
  const meta: Record<string, unknown> = {
    ...(piece.meta ?? {}),
    docId,
    index,
  };
  return {
    id: `${docId}#${index}`,
    docId,
    text: piece.text,
    embedding: [],
    meta,
  };
}

function listDocuments(dir: string): string[] {
  const files = globSync('**/*', {
    cwd: dir,
    absolute: true,
  });
  return files
    .filter((file) => !file.split(path.sep).includes('node_modules'))
    .filter((file) => TEXT_EXTENSIONS.has(path.extname(file).toLowerCase()))
    .filter((file) => isFile(file))
    .sort((left, right) => left.localeCompare(right));
}

function isFile(file: string): boolean {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

function toDocId(dir: string, file: string): string {
  return path.relative(dir, file).split(path.sep).join('/');
}

async function assertDirectory(dir: string): Promise<void> {
  try {
    const stat = await fs.stat(dir);
    if (!stat.isDirectory()) {
      throw new Error(`知识库路径不是目录: ${dir}`);
    }
  } catch (error) {
    if (isNotFound(error)) {
      throw new Error(`知识库目录不存在: ${dir}`);
    }
    throw error;
  }
}

function resolveTopK(topK: number | undefined, configured: number): number {
  if (typeof topK === 'number' && Number.isFinite(topK) && topK >= 1) {
    return Math.floor(topK);
  }
  return configured;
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
