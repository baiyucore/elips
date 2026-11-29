import { Inject, Injectable } from '@nestjs/common';
import { Step } from '../runtime/runtime.types';
import { TRACE_STORE, TraceRun, TraceStore } from '../store/store.interface';

@Injectable()
export class TraceService {
  constructor(@Inject(TRACE_STORE) private readonly store: TraceStore) {}

  async createRun(run: TraceRun): Promise<void> {
    await this.store.save(run);
  }

  async addStep(runId: string, step: Step): Promise<void> {
    const current = await this.store.load(runId);
    if (!current) {
      return;
    }
    const output = step.type === 'final' && typeof step.content === 'string'
      ? step.content
      : current.output;
    await this.store.save({
      ...current,
      output,
      steps: [...current.steps, step],
    });
  }

  load(runId: string): Promise<TraceRun | undefined> {
    return this.store.load(runId);
  }
}
