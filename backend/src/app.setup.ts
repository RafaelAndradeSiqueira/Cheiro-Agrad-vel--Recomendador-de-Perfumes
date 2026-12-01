import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppConfig } from './config/app-config';

export function configureApp(app: NestExpressApplication, config: AppConfig): void {
  app.setGlobalPrefix('api');
  app.set('trust proxy', config.env.TRUST_PROXY_HOPS);
  app.use(helmet({ contentSecurityPolicy: config.isProduction ? undefined : false }));
  app.use(cookieParser());
  app.enableCors({ origin: config.env.FRONTEND_ORIGIN, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
}
