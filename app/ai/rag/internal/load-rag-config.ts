import path from 'path';
import { ConfigService } from '../../../config/config.service';
import { chunk as chunkText } from '../chunker';
import { Chunk, Chunker, RagOptions } from '../rag.interface';

const DEFAULT_CHUNK_SIZE = 500;
const DEFAULT_CHUNK_OVERLAP = 50;
const DEFAULT_TOP_K = 4;
const DEFAULT_TOOL_NAME = 'retrieve';
const DEFAULT_TOOL_DESCRIPTION = '从私有知识库检索相关片段；回答必须引用返回的 docId/text';
const DEFAULT_FIXTURES_PATH = 'data/rag';

export interface ResolvedRagOptions {
  chunk: { size: number; overlap: number };
  topK: number;
  tool: { name: string; description: string };
  chunker?: { use?: string };
}

const usedChunkers = new Map<string, Chunker>();

export function useChunker(name: string, chunker: Chunker): void {
  if (typeof chunker?.chunk !== 'function') {
    throw new Error(`Chunker 无效: ${name}`);
  }
  usedChunkers.set(name, chunker);
}

export function resolveRagFixturesPath(configService: ConfigService): string {
  const fromVector = readString(configService.get('ai.store.vector.fixturesPath'));
  if (fromVector) {
    return path.resolve(process.cwd(), fromVector);
  }
  const rag = readRag(configService.get('ai'));
  const fixtures = isPlainObject(rag.fixtures) ? readString(rag.fixtures.path) : undefined;
  if (fixtures) {
    return path.resolve(process.cwd(), fixtures);
  }
  return path.resolve(process.cwd(), DEFAULT_FIXTURES_PATH);
}

export function resolveRagOptions(configService: ConfigService): ResolvedRagOptions {
  const rag = readRag(configService.get('ai')) as RagOptions;
  const chunk = isPlainObject(rag.chunk) ? rag.chunk : {};
  const tool = isPlainObject(rag.tool) ? rag.tool : {};
  const chunker = isPlainObject(rag.chunker) ? rag.chunker : undefined;
  const use = chunker ? readString(chunker.use) : undefined;
  return {
    chunk: {
      size: readPositiveInt(chunk.size, DEFAULT_CHUNK_SIZE),
      overlap: readNonNegativeInt(chunk.overlap, DEFAULT_CHUNK_OVERLAP),
    },
    topK: readPositiveInt(rag.topK, DEFAULT_TOP_K),
    tool: {
      name: readString(tool.name) ?? DEFAULT_TOOL_NAME,
      description: readString(tool.description) ?? DEFAULT_TOOL_DESCRIPTION,
    },
    ...(use ? { chunker: { use } } : {}),
  };
}

export function resolveChunker(configService: ConfigService): Chunker {
  const options = resolveRagOptions(configService);
  const use = options.chunker?.use;
  if (use) {
    return requireChunker(use);
  }
  const params = options.chunk;
  return {
    chunk(text: string, meta?: Record<string, unknown>): Chunk[] {
      return chunkText(text, params).map((item) => (
        meta ? { text: item.text, meta: { ...meta } } : item
      ));
    },
  };
}

function requireChunker(spec: string): Chunker {
  const name = spec.startsWith('use:') ? spec.slice('use:'.length) : spec;
  const chunker = usedChunkers.get(name);
  if (!chunker) {
    throw new Error(`未注册 Chunker: ${name}`);
  }
  return chunker;
}

function readRag(ai: unknown): Record<string, unknown> {
  if (!isPlainObject(ai) || !isPlainObject(ai.rag)) {
    return {};
  }
  return ai.rag;
}

function readPositiveInt(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) {
    return fallback;
  }
  return Math.floor(value);
}

function readNonNegativeInt(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return Math.floor(value);
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const text = value.trim();
  return text.length > 0 ? text : undefined;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
