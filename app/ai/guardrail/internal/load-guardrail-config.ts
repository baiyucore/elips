import { ConfigService } from '../../../config/config.service';
import { GuardrailRuleSet } from '../guardrail.interface';

export function loadGuardrailRules(configService: ConfigService): GuardrailRuleSet {
  return readRuleSet(configService.get('ai.guardrail'));
}

function readRuleSet(value: unknown): GuardrailRuleSet {
  if (!isPlainObject(value)) {
    return {};
  }
  const source = isPlainObject(value.rules) ? value.rules : value;
  const blockedKeywords = readStringList(source.blockedKeywords);
  const blockedPatterns = readStringList(source.blockedPatterns);
  return {
    ...(blockedKeywords ? { blockedKeywords } : {}),
    ...(blockedPatterns ? { blockedPatterns } : {}),
  };
}

function readStringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const items: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') {
      continue;
    }
    const text = item.trim();
    if (text.length > 0) {
      items.push(text);
    }
  }
  return items;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
