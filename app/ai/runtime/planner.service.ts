import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { LlmGateway } from '../llm/llm.gateway';
import { LlmMessage, LlmToolCall } from '../llm/llm.interface';
import { PlanAction, PlanResult } from './runtime.types';

@Injectable()
export class PlannerService {
  constructor(private readonly llmGateway: LlmGateway) {}

  async plan(messages: LlmMessage[], tools: unknown[], model?: string): Promise<PlanResult> {
    const response = await this.llmGateway.chat(messages, {
      ...(model ? { model } : {}),
      ...(tools.length > 0 ? { tools } : {}),
    });
    return interpret(response);
  }
}

function interpret(response: LlmMessage): PlanResult {
  const toolCall = response.tool_calls?.[0];
  if (toolCall) {
    const parsed = parseArguments(toolCall.function.arguments);
    if (parsed.ok) {
      return {
        action: { type: 'call', name: toolCall.function.name, input: parsed.value },
        response: assistantForCall(response, toolCall, toolCall.function.name, parsed.value, toolCall.id),
        toolCallId: toolCall.id,
      };
    }
  }

  const fromPrompt = parsePromptJson(response.content);
  if (fromPrompt?.type === 'call') {
    const toolCallId = toolCall?.id ?? `call_${randomUUID()}`;
    return {
      action: fromPrompt,
      response: assistantForCall(response, undefined, fromPrompt.name, fromPrompt.input, toolCallId),
      toolCallId,
    };
  }
  if (fromPrompt?.type === 'final') {
    return { action: fromPrompt, response };
  }
  return {
    action: { type: 'final', content: response.content },
    response,
  };
}

function parseArguments(raw: string): { ok: true; value: unknown } | { ok: false } {
  const text = raw.trim();
  if (!text) {
    return { ok: true, value: {} };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

function parsePromptJson(content: string): PlanAction | undefined {
  const json = extractJsonObject(content);
  if (!json) {
    return undefined;
  }
  const action = typeof json.action === 'string' ? json.action : undefined;
  if (action === 'final') {
    const text = typeof json.content === 'string' ? json.content : content;
    return { type: 'final', content: text };
  }
  const name = typeof json.name === 'string' ? json.name : '';
  const callAction = action === 'call' || action === 'tool' || action === 'skill';
  const impliedCall = !action && name.length > 0 && (json.input !== undefined || json.arguments !== undefined);
  if ((callAction || impliedCall) && name.length > 0) {
    const input = json.input !== undefined ? json.input : json.arguments;
    return { type: 'call', name, input: input ?? {} };
  }
  return undefined;
}

function extractJsonObject(content: string): Record<string, unknown> | undefined {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = (fenced?.[1] ?? content).trim();
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) {
    return undefined;
  }
  try {
    const value = JSON.parse(source.slice(start, end + 1)) as unknown;
    return isPlainObject(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

function assistantForCall(
  response: LlmMessage,
  call: LlmToolCall | undefined,
  name: string,
  input: unknown,
  toolCallId: string,
): LlmMessage {
  if (call && response.tool_calls?.length === 1 && response.tool_calls[0]?.id === call.id) {
    return response;
  }
  const kept = call && response.tool_calls?.find((item) => item.id === call.id);
  return {
    role: 'assistant',
    content: response.content,
    tool_calls: [
      kept ?? {
        id: toolCallId,
        type: 'function',
        function: {
          name,
          arguments: JSON.stringify(input ?? {}),
        },
      },
    ],
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
