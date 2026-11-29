import fs from 'fs/promises';
import path from 'path';
import { TraceRun, TraceStore } from '../store.interface';

const RUN_ID = /^[A-Za-z0-9_-]+$/;

export class FileTraceStore implements TraceStore {
  constructor(private readonly rootDir: string) {}

  async save(run: TraceRun): Promise<void> {
    await fs.mkdir(this.rootDir, { recursive: true });
    await fs.writeFile(this.file(run.runId), JSON.stringify(run), 'utf8');
  }

  async load(runId: string): Promise<TraceRun | undefined> {
    try {
      const text = await fs.readFile(this.file(runId), 'utf8');
      const parsed = JSON.parse(text) as TraceRun;
      if (!isTraceRun(parsed) || parsed.runId !== runId) {
        return undefined;
      }
      return parsed;
    } catch (error) {
      if (isNotFound(error)) {
        return undefined;
      }
      throw error;
    }
  }

  private file(runId: string): string {
    if (!RUN_ID.test(runId)) {
      throw new Error('非法 runId');
    }
    return path.join(this.rootDir, `${runId}.json`);
  }
}

function isTraceRun(value: unknown): value is TraceRun {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const run = value as TraceRun;
  return typeof run.runId === 'string'
    && typeof run.agent === 'string'
    && typeof run.input === 'string'
    && typeof run.output === 'string'
    && Array.isArray(run.steps);
}

function isNotFound(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && (error as { code?: unknown }).code === 'ENOENT';
}
