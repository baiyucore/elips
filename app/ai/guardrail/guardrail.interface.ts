export interface GuardrailRuleSet {
  blockedKeywords?: string[];
  blockedPatterns?: string[];
}

export interface GuardrailCheckResult {
  safe: boolean;
  reason?: string;
}
