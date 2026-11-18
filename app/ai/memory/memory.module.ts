import { Module } from '@nestjs/common';
import { CheckpointService } from './checkpoint.service';
import { ThreadService } from './thread.service';

@Module({
  providers: [ThreadService, CheckpointService],
  exports: [ThreadService, CheckpointService],
})
export class MemoryModule {}
