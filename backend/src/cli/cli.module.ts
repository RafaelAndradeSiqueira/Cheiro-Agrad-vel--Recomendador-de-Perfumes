import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/app-config';
import { StructuredLoggerModule } from '../infra/logger/logger.module';
import { OpenRouterModule } from '../infra/openrouter/openrouter.module';
import { PrismaModule } from '../infra/prisma/prisma.service';
import { CatalogImportModule } from '../modules/catalog-import/catalog-import.module';
import { CatalogModule } from '../modules/catalog/catalog.module';
import { EmbeddingsModule } from '../modules/embeddings/embeddings.module';
import { FeaturesModule } from '../modules/features/features.module';
import { RecommendationModule } from '../modules/recommendation/recommendation.module';

@Module({
  imports: [
    AppConfigModule,
    StructuredLoggerModule,
    PrismaModule,
    OpenRouterModule,
    CatalogModule,
    CatalogImportModule,
    FeaturesModule,
    EmbeddingsModule,
    RecommendationModule,
  ],
})
export class CliModule {}
