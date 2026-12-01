import { Global, Module } from '@nestjs/common';
import { Env, loadEnv } from './env';

export class AppConfig {
  constructor(readonly env: Env) {}

  get isProduction(): boolean {
    return this.env.NODE_ENV === 'production';
  }

  get hasOpenRouterKey(): boolean {
    return this.env.OPENROUTER_API_KEY.trim().length > 0;
  }
}

@Global()
@Module({
  providers: [{ provide: AppConfig, useFactory: () => new AppConfig(loadEnv()) }],
  exports: [AppConfig],
})
export class AppConfigModule {}
