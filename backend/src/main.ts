import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { AppConfig } from './config/app-config';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  const config = app.get(AppConfig);
  configureApp(app, config);

  if (!config.isProduction) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Cheiro Agradável - Recomendador de Perfumes')
        .setDescription(
          'Motor de recomendação de perfumes baseado em similaridade vetorial (pgvector), ranking híbrido ' +
            'e ocasião de uso. Autor: Rafael de Andrade. ' +
            'Dados do catálogo: Scento — https://www.scento.com/perfume-database (CC BY 4.0).',
        )
        .setVersion('0.1.0')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('api/docs', app, document);
  }

  app.enableShutdownHooks();
  await listenWithRetry(app, config);
}

async function listenWithRetry(app: NestExpressApplication, config: AppConfig): Promise<void> {
  const attempts = config.isProduction ? 1 : 10;
  for (let attempt = 1; ; attempt++) {
    try {
      await app.listen(config.env.PORT, '0.0.0.0');
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE' || attempt >= attempts)
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
}

void bootstrap();
