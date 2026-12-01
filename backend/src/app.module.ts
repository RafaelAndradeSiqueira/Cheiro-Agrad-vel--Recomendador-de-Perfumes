import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AppConfigModule } from './config/app-config';
import { StructuredLoggerModule } from './infra/logger/logger.module';
import { OpenRouterModule } from './infra/openrouter/openrouter.module';
import { PrismaModule } from './infra/prisma/prisma.service';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './modules/auth/jwt-auth.guard';
import { CatalogModule } from './modules/catalog/catalog.module';
import { FeedbackModule } from './modules/feedback/feedback.controller';
import { HealthModule } from './modules/health/health.controller';
import { RecommendationModule } from './modules/recommendation/recommendation.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    AppConfigModule,
    StructuredLoggerModule,
    PrismaModule,
    OpenRouterModule,
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
    HealthModule,
    AuthModule,
    UsersModule,
    CatalogModule,
    RecommendationModule,
    FeedbackModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
