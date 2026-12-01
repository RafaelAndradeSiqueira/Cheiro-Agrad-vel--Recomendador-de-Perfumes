import { Module } from '@nestjs/common';
import { CatalogImportService } from './catalog-import.service';
import { ScentoReader } from './scento.reader';

@Module({
  providers: [ScentoReader, CatalogImportService],
  exports: [CatalogImportService],
})
export class CatalogImportModule {}
