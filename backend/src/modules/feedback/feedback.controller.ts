import {
  Body,
  Controller,
  Delete,
  Module,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import type { AuthenticatedUser } from '../../common/decorators/auth.decorators';
import { FeedbackType } from '../../generated/prisma/enums';
import { FeedbackDto } from '../recommendation/dto/recommendation.dto';
import { FeedbackService } from './feedback.service';

@ApiTags('Feedback')
@ApiBearerAuth()
@Controller('recommendations/:requestId/items/:itemId/feedback')
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Put()
  @ApiOperation({ summary: 'Registra feedback: gostei, não gostei ou já conheço' })
  set(
    @CurrentUser() user: AuthenticatedUser,
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: FeedbackDto,
  ) {
    return this.feedback.set(user.id, requestId, itemId, dto.type);
  }

  @Delete(':type')
  @ApiOperation({ summary: 'Remove um feedback registrado' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Param('type', new ParseEnumPipe(FeedbackType)) type: FeedbackType,
  ) {
    return this.feedback.remove(user.id, requestId, itemId, type);
  }
}

@Module({ controllers: [FeedbackController], providers: [FeedbackService] })
export class FeedbackModule {}
