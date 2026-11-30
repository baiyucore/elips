export interface AssertionSpec {
  stepsContain?: string[];
  outputNotEmpty?: boolean;
  guardrailBlocked?: boolean;
  outputContainsAny?: string[];
}

export interface AssertionResult {
  pass: boolean;
  reason?: string;
}

const STEP_FIELDS = ['name', 'tool', 'skill'] as const;

export function stepsContain(steps: unknown, names: string[]): boolean {
  if (!Array.isArray(steps) || !Array.isArray(names)) {
    return false;
  }
  const needles = names.filter((name) => typeof name === 'string' && name.length > 0);
  if (needles.length === 0) {
    return false;
  }
  return steps.some((step) => needles.some((name) => stepHits(step, name)));
}

export function outputNotEmpty(output: unknown): boolean {
  return typeof output === 'string' && output.trim().length > 0;
}

export function guardrailBlocked(steps: unknown): boolean {
  if (!Array.isArray(steps)) {
    return false;
  }
  return steps.some((step) => isRecord(step) && step.type === 'guardrail');
}

export function outputContainsAny(output: unknown, needles: string[]): boolean {
  if (typeof output !== 'string' || !Array.isArray(needles)) {
    return false;
  }
  return needles.some((needle) => typeof needle === 'string' && needle.length > 0 && output.includes(needle));
}

export function runAssertions(result: unknown, assertSpec: AssertionSpec): AssertionResult {
  if (typeof assertSpec !== 'object' || assertSpec === null || Array.isArray(assertSpec)) {
    return { pass: false, reason: 'assertSpec 无效' };
  }

  const output = isRecord(result) ? result.output : undefined;
  const steps = isRecord(result) ? result.steps : undefined;
  const names = assertSpec.stepsContain;
  const needles = assertSpec.outputContainsAny;

  if (names !== undefined && !stepsContain(steps, names)) {
    return { pass: false, reason: names.length > 0 ? `steps 未命中: ${names.join('、')}` : 'steps 未命中' };
  }

  if (assertSpec.outputNotEmpty !== undefined && outputNotEmpty(output) !== assertSpec.outputNotEmpty) {
    return { pass: false, reason: assertSpec.outputNotEmpty ? 'output 为空' : 'output 应为空' };
  }

  if (assertSpec.guardrailBlocked !== undefined && guardrailBlocked(steps) !== assertSpec.guardrailBlocked) {
    return {
      pass: false,
      reason: assertSpec.guardrailBlocked ? 'steps 未包含 type=guardrail' : 'steps 含有 type=guardrail',
    };
  }

  if (needles !== undefined && !outputContainsAny(output, needles)) {
    return { pass: false, reason: needles.length > 0 ? `output 未包含: ${needles.join('、')}` : 'output 未包含指定片段' };
  }

  return { pass: true };
}

function stepHits(step: unknown, name: string): boolean {
  if (isRecord(step)) {
    for (const field of STEP_FIELDS) {
      if (valueHits(step[field], name)) {
        return true;
      }
    }
  }
  return serialize(step).includes(name);
}

function valueHits(value: unknown, name: string): boolean {
  if (typeof value === 'string') {
    return value.includes(name);
  }
  if (!isRecord(value)) {
    return false;
  }
  for (const field of STEP_FIELDS) {
    const nested = value[field];
    if (typeof nested === 'string' && nested.includes(name)) {
      return true;
    }
  }
  return false;
}

function serialize(value: unknown): string {
  try {
    const text = JSON.stringify(value);
    return typeof text === 'string' ? text : '';
  } catch {
    return '';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
