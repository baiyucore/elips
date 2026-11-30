import { Module } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { resolveMemoryPath } from '../memory/internal/load-memory-config';
import { resolveTraceStorePath, resolveVectorStorePath } from './internal/load-store-config';
import { FileMemoryStore } from './reference/file-memory.store';
import { FileTraceStore } from './reference/file-trace.store';
import { FileVectorStore } from './reference/file-vector.store';
import { MEMORY_STORE, TRACE_STORE, VECTOR_STORE } from './store.interface';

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
    {
      provide: MEMORY_STORE,
      useFactory: (configService: ConfigService) => new FileMemoryStore(resolveMemoryPath(configService)),
      inject: [ConfigService],
    },
  ],
  exports: [TRACE_STORE, VECTOR_STORE, MEMORY_STORE],
})
export class StoreModule {}
