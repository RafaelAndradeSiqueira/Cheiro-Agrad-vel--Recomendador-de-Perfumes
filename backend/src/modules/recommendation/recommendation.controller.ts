import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import type { AuthenticatedUser } from '../../common/decorators/auth.decorators';
import {
  CreateRecommendationDto,
  HistoryQueryDto,
  RefineRecommendationDto,
} from './dto/recommendation.dto';
import { RecommendationService } from './recommendation.service';

@ApiTags('Recomendações')
@ApiBearerAuth()
@Controller('recommendations')
export class RecommendationController {
  constructor(private readonly service: RecommendationService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Gera recomendações (Modo 1: favoritos; Modo 2: preferências) para as ocasiões escolhidas',
  })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRecommendationDto) {
    return this.service.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Histórico de recomendações do usuário autenticado' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: HistoryQueryDto) {
    return this.service.list(user.id, query.page, query.pageSize);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de uma recomendação do histórico' })
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.get(user.id, id);
  }

  @Post(':id/refine')
  @HttpCode(201)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Refina uma recomendação: mais parecido, mais doce, mais fresco, mais intenso ou outra ocasião',
  })
  refine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RefineRecommendationDto,
  ) {
    return this.service.refine(user.id, id, dto);
  }
}
