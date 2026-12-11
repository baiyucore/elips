import { Module } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { TRACE_STORE, VECTOR_STORE } from './store.interface';
import { resolveTraceStorePath, resolveVectorStorePath } from './internal/load-store-config';
import { FileTraceStore } from './reference/file-trace.store';
import { FileVectorStore } from './reference/file-vector.store';
@Module({
  providers: [
    { provide: TRACE_STORE, useFactory: (config: ConfigService) => new FileTraceStore(resolveTraceStorePath(config)), inject: [ConfigService] },
    { provide: VECTOR_STORE, useFactory: (config: ConfigService) => {
      let store: FileVectorStore | undefined;
      const getStore = () => store ??= new FileVectorStore(resolveVectorStorePath(config));
      return { upsert: (...args: Parameters<FileVectorStore['upsert']>) => getStore().upsert(...args), query: (...args: Parameters<FileVectorStore['query']>) => getStore().query(...args) };
    }, inject: [ConfigService] },
  ],
  exports: [TRACE_STORE, VECTOR_STORE],
})
export class StoreModule {}
