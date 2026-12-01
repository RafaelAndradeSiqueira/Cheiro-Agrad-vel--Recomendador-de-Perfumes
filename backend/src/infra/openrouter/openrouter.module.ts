import { Global, Logger, Module } from '@nestjs/common';
import { wrapOpenAI } from 'langsmith/wrappers';
import OpenAI from 'openai';
import { AppConfig } from '../../config/app-config';

export const OPENROUTER_CLIENT = Symbol('OPENROUTER_CLIENT');

export function createOpenRouterClient(config: AppConfig): OpenAI {
  const { env } = config;
  const client = new OpenAI({
    apiKey: env.OPENROUTER_API_KEY || 'not-configured',
    baseURL: env.OPENROUTER_BASE_URL,
    timeout: env.OPENROUTER_TIMEOUT_MS,
    maxRetries: 0,
    defaultHeaders: { 'X-Title': env.OPENROUTER_APP_NAME },
  });

  if (env.LANGSMITH_TRACING && env.LANGSMITH_API_KEY) {
    new Logger('OpenRouter').log(`Tracing LangSmith ativo (projeto "${env.LANGSMITH_PROJECT}")`);
    return wrapOpenAI(client, { project_name: env.LANGSMITH_PROJECT });
  }
  return client;
}

@Global()
@Module({
  providers: [
    { provide: OPENROUTER_CLIENT, inject: [AppConfig], useFactory: createOpenRouterClient },
  ],
  exports: [OPENROUTER_CLIENT],
})
export class OpenRouterModule {}
