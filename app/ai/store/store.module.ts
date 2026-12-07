import { Module } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { TRACE_STORE } from './store.interface';
import { resolveTraceStorePath } from './internal/load-store-config';
import { FileTraceStore } from './reference/file-trace.store';
@Module({
  providers: [{ provide: TRACE_STORE, useFactory: (config: ConfigService) => new FileTraceStore(resolveTraceStorePath(config)), inject: [ConfigService] }],
  exports: [TRACE_STORE],
})
export class StoreModule {}
