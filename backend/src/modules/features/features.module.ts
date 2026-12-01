import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { FeaturesService } from './features.service';

@Module({
  imports: [CatalogModule],
  providers: [FeaturesService],
  exports: [FeaturesService],
})
export class FeaturesModule {}
