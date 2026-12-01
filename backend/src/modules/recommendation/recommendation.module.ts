import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { EmbeddingsModule } from '../embeddings/embeddings.module';
import { ExplanationModule } from '../explanation/explanation.service';
import { FeaturesModule } from '../features/features.module';
import { FavoritesProfileBuilder } from './profile/favorites-profile.builder';
import { PreferencesProfileBuilder } from './profile/preferences-profile.builder';
import { RecommendationController } from './recommendation.controller';
import { RecommendationEngine } from './recommendation.engine';
import { RecommendationRepository } from './recommendation.repository';
import { RecommendationService } from './recommendation.service';
import { CandidateRetriever } from './retrieval/candidate-retriever';
import { UserSignalsRepository } from './user-signals.repository';

@Module({
  imports: [CatalogModule, FeaturesModule, EmbeddingsModule, ExplanationModule],
  controllers: [RecommendationController],
  providers: [
    FavoritesProfileBuilder,
    PreferencesProfileBuilder,
    CandidateRetriever,
    RecommendationEngine,
    RecommendationRepository,
    UserSignalsRepository,
    RecommendationService,
  ],
  exports: [RecommendationEngine, RecommendationService],
})
export class RecommendationModule {}
