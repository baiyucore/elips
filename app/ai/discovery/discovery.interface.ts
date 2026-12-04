import type { AiContribution } from '../registry/registry.interface';
export interface AiDiscovery { discover(directory: string): Promise<AiContribution[]> }
