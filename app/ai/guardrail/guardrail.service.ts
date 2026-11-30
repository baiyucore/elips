import { Injectable } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { GuardrailCheckResult } from './guardrail.interface';
import { loadGuardrailRules } from './internal/load-guardrail-config';

@Injectable()
export class GuardrailService {
  constructor(private readonly configService: ConfigService) {}

  check(input: string): GuardrailCheckResult {
    const text = typeof input === 'string' ? input : '';
    const rules = loadGuardrailRules(this.configService);

    for (const keyword of rules.blockedKeywords ?? []) {
      if (keyword.length > 0 && text.includes(keyword)) {
        return { safe: false, reason: `请求已被拦截：命中关键词「${keyword}」` };
      }
    }

    for (const pattern of rules.blockedPatterns ?? []) {
      const regexp = compilePattern(pattern);
      if (regexp && regexp.test(text)) {
        return { safe: false, reason: `请求已被拦截：命中规则「${pattern}」` };
      }
    }

    return { safe: true };
  }
}

function compilePattern(pattern: string): RegExp | undefined {
  try {
    return new RegExp(pattern);
  } catch {
    return undefined;
  }
}
