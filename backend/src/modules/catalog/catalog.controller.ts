import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/auth.decorators';
import { CatalogService } from './catalog.service';
import { SearchQueryDto } from './dto/search.dto';

@ApiTags('Catálogo')
@Public()
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('perfumes/search')
  @ApiOperation({ summary: 'Autocomplete de perfumes por nome ou marca' })
  searchPerfumes(@Query() query: SearchQueryDto) {
    return this.catalog.searchPerfumes(query.q, query.limit);
  }

  @Get('perfumes/:id')
  @ApiOperation({ summary: 'Detalhes de um perfume (dados da Scento + derivados estimados)' })
  getPerfume(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.catalog.getPerfume(id);
  }

  @Get('notes/search')
  @ApiOperation({ summary: 'Busca de notas olfativas em português ou inglês' })
  searchNotes(@Query() query: SearchQueryDto) {
    return this.catalog.searchNotes(query.q, query.limit);
  }

  @Get('meta')
  @ApiOperation({ summary: 'Famílias, estilos, ocasiões e intensidades com rótulos PT-BR' })
  getMeta() {
    return this.catalog.getMeta();
  }
}
