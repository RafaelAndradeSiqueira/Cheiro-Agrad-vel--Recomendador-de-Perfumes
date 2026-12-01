import { LoggerModule } from 'nestjs-pino';
import { AppConfig } from '../../config/app-config';

export const StructuredLoggerModule = LoggerModule.forRootAsync({
  inject: [AppConfig],
  useFactory: (config: AppConfig) => ({
    pinoHttp: {
      level: config.env.LOG_LEVEL,
      transport: config.isProduction
        ? undefined
        : {
            target: 'pino-pretty',
            options: { singleLine: true, translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname' },
          },
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          'res.headers["set-cookie"]',
          'req.body.password',
        ],
        censor: '[REDACTED]',
      },
      autoLogging: { ignore: (req) => req.url === '/api/health' },
      customProps: () => ({ service: 'perfume-api' }),
      serializers: {
        req: (req: { id: string; method: string; url: string }) => ({
          id: req.id,
          method: req.method,
          url: req.url,
        }),
      },
    },
  }),
});
