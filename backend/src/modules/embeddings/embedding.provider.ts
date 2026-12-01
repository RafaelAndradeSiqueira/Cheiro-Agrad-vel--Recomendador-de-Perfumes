import { Inject, Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { AppConfig } from '../../config/app-config';
import { OPENROUTER_CLIENT } from '../../infra/openrouter/openrouter.module';

export interface EmbeddingProvider {
  readonly model: string;
  readonly dimensions: number;
  isConfigured(): boolean;
  embed(texts: string[]): Promise<number[][]>;
}

export const EMBEDDING_PROVIDER = Symbol('EMBEDDING_PROVIDER');

export class EmbeddingUnavailableError extends Error {}

@Injectable()
export class OpenRouterEmbeddingProvider implements EmbeddingProvider {
  readonly model: string;
  readonly dimensions: number;

  constructor(
    private readonly config: AppConfig,
    @Inject(OPENROUTER_CLIENT) private readonly client: OpenAI,
  ) {
    this.model = config.env.OPENROUTER_EMBEDDING_MODEL;
    this.dimensions = config.env.EMBEDDING_DIMENSIONS;
  }

  isConfigured(): boolean {
    return this.config.hasOpenRouterKey;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (!this.isConfigured()) {
      throw new EmbeddingUnavailableError(
        'OPENROUTER_API_KEY não configurada: não é possível gerar embeddings.',
      );
    }
    const response = await this.client.embeddings.create({
      model: this.model,
      input: texts,
      dimensions: this.dimensions,
      encoding_format: 'float',
    });
    const vectors = [...response.data]
      .sort((a, b) => a.index - b.index)
      .map((item) => item.embedding as number[]);
    if (vectors.length !== texts.length) {
      throw new EmbeddingUnavailableError(
        `Esperados ${texts.length} vetores, recebidos ${vectors.length}.`,
      );
    }
    for (const vector of vectors) {
      if (vector.length !== this.dimensions) {
        throw new EmbeddingUnavailableError(
          `O modelo ${this.model} retornou ${vector.length} dimensões (esperado: ${this.dimensions}).`,
        );
      }
    }
    return vectors;
  }
}
