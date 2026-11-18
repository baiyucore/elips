import { Inject, Injectable } from '@nestjs/common';
import { createRequire } from 'module';
import path from 'path';
import { BOOTSTRAP_OPTIONS, BootstrapOptions } from './bootstrap-options';

const runtimeRequire = createRequire(__filename);

type ConfigMap = Record<string, unknown>;

function loadOptional(filePath: string, label: string): ConfigMap {
  try {
    return runtimeRequire(filePath);
  } catch {
    console.log(label);
    return {};
  }
}

function isPlainObject(value: unknown): value is ConfigMap {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function deepMerge(base: ConfigMap, overlay: ConfigMap): ConfigMap {
  const merged: ConfigMap = {};
  const keys = new Set([...Object.keys(base), ...Object.keys(overlay)]);
  for (const key of keys) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }
    const overlayHas = Object.prototype.hasOwnProperty.call(overlay, key);
    if (!overlayHas) {
      merged[key] = base[key];
      continue;
    }
    const baseValue = base[key];
    const overlayValue = overlay[key];
    if (isPlainObject(baseValue) && isPlainObject(overlayValue)) {
      merged[key] = deepMerge(baseValue, overlayValue);
      continue;
    }
    merged[key] = overlayValue;
  }
  return merged;
}

function mergeConfig(options: BootstrapOptions): ConfigMap {
  const frameworkDefault = runtimeRequire(
    path.resolve(__dirname, '../../config/config.default.js'),
  ) as ConfigMap;
  const businessConfigDir = path.resolve(process.cwd(), 'config');
  const businessDefault = loadOptional(
    path.join(businessConfigDir, 'config.default.js'),
    '[exception] default.config file exception',
  );

  let envFile: string | undefined;
  if (process.env._ENV === 'local') {
    envFile = 'config.local.js';
  } else if (process.env._ENV === 'beta') {
    envFile = 'config.beta.js';
  } else if (process.env._ENV === 'production') {
    envFile = 'config.prod.js';
  }

  const envOverlay = envFile
    ? loadOptional(
        path.join(businessConfigDir, envFile),
        '[exception] env.config file exception',
      )
    : {};

  const merged = deepMerge(deepMerge(frameworkDefault, businessDefault), envOverlay);
  if (options.name !== undefined) {
    merged.name = options.name;
  }
  if (options.homePage !== undefined) {
    merged.homePage = options.homePage;
  }
  return merged;
}

@Injectable()
export class ConfigService {
  private readonly config: ConfigMap;
  private readonly bootstrapOptions: BootstrapOptions;

  constructor(@Inject(BOOTSTRAP_OPTIONS) options: BootstrapOptions) {
    this.bootstrapOptions = options ?? {};
    this.config = mergeConfig(this.bootstrapOptions);
  }

  getBootstrapOptions(): BootstrapOptions {
    return this.bootstrapOptions;
  }

  get(key: string): unknown {
    if (Object.prototype.hasOwnProperty.call(this.config, key) || !key.includes('.')) {
      return this.config[key];
    }

    let current: unknown = this.config;
    for (const part of key.split('.')) {
      if (typeof current !== 'object' || current === null) {
        return undefined;
      }
      current = (current as Record<string, unknown>)[part];
    }
    return current;
  }

  isLocal(): boolean {
    return process.env._ENV === 'local';
  }

  isBeta(): boolean {
    return process.env._ENV === 'beta';
  }

  isProduction(): boolean {
    return process.env._ENV === 'production';
  }
}
