import path from 'path';
import { ConfigService } from '../../../config/config.service';

const DEFAULT_TRACE_PATH = '.elpis/trace';
const DEFAULT_VECTOR_PATH = '.elpis/vector';

export function resolveTraceStorePath(configService: ConfigService): string {
  const configured = configService.get('ai.store.trace');
  const tracePath = typeof configured === 'string' && configured.length > 0
    ? configured
    : DEFAULT_TRACE_PATH;
  return path.resolve(process.cwd(), tracePath);
}

export function resolveVectorStorePath(configService: ConfigService): string {
  const configured = configService.get('ai.store.vector');
  if (typeof configured === 'string' && configured.length > 0) {
    return path.resolve(process.cwd(), configured);
  }
  if (isPlainObject(configured)) {
    const storePath = configured.path;
    if (typeof storePath === 'string' && storePath.length > 0) {
      return path.resolve(process.cwd(), storePath);
    }
  }
  return path.resolve(process.cwd(), DEFAULT_VECTOR_PATH);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
