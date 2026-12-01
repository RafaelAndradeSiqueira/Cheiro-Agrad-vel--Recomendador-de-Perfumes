import { Inject, Injectable, Logger } from '@nestjs/common';
import { setTimeout as sleep } from 'node:timers/promises';
import { sha256 } from '../../common/utils/text';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { PerfumeFactsRepository } from '../catalog/perfume-facts';
import { buildPerfumeDocument, DOCUMENT_TEMPLATE_VERSION } from './document.builder';
import { EMBEDDING_PROVIDER, EmbeddingUnavailableError } from './embedding.provider';
import type { EmbeddingProvider } from './embedding.provider';
import { EmbeddingRepository } from './embedding.repository';

const BATCH_SIZE = 128;
const MAX_ATTEMPTS = 4;

const statusOf = (error: unknown): number | undefined => (error as { status?: number })?.status;
const isRetryable = (error: unknown): boolean => {
  const status = statusOf(error);
  return status === undefined || status === 408 || status === 429 || status >= 500;
};

export interface SyncReport {
  model: string;
  templateVersion: string;
  total: number;
  embedded: number;
  upToDate: number;
  failed: number;
  durationMs: number;
}

export interface EmbeddingStatus {
  model: string;
  dimensions: number;
  templateVersion: string;
  perfumes: number;
  embedded: number;
  coverage: number;
  configured: boolean;
}

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly facts: PerfumeFactsRepository,
    private readonly repository: EmbeddingRepository,
    @Inject(EMBEDDING_PROVIDER) private readonly provider: EmbeddingProvider,
  ) {}

  get activeModel(): string {
    return this.provider.model;
  }

  isConfigured(): boolean {
    return this.provider.isConfigured();
  }

  private documentHash(document: string): string {
    return sha256(
      `${DOCUMENT_TEMPLATE_VERSION}|${this.provider.model}|${this.provider.dimensions}|${document}`,
    );
  }

  async sync(options: { force?: boolean } = {}): Promise<SyncReport> {
    const started = Date.now();
    const all = await this.facts.load();
    const stored = new Map(
      (await this.repository.listMeta(this.provider.model)).map((m) => [m.perfumeId, m]),
    );

    const pending = all
      .map((facts) => {
        const document = buildPerfumeDocument(facts);
        return { facts, document, hash: this.documentHash(document) };
      })
      .filter(({ facts, hash }) => options.force || stored.get(facts.id)?.textHash !== hash);

    const report: SyncReport = {
      model: this.provider.model,
      templateVersion: DOCUMENT_TEMPLATE_VERSION,
      total: all.length,
      embedded: 0,
      upToDate: all.length - pending.length,
      failed: 0,
      durationMs: 0,
    };
    if (pending.length === 0) {
      report.durationMs = Date.now() - started;
      return report;
    }
    this.logger.log(
      `Gerando embeddings para ${pending.length} perfumes com ${this.provider.model}...`,
    );

    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
      const batch = pending.slice(i, i + BATCH_SIZE);
      try {
        const vectors = await this.embedAdaptive(batch.map((item) => item.document));
        for (const [index, item] of batch.entries()) {
          await this.repository.upsert({
            perfumeId: item.facts.id,
            model: this.provider.model,
            dimensions: this.provider.dimensions,
            templateVersion: DOCUMENT_TEMPLATE_VERSION,
            textHash: item.hash,
            vector: vectors[index],
          });
        }
        report.embedded += batch.length;
        this.logger.log(`Embeddings: ${report.embedded}/${pending.length}`);
      } catch (error) {
        report.failed += batch.length;
        this.logger.error(`Falha no lote ${i / BATCH_SIZE + 1}: ${(error as Error).message}`);
        if (error instanceof EmbeddingUnavailableError) break;
      }
    }
    report.durationMs = Date.now() - started;
    return report;
  }

  private async embedAdaptive(texts: string[]): Promise<number[][]> {
    try {
      return await this.embedWithRetry(texts);
    } catch (error) {
      const status = statusOf(error);
      if (texts.length > 1 && (status === 400 || status === 413)) {
        const middle = Math.ceil(texts.length / 2);
        this.logger.warn(`Lote de ${texts.length} recusado (${status}); dividindo em dois.`);
        return [
          ...(await this.embedAdaptive(texts.slice(0, middle))),
          ...(await this.embedAdaptive(texts.slice(middle))),
        ];
      }
      throw error;
    }
  }

  private async embedWithRetry(texts: string[]): Promise<number[][]> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.provider.embed(texts);
      } catch (error) {
        if (
          attempt >= MAX_ATTEMPTS ||
          error instanceof EmbeddingUnavailableError ||
          !isRetryable(error)
        )
          throw error;
        const delay = 2000 * 2 ** (attempt - 1) + Math.random() * 500;
        this.logger.warn(
          `Erro ao gerar embeddings (tentativa ${attempt}): ${(error as Error).message}. Nova tentativa em ${Math.round(delay)} ms`,
        );
        await sleep(delay);
      }
    }
  }

  async status(): Promise<EmbeddingStatus> {
    const [perfumes, embedded] = await Promise.all([
      this.prisma.perfume.count(),
      this.repository.countByModel(this.provider.model),
    ]);
    return {
      model: this.provider.model,
      dimensions: this.provider.dimensions,
      templateVersion: DOCUMENT_TEMPLATE_VERSION,
      perfumes,
      embedded,
      coverage: perfumes === 0 ? 0 : Number((embedded / perfumes).toFixed(4)),
      configured: this.provider.isConfigured(),
    };
  }

  async embedQuery(text: string): Promise<number[]> {
    const hash = sha256(`query|${this.provider.model}|${this.provider.dimensions}|${text}`);
    const cached = await this.repository.getCachedQuery(hash);
    if (cached) return cached;
    const [vector] = await this.embedWithRetry([text]);
    await this.repository.putCachedQuery(hash, this.provider.model, vector);
    return vector;
  }
}
