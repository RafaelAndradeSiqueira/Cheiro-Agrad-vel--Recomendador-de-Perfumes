import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { EMBEDDING_PROVIDER, OpenRouterEmbeddingProvider } from './embedding.provider';
import { EmbeddingRepository } from './embedding.repository';
import { EmbeddingsService } from './embeddings.service';

@Module({
  imports: [CatalogModule],
  providers: [
    EmbeddingRepository,
    EmbeddingsService,
    { provide: EMBEDDING_PROVIDER, useClass: OpenRouterEmbeddingProvider },
  ],
  exports: [EmbeddingRepository, EmbeddingsService, EMBEDDING_PROVIDER],
})
export class EmbeddingsModule {}
