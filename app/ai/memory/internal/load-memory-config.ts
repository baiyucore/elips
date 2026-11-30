import path from 'path';
import { ConfigService } from '../../../config/config.service';

const DEFAULT_MAX_TURNS = 20;
const DEFAULT_MEMORY_PATH = '.elpis/memory';

export function resolveMemoryPath(configService: ConfigService): string {
  const configured = readString(configService.get('ai.store.memory.path'));
  return path.resolve(process.cwd(), configured ?? DEFAULT_MEMORY_PATH);
}

export function resolveMemoryMaxTurns(configService: ConfigService): number {
  const configured = configService.get('ai.store.memory.maxTurns');
  if (typeof configured !== 'number' || !Number.isFinite(configured) || configured <= 0) {
    return DEFAULT_MAX_TURNS;
  }
  const turns = Math.floor(configured);
  return turns > 0 ? turns : DEFAULT_MAX_TURNS;
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const text = value.trim();
  return text.length > 0 ? text : undefined;
}
