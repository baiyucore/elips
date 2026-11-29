import { Injectable } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { EmbeddingProvider } from './embedding.interface';
import { resolveEmbeddingProvider } from './internal/load-embedding-config';

@Injectable()
export class EmbeddingGateway implements EmbeddingProvider {
  constructor(private readonly configService: ConfigService) {}

  embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return Promise.resolve([]);
    }
    return resolveEmbeddingProvider(this.configService).embed(texts);
  }
}
