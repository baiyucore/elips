import { Module } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { resolveTraceStorePath, resolveVectorStorePath } from './internal/load-store-config';
import { FileTraceStore } from './reference/file-trace.store';
import { FileVectorStore } from './reference/file-vector.store';
import { MemoryStoreReference } from './reference/memory-store.reference';
import { TRACE_STORE, VECTOR_STORE } from './store.interface';

@Module({
  providers: [
    {
      provide: TRACE_STORE,
      useFactory: (configService: ConfigService) => new FileTraceStore(resolveTraceStorePath(configService)),
      inject: [ConfigService],
    },
    {
      provide: VECTOR_STORE,
      useFactory: (configService: ConfigService) => new FileVectorStore(resolveVectorStorePath(configService)),
      inject: [ConfigService],
    },
    MemoryStoreReference,
  ],
  exports: [TRACE_STORE, VECTOR_STORE, MemoryStoreReference],
})
export class StoreModule {}
