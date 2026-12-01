import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/auth.decorators';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { EmbeddingsModule } from '../embeddings/embeddings.module';
import { EmbeddingsService } from '../embeddings/embeddings.service';

@ApiTags('Saúde')
@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Disponibilidade da API, do banco e cobertura de embeddings' })
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({ status: 'down', database: 'down' });
    }
    const embeddings = await this.embeddings.status();
    return {
      status: embeddings.coverage >= 1 ? 'ok' : 'degraded',
      database: 'up',
      embeddings,
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({ imports: [EmbeddingsModule], controllers: [HealthController] })
export class HealthModule {}
