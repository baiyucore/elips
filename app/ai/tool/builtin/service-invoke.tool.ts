import { ModuleRef } from '@nestjs/core';
import { BuiltinToolFactory } from '../tool.interface';

interface ServiceInvokeInput {
  service: string;
  method: string;
  args?: unknown[];
}

interface ProviderWrapper {
  name?: unknown;
  token?: unknown;
  metatype?: { name?: string } | null;
  instance?: unknown;
}

interface NestModuleRecord {
  providers: ReadonlyMap<unknown, ProviderWrapper>;
}

interface ModuleRefContainer {
  container: {
    getModules(): ReadonlyMap<unknown, NestModuleRecord>;
  };
}

const serviceInvokeTool: BuiltinToolFactory = (deps) => ({
  name: 'service-invoke',
  description: '调用已注册 Service 的方法',
  inputSchema: {
    type: 'object',
    properties: {
      service: { type: 'string' },
      method: { type: 'string' },
      args: { type: 'array' },
    },
    required: ['service', 'method'],
  },
  source: 'builtin',
  async execute(input: unknown): Promise<unknown> {
    const parsed = parseInput(input);
    const target = resolveService(deps.moduleRef, parsed.service);
    const method = readMethod(target, parsed.method);
    if (!method) {
      throw new Error(`method 不存在: ${parsed.method}`);
    }
    return method.apply(target, parsed.args ?? []);
  },
});

export default serviceInvokeTool;

function parseInput(input: unknown): ServiceInvokeInput {
  if (!isPlainObject(input)) {
    throw new Error('service、method 不能为空');
  }
  const { service, method, args } = input;
  if (!isNonEmptyString(service) || !isNonEmptyString(method)) {
    throw new Error('service、method 不能为空');
  }
  if (args !== undefined && !Array.isArray(args)) {
    throw new Error('args 必须是数组');
  }
  return { service, method, args };
}

function resolveService(moduleRef: ModuleRef, serviceName: string): Record<string, unknown> {
  const byToken = lookupByToken(moduleRef, serviceName);
  if (byToken) {
    return byToken;
  }
  const byName = lookupByClassName(moduleRef, serviceName);
  if (!byName) {
    throw new Error(`service 不存在: ${serviceName}`);
  }
  return byName;
}

function lookupByToken(moduleRef: ModuleRef, serviceName: string): Record<string, unknown> | undefined {
  try {
    return asRecord(moduleRef.get(serviceName, { strict: false }));
  } catch (error) {
    if (isUnknownElement(error)) {
      return undefined;
    }
    throw error;
  }
}

function lookupByClassName(moduleRef: ModuleRef, serviceName: string): Record<string, unknown> | undefined {
  const modules = (moduleRef as unknown as ModuleRefContainer).container.getModules();
  for (const nestModule of modules.values()) {
    for (const wrapper of nestModule.providers.values()) {
      if (!wrapperMatches(wrapper, serviceName)) {
        continue;
      }
      const instance = asRecord(wrapper.instance);
      if (instance) {
        return instance;
      }
    }
  }
  return undefined;
}

function wrapperMatches(wrapper: ProviderWrapper, serviceName: string): boolean {
  if (wrapper.token === serviceName || wrapper.name === serviceName) {
    return true;
  }
  return wrapper.metatype?.name === serviceName;
}

function readMethod(
  target: Record<string, unknown>,
  methodName: string,
): ((...args: unknown[]) => unknown) | undefined {
  const method = target[methodName];
  if (typeof method !== 'function') {
    return undefined;
  }
  return method as (...args: unknown[]) => unknown;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}

function isUnknownElement(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && error.constructor.name === 'UnknownElementException';
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
