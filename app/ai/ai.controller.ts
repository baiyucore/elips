import { Body, Controller, Get, Param, Post, Res } from '@nestjs/common';
import { IsArray, IsOptional, IsString } from 'class-validator';
import { BaseController } from '../common/base/base.controller';
import { AgentScannerService } from './agent/agent-scanner.service';
import { LlmGateway } from './llm/llm.gateway';
import { LlmMessage } from './llm/llm.interface';
import { SkillScannerService } from './skill/skill-scanner.service';
import { ToolRegistryService } from './tool/tool-registry.service';

class ChatDto {
  @IsOptional()
  @IsArray()
  messages?: unknown[];

  @IsOptional()
  @IsString()
  message?: string;

  @IsOptional()
  @IsString()
  model?: string;

  @IsOptional()
  @IsArray()
  tools?: unknown[];
}

interface SseResponse {
  headersSent: boolean;
  setHeader(name: string, value: string): void;
  status(code: number): SseResponse;
  json(body: unknown): void;
  write(chunk: string): boolean;
  end(): void;
  flush?: () => void;
}

@Controller('api/ai')
export class AiController extends BaseController {
  constructor(
    private readonly llmGateway: LlmGateway,
    private readonly skillScanner: SkillScannerService,
    private readonly toolRegistry: ToolRegistryService,
    private readonly agentScanner: AgentScannerService,
  ) {
    super();
  }

  @Post('chat')
  async chat(@Body() body: ChatDto) {
    const messages = normalizeChatMessages(body);
    if (!messages) {
      return this.fail("request validate fail: data should have required property 'messages'", 442);
    }
    try {
      const message = await this.llmGateway.chat(messages, {
        model: body.model,
        tools: body.tools,
      });
      return this.success(message);
    } catch (error) {
      return this.fail(errorText(error), 50000);
    }
  }

  @Post('chat/stream')
  async chatStream(@Body() body: ChatDto, @Res() res: SseResponse): Promise<void> {
    const messages = normalizeChatMessages(body);
    if (!messages) {
      res.status(200).json(this.fail("request validate fail: data should have required property 'messages'", 442));
      return;
    }
    let content = '';
    try {
      const iterable = this.llmGateway.stream(messages, {
        model: body.model,
        tools: body.tools,
        stream: true,
      });
      const iterator = iterable[Symbol.asyncIterator]();
      const first = await iterator.next();
      beginSse(res);
      if (!first.done) {
        content += first.value;
        writeData(res, { content: first.value });
      }
      while (true) {
        const next = await iterator.next();
        if (next.done) {
          break;
        }
        content += next.value;
        writeData(res, { content: next.value });
      }
      writeData(res, this.success({ role: 'assistant', content }), 'done');
      res.end();
    } catch (error) {
      const message = errorText(error);
      if (!res.headersSent) {
        res.status(200).json(this.fail(message, 50000));
        return;
      }
      writeData(res, this.fail(message, 50000), 'done');
      res.end();
    }
  }

  @Get('tool/list')
  listTools() {
    return this.success(this.toolRegistry.list());
  }

  @Get('agent/list')
  listAgents() {
    return this.success(this.agentScanner.list());
  }

  @Post('skill/:name/invoke')
  async invoke(@Param('name') name: string, @Body() body: unknown) {
    const skill = this.skillScanner.get(name);
    if (!skill) {
      return this.fail('skill 不存在', 40401);
    }
    try {
      return this.success(await skill.execute(body, {}));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'skill 执行失败';
      return this.fail(message, 50000);
    }
  }
}

function normalizeChatMessages(body: ChatDto): LlmMessage[] | undefined {
  if (Array.isArray(body.messages) && body.messages.length > 0) {
    return body.messages.map((item) => {
      if (typeof item === 'string') {
        return { role: 'user', content: item };
      }
      if (typeof item !== 'object' || item === null) {
        return { role: 'user', content: String(item) };
      }
      const record = item as Record<string, unknown>;
      const content =
        typeof record.content === 'string'
          ? record.content
          : typeof record.message === 'string'
            ? record.message
            : '';
      const role = isLlmRole(record.role) ? record.role : 'user';
      return { role, content };
    });
  }
  if (typeof body.message === 'string' && body.message.length > 0) {
    return [{ role: 'user', content: body.message }];
  }
  return undefined;
}

function isLlmRole(value: unknown): value is LlmMessage['role'] {
  return value === 'system' || value === 'user' || value === 'assistant' || value === 'tool';
}

function beginSse(res: SseResponse): void {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
}

function writeData(res: SseResponse, data: unknown, event?: string): void {
  if (event) {
    res.write(`event: ${event}\n`);
  }
  res.write(`data: ${JSON.stringify(data)}\n\n`);
  res.flush?.();
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'LLM 请求失败';
}
