import path from 'path';
import { ConfigService } from '../../../config/config.service';
export function resolveTraceStorePath(config: ConfigService): string {
  const value = config.get('ai.store.trace');
  if (value !== undefined && (typeof value !== 'string' || !value.trim())) throw new Error('ai.store.trace must be a non-empty path');
  return path.resolve(process.cwd(), (value as string | undefined) ?? '.elpis/trace');
}
