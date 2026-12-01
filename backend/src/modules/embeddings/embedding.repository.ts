import { Injectable } from '@nestjs/common';
import { parseVectorLiteral, toVectorLiteral } from '../../common/utils/vector';
import { PrismaService } from '../../infra/prisma/prisma.service';

export interface StoredEmbeddingMeta {
  perfumeId: string;
  textHash: string;
  templateVersion: string;
}

export interface SimilarPerfume {
  perfumeId: string;
  similarity: number;
}

@Injectable()
export class EmbeddingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsert(entry: {
    perfumeId: string;
    model: string;
    dimensions: number;
    templateVersion: string;
    textHash: string;
    vector: number[];
  }): Promise<void> {
    const literal = toVectorLiteral(entry.vector);
    await this.prisma.$executeRaw`
      INSERT INTO perfume_embeddings
        (id, perfume_id, model, dimensions, template_version, text_hash, embedding, created_at, updated_at)
      VALUES
        (gen_random_uuid(), ${entry.perfumeId}::uuid, ${entry.model}, ${entry.dimensions},
         ${entry.templateVersion}, ${entry.textHash}, ${literal}::vector, now(), now())
      ON CONFLICT (perfume_id, model) DO UPDATE SET
        dimensions = EXCLUDED.dimensions,
        template_version = EXCLUDED.template_version,
        text_hash = EXCLUDED.text_hash,
        embedding = EXCLUDED.embedding,
        updated_at = now()`;
  }

  async listMeta(model: string): Promise<StoredEmbeddingMeta[]> {
    const rows = await this.prisma.$queryRaw<
      { perfume_id: string; text_hash: string; template_version: string }[]
    >`
      SELECT perfume_id, text_hash, template_version FROM perfume_embeddings WHERE model = ${model}`;
    return rows.map((r) => ({
      perfumeId: r.perfume_id,
      textHash: r.text_hash,
      templateVersion: r.template_version,
    }));
  }

  async countByModel(model: string): Promise<number> {
    const [row] = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count FROM perfume_embeddings WHERE model = ${model}`;
    return Number(row?.count ?? 0);
  }

  async searchSimilar(
    vector: number[],
    model: string,
    excludeIds: readonly string[],
    limit: number,
  ): Promise<SimilarPerfume[]> {
    const literal = toVectorLiteral(vector);
    const rows = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL hnsw.ef_search = 200');
      await tx.$executeRawUnsafe("SET LOCAL hnsw.iterative_scan = 'relaxed_order'");
      return tx.$queryRaw<{ perfume_id: string; similarity: number }[]>`
        SELECT perfume_id, 1 - (embedding <=> ${literal}::vector) AS similarity
        FROM perfume_embeddings
        WHERE model = ${model} AND NOT (perfume_id = ANY(${[...excludeIds]}::uuid[]))
        ORDER BY embedding <=> ${literal}::vector
        LIMIT ${limit}`;
    });
    return rows.map((r) => ({ perfumeId: r.perfume_id, similarity: Number(r.similarity) }));
  }

  async getVectors(perfumeIds: readonly string[], model: string): Promise<Map<string, number[]>> {
    if (perfumeIds.length === 0) return new Map();
    const rows = await this.prisma.$queryRaw<{ perfume_id: string; embedding: string }[]>`
      SELECT perfume_id, embedding::text AS embedding
      FROM perfume_embeddings
      WHERE model = ${model} AND perfume_id = ANY(${[...perfumeIds]}::uuid[])`;
    return new Map(rows.map((r) => [r.perfume_id, parseVectorLiteral(r.embedding)]));
  }

  async getCachedQuery(hash: string): Promise<number[] | null> {
    const rows = await this.prisma.$queryRaw<{ embedding: string }[]>`
      SELECT embedding::text AS embedding FROM query_embedding_cache WHERE hash = ${hash}`;
    return rows[0] ? parseVectorLiteral(rows[0].embedding) : null;
  }

  async putCachedQuery(hash: string, model: string, vector: number[]): Promise<void> {
    const literal = toVectorLiteral(vector);
    await this.prisma.$executeRaw`
      INSERT INTO query_embedding_cache (hash, model, embedding, created_at)
      VALUES (${hash}, ${model}, ${literal}::vector, now())
      ON CONFLICT (hash) DO NOTHING`;
  }
}
