import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { PerfumeFactsRepository } from './perfume-facts';

@Module({
  controllers: [CatalogController],
  providers: [PerfumeFactsRepository, CatalogService],
  exports: [PerfumeFactsRepository, CatalogService],
})
export class CatalogModule {}
