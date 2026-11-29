import { Injectable } from '@nestjs/common';
import { SkillScannerService } from '../skill/skill-scanner.service';
import { ToolRegistryService } from '../tool/tool-registry.service';
import { ToolSource } from '../tool/tool.interface';

export interface ExecutionResult {
  kind: 'skill' | 'tool' | 'unknown';
  name: string;
  output: unknown;
  source?: ToolSource;
}

@Injectable()
export class ExecutorService {
  constructor(
    private readonly skillScanner: SkillScannerService,
    private readonly toolRegistry: ToolRegistryService,
  ) {}

  async execute(name: string, input: unknown): Promise<ExecutionResult> {
    const skill = this.skillScanner.get(name);
    if (skill) {
      try {
        return { kind: 'skill', name, output: await skill.execute(input, {}) };
      } catch (error) {
        return { kind: 'skill', name, output: executionError(name, error) };
      }
    }

    const tool = this.toolRegistry.get(name);
    if (tool) {
      const source = tool.source;
      try {
        return { kind: 'tool', name, output: await tool.execute(input), source };
      } catch (error) {
        return { kind: 'tool', name, output: executionError(name, error), source };
      }
    }

    return {
      kind: 'unknown',
      name,
      output: {
        ok: false,
        error: 'unknown_tool',
        name,
        message: `未知 tool/skill: ${name}`,
      },
    };
  }
}

function executionError(name: string, error: unknown): { ok: false; error: string; name: string; message: string } {
  return {
    ok: false,
    error: 'execution_failed',
    name,
    message: error instanceof Error ? error.message : '执行失败',
  };
}
