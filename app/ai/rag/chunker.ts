import { Chunk } from './rag.interface';

export function chunk(text: string, options: { size: number; overlap: number }): Chunk[] {
  const { size, overlap } = options;
  if (!Number.isFinite(size) || size <= 0) {
    throw new Error('chunk.size 必须是正数');
  }
  if (!Number.isFinite(overlap) || overlap < 0 || overlap >= size) {
    throw new Error('chunk.overlap 必须大于等于 0 且小于 chunk.size');
  }
  if (text.length === 0) {
    return [];
  }

  const step = size - overlap;
  const chunks: Chunk[] = [];
  let start = 0;
  while (start < text.length) {
    chunks.push({ text: text.slice(start, start + size) });
    if (start + size >= text.length) {
      break;
    }
    start += step;
  }
  return chunks;
}
