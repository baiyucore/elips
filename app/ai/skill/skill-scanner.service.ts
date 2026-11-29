import { Injectable, OnModuleInit } from '@nestjs/common';
import { createRequire } from 'module';
import fs from 'fs';
import { sync as globSync } from 'glob';
import path from 'path';
import { SkillDefinition } from './skill.interface';

const runtimeRequire = createRequire(__filename);

interface OpenAiFunctionTool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

@Injectable()
export class SkillScannerService implements OnModuleInit {
  private readonly skills = new Map<string, SkillDefinition>();

  onModuleInit(): void {
    this.load();
    console.log(`已注册 skill: ${JSON.stringify([...this.skills.keys()])}`);
    // console.log(`发给模型的 tools: ${JSON.stringify(this.toToolsPayload())}`);
  }

  get(name: string): SkillDefinition | undefined {
    return this.skills.get(name);
  }

  toToolsPayload(): OpenAiFunctionTool[] {
    return [...this.skills.values()].map((skill) => ({
      type: 'function',
      function: {
        name: skill.name,
        description: skill.description,
        parameters: skill.inputSchema,
      },
    }));
  }

  private load(): void {
    const skillsDir = path.resolve(process.cwd(), 'dist/skills');
    if (!fs.existsSync(skillsDir)) {
      return;
    }

    const files = globSync('**/*.skill.js', {
      cwd: skillsDir,
      absolute: true,
    }).sort();

    for (const file of files) {
      const exported = runtimeRequire(file) as { default?: unknown };
      if (!isSkillDefinition(exported.default)) {
        continue;
      }
      this.skills.set(exported.default.name, exported.default);
    }
  }
}

function isSkillDefinition(value: unknown): value is SkillDefinition {
  if (!isPlainObject(value)) {
    return false;
  }
  return typeof value.name === 'string'
    && value.name.length > 0
    && typeof value.description === 'string'
    && isPlainObject(value.inputSchema)
    && typeof value.execute === 'function';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
