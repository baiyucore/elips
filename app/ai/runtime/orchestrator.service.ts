import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { AgentScannerService } from '../agent/agent-scanner.service';
import { AgentDefinition } from '../agent/agent.interface';
import { GuardrailService } from '../guardrail/guardrail.service';
import { LlmMessage } from '../llm/llm.interface';
import { CheckpointService } from '../memory/checkpoint.service';
import { ThreadService } from '../memory/thread.service';
import { SkillScannerService } from '../skill/skill-scanner.service';
import { MemoryEntry } from '../store/store.interface';
import { ToolRegistryService } from '../tool/tool-registry.service';
import { TraceService } from '../trace/trace.service';
import { ExecutorService } from './executor.service';
import { PlannerService } from './planner.service';
import { MAX_ITERATIONS, RunHooks, RunResult, Step } from './runtime.types';

export class AgentNotFoundError extends Error {
  constructor(name: string) {
    super(`agent 不存在: ${name}`);
    this.name = 'AgentNotFoundError';
  }
}

@Injectable()
export class OrchestratorService {
  constructor(
    private readonly agentScanner: AgentScannerService,
    private readonly skillScanner: SkillScannerService,
    private readonly toolRegistry: ToolRegistryService,
    private readonly planner: PlannerService,
    private readonly executor: ExecutorService,
    private readonly trace: TraceService,
    private readonly thread: ThreadService,
    private readonly checkpoint: CheckpointService,
    private readonly guardrail: GuardrailService,
  ) {}

  async run(agentName: string, input: string, threadId?: string, hooks?: RunHooks): Promise<RunResult> {
    const agent = this.agentScanner.get(agentName);
    if (!agent) {
      throw new AgentNotFoundError(agentName);
    }

    const resolvedThreadId = this.thread.ensureThread(threadId);
    const verdict = this.guardrail.check(input);
    if (!verdict.safe) {
      return this.refuse(agent.name, input, resolvedThreadId, verdict.reason, hooks);
    }

    const loaded = await this.checkpoint.load(resolvedThreadId);
    const history = this.thread.truncate(loaded?.messages ?? []);
    const context = this.thread.buildContextMessages({
      threadId: resolvedThreadId,
      messages: history,
      updatedAt: loaded?.updatedAt ?? Date.now(),
    });

    const messages: LlmMessage[] = [];
    if (typeof agent.prompt === 'string' && agent.prompt.length > 0) {
      messages.push({ role: 'system', content: agent.prompt });
    }
    messages.push(...context);
    messages.push({ role: 'user', content: input });

    const runId = randomUUID();
    const steps: Step[] = [];
    try {
      await this.trace.createRun({
        runId,
        agent: agent.name,
        input,
        output: '',
        steps: [],
      });
    } catch (error) {
      console.error('trace createRun failed', error);
    }

    const tools = toolsFor(agent, this.skillScanner, this.toolRegistry);
    for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration += 1) {
      const plan = await this.planner.plan(messages, tools, agent.model);
      messages.push(plan.response);

      if (plan.action.type === 'final') {
        const output = plan.action.content;
        if (output) {
          hooks?.onDelta?.(output);
        }
        await this.record(runId, steps, {
          type: 'final',
          iteration,
          content: output,
        }, hooks);
        await this.persistTurn(resolvedThreadId, history, input, output);
        return { runId, output, steps, threadId: resolvedThreadId };
      }

      const toolCallId = plan.toolCallId ?? `call_${randomUUID()}`;
      await this.record(runId, steps, {
        type: 'plan',
        iteration,
        name: plan.action.name,
        input: plan.action.input,
        content: plan.response.content,
        toolCallId,
      }, hooks);

      const executed = await this.executor.execute(plan.action.name, plan.action.input);
      if (executed.kind === 'skill' || executed.kind === 'tool') {
        const step: Step = {
          type: executed.kind,
          iteration,
          name: executed.name,
          input: plan.action.input,
          output: executed.output,
          toolCallId,
        };
        if (executed.kind === 'tool' && executed.source) {
          step.source = executed.source;
        }
        await this.record(runId, steps, step, hooks);
      }

      messages.push({
        role: 'tool',
        content: toolContent(executed.output),
        tool_call_id: toolCallId,
      });
      await this.record(runId, steps, {
        type: 'observe',
        iteration,
        name: executed.name,
        output: executed.output,
        toolCallId,
      }, hooks);
    }

    const output = '已达到最大轮次';
    await this.record(runId, steps, {
      type: 'final',
      iteration: MAX_ITERATIONS,
      content: output,
    }, hooks);
    await this.persistTurn(resolvedThreadId, history, input, output);
    return { runId, output, steps, threadId: resolvedThreadId };
  }

  private async persistTurn(threadId: string, history: MemoryEntry[], user: string, assistant: string): Promise<void> {
    const appended = this.thread.appendTurn(
      { threadId, messages: history, updatedAt: Date.now() },
      user,
      assistant,
    );
    await this.checkpoint.save({
      threadId: appended.threadId,
      messages: this.thread.truncate(appended.messages),
      updatedAt: appended.updatedAt,
    });
  }

  private async refuse(
    agentName: string,
    input: string,
    threadId: string,
    reason: string | undefined,
    hooks?: RunHooks,
  ): Promise<RunResult> {
    const runId = randomUUID();
    const output = reason && reason.length > 0 ? reason : '请求已被拦截';
    const steps: Step[] = [];
    try {
      await this.trace.createRun({
        runId,
        agent: agentName,
        input,
        output,
        steps: [],
      });
    } catch (error) {
      console.error('trace createRun failed', error);
    }
    await this.record(runId, steps, {
      type: 'guardrail',
      iteration: 0,
      input,
      output,
      content: output,
    }, hooks);
    return { runId, output, steps, threadId };
  }

  private async record(runId: string, steps: Step[], step: Step, hooks?: RunHooks): Promise<void> {
    steps.push(step);
    hooks?.onStep?.(step);
    try {
      await this.trace.addStep(runId, step);
    } catch (error) {
      console.error('trace addStep failed', error);
    }
  }
}

function toolsFor(
  agent: AgentDefinition,
  skillScanner: SkillScannerService,
  toolRegistry: ToolRegistryService,
): unknown[] {
  const schemas: unknown[] = [];
  const seen = new Set<string>();
  for (const name of agent.skills) {
    const skill = skillScanner.get(name);
    if (!skill || seen.has(skill.name)) {
      continue;
    }
    seen.add(skill.name);
    schemas.push(functionTool(skill.name, skill.description, skill.inputSchema));
  }
  for (const name of agent.tools) {
    const tool = toolRegistry.get(name);
    if (!tool || seen.has(tool.name)) {
      continue;
    }
    seen.add(tool.name);
    schemas.push(functionTool(tool.name, tool.description, tool.inputSchema));
  }
  return schemas;
}

function functionTool(name: string, description: string, parameters: Record<string, unknown>): unknown {
  return {
    type: 'function',
    function: {
      name,
      description,
      parameters,
    },
  };
}

function toolContent(payload: unknown): string {
  if (typeof payload === 'string') {
    return payload;
  }
  if (payload === undefined) {
    return '';
  }
  try {
    return JSON.stringify(payload) ?? '';
  } catch {
    return String(payload);
  }
}
