import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import type { AuthenticatedUser } from '../../common/decorators/auth.decorators';
import { UpdateProfileDto } from './dto/profile.dto';
import { UsersService } from './users.service';

@ApiTags('Perfil')
@ApiBearerAuth()
@Controller('me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Perfil e preferências salvas do usuário autenticado' })
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.users.getProfile(user.id);
  }

  @Put('profile')
  @ApiOperation({
    summary: 'Atualiza preferências (notas evitadas valem para todas as recomendações)',
  })
  updateProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.users.updateProfile(user.id, dto);
  }

  @Get('favorites')
  @ApiOperation({ summary: 'Perfumes favoritos salvos' })
  listFavorites(@CurrentUser() user: AuthenticatedUser) {
    return this.users.listFavorites(user.id);
  }

  @Put('favorites/:perfumeId')
  @ApiOperation({ summary: 'Adiciona um perfume aos favoritos' })
  addFavorite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('perfumeId', new ParseUUIDPipe()) perfumeId: string,
  ) {
    return this.users.addFavorite(user.id, perfumeId);
  }

  @Delete('favorites/:perfumeId')
  @ApiOperation({ summary: 'Remove um perfume dos favoritos' })
  removeFavorite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('perfumeId', new ParseUUIDPipe()) perfumeId: string,
  ) {
    return this.users.removeFavorite(user.id, perfumeId);
  }
}
