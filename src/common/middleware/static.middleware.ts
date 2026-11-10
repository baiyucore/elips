import { INestApplication } from '@nestjs/common';
import { createRequire } from 'module';
import path from 'path';

const express = createRequire(__filename)('express') as {
  static(
    root: string,
    options: { fallthrough: boolean; redirect: boolean },
  ): (...args: unknown[]) => void;
};

interface HttpApp {
  use(handler: (...args: unknown[]) => void): void;
}

const staticOptions = { fallthrough: true, redirect: false };

/**
 * 对照 app/middleware.js 里的两行 koa-static。
 * 挂在站点根，找不到文件就 next()。
 */
export function applyStaticAssets(app: INestApplication): void {
  const httpApp = app.getHttpAdapter().getInstance() as HttpApp;
  httpApp.use(express.static(path.resolve(__dirname, '../../../app/public'), staticOptions));
  httpApp.use(express.static(path.resolve(process.cwd(), 'app/public'), staticOptions));
}
