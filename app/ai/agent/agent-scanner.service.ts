import { Injectable, OnModuleInit } from '@nestjs/common';
import { createRequire } from 'module';
import fs from 'fs';
import { sync as globSync } from 'glob';
import path from 'path';
import { AgentDefinition } from './agent.interface';

const runtimeRequire = createRequire(__filename);
const SCRIPT_EXT = new Set(['.js', '.cjs', '.mjs']);
const TEXT_EXT = new Set(['.md', '.txt']);

@Injectable()
export class AgentScannerService implements OnModuleInit {
  private readonly agents = new Map<string, AgentDefinition>();

  onModuleInit(): void {
    this.load();
  }

  get(name: string): AgentDefinition | undefined {
    return this.agents.get(name);
  }

  list(): AgentDefinition[] {
    return [...this.agents.values()];
  }

  private load(): void {
    const agentsDir = path.resolve(process.cwd(), 'dist/agents');
    if (!fs.existsSync(agentsDir)) {
      return;
    }

    const files = globSync('**/*.agent.js', {
      cwd: agentsDir,
      absolute: true,
    }).sort();

    for (const file of files) {
      const exported = runtimeRequire(file) as { default?: unknown };
      if (!isAgentDefinition(exported.default)) {
        continue;
      }
      const agent = applyPromptFile(exported.default, file);
      this.agents.set(agent.name, agent);
    }
  }
}

function applyPromptFile(agent: AgentDefinition, agentFile: string): AgentDefinition {
  const definition: AgentDefinition = {
    name: agent.name,
    skills: [...agent.skills],
    tools: [...agent.tools],
  };
  if (agent.model !== undefined) {
    definition.model = agent.model;
  }
  if (agent.prompt !== undefined) {
    definition.prompt = agent.prompt;
  }
  if (agent.promptFile !== undefined) {
    definition.promptFile = agent.promptFile;
  }
  if (typeof agent.promptFile === 'string' && agent.promptFile.length > 0) {
    const prompt = readPromptFile(agent.promptFile, agentFile);
    if (typeof prompt === 'string') {
      definition.prompt = prompt;
    }
  }
  return definition;
}

function readPromptFile(promptFile: string, agentFile: string): string | undefined {
  const file = findPromptFile(promptFile, agentFile);
  if (!file) {
    return undefined;
  }
  try {
    if (SCRIPT_EXT.has(path.extname(file))) {
      return readPromptExport(runtimeRequire(file));
    }
    return fs.readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
}

function findPromptFile(promptFile: string, agentFile: string): string | undefined {
  const bases = [
    path.dirname(agentFile),
    process.cwd(),
    path.resolve(process.cwd(), 'dist/prompts'),
  ];
  for (const candidate of promptCandidates(promptFile)) {
    if (path.isAbsolute(candidate) && isFile(candidate)) {
      return candidate;
    }
    for (const base of bases) {
      const full = path.resolve(base, candidate);
      if (isFile(full)) {
        return full;
      }
    }
  }
  return undefined;
}

function promptCandidates(promptFile: string): string[] {
  const candidates = [promptFile];
  const ext = path.extname(promptFile);
  if (!SCRIPT_EXT.has(ext) && !TEXT_EXT.has(ext)) {
    candidates.push(`${promptFile}.js`);
  }
  if (!ext) {
    candidates.push(`${promptFile}.prompt.js`);
  }
  return candidates;
}

function readPromptExport(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value;
  }
  if (!isPlainObject(value)) {
    return undefined;
  }
  if (typeof value.default === 'string') {
    return value.default;
  }
  for (const item of Object.values(value)) {
    if (typeof item === 'string') {
      return item;
    }
  }
  return undefined;
}

function isFile(file: string): boolean {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

function isAgentDefinition(value: unknown): value is AgentDefinition {
  if (!isPlainObject(value)) {
    return false;
  }
  if (typeof value.name !== 'string' || value.name.length === 0) {
    return false;
  }
  if (!isStringArray(value.skills) || !isStringArray(value.tools)) {
    return false;
  }
  if (value.prompt !== undefined && typeof value.prompt !== 'string') {
    return false;
  }
  if (value.promptFile !== undefined && typeof value.promptFile !== 'string') {
    return false;
  }
  if (value.model !== undefined && typeof value.model !== 'string') {
    return false;
  }
  return typeof value.execute !== 'function';
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
