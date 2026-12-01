import { Inject, Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import { AppConfig } from '../../config/app-config';
import { OPENROUTER_CLIENT } from '../../infra/openrouter/openrouter.module';

export type Validation<T> = { ok: true; value: T } | { ok: false; error: string };

export interface JsonCompletionRequest<T> {
  system: string;
  user: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  validate: (raw: unknown) => Validation<T>;
  maxTokens: number;
}

export interface JsonCompletion<T> {
  value: T;
  model: string;
}

export interface LlmClient {
  isConfigured(): boolean;
  completeJson<T>(request: JsonCompletionRequest<T>): Promise<JsonCompletion<T>>;
}

export const LLM_CLIENT = Symbol('LLM_CLIENT');

export class LlmUnavailableError extends Error {}

type ChatMessage = OpenAI.Chat.ChatCompletionMessageParam;
type ChatRequestBody = OpenAI.Chat.ChatCompletionCreateParamsNonStreaming & {
  reasoning?: { enabled: boolean };
};

interface CallOptions {
  useJsonSchema: boolean;
  disableReasoning: boolean;
}

const MIN_CALL_BUDGET_MS = 3000;
const ATTEMPTS_PER_MODEL = 2;
const TEMPERATURE = 0.3;
const ONE_MINUTE_MS = 60_000;

export function extractJson(content: string): unknown {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const text = fenced ? fenced[1] : content;
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('A resposta não contém um objeto JSON.');
  return JSON.parse(text.slice(start, end + 1));
}

function parseAndValidate<T>(
  content: string,
  validate: (raw: unknown) => Validation<T>,
): Validation<T> {
  try {
    return validate(extractJson(content));
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

function repairMessages(previousContent: string, validationError: string): ChatMessage[] {
  return [
    { role: 'assistant', content: previousContent },
    {
      role: 'user',
      content:
        `A resposta anterior não seguiu o schema exigido (${validationError.slice(0, 500)}). ` +
        'Responda novamente apenas com o JSON válido.',
    },
  ];
}

function relaxOptions(options: CallOptions): CallOptions | null {
  if (options.disableReasoning) return { ...options, disableReasoning: false };
  if (options.useJsonSchema) return { ...options, useJsonSchema: false };
  return null;
}

function isBadRequest(error: unknown): boolean {
  return error instanceof OpenAI.APIError && error.status === 400;
}

function nextUtcMidnight(now: number): number {
  const date = new Date(now);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
}

export function cooldownUntil(error: unknown, now = Date.now()): number | null {
  if (!(error instanceof OpenAI.APIError)) return null;
  switch (error.status) {
    case 429: {
      const isDailyLimit = /per[- ]day|daily|free-models-per-day/i.test(error.message);
      return isDailyLimit ? nextUtcMidnight(now) : now + ONE_MINUTE_MS;
    }
    case 402:
      return now + 10 * ONE_MINUTE_MS;
    case 404:
    case 410:
      return now + 60 * ONE_MINUTE_MS;
    default:
      return null;
  }
}

function describeError(error: unknown): string {
  if (error instanceof OpenAI.APIError) {
    return `${error.status ?? '?'} ${error.message}`.slice(0, 300);
  }
  return ((error as Error).message ?? String(error)).slice(0, 300);
}

@Injectable()
export class OpenRouterLlmClient implements LlmClient {
  private readonly logger = new Logger(OpenRouterLlmClient.name);
  private readonly modelCooldowns = new Map<string, number>();

  constructor(
    private readonly config: AppConfig,
    @Inject(OPENROUTER_CLIENT) private readonly client: OpenAI,
  ) {}

  isConfigured(): boolean {
    return this.config.hasOpenRouterKey;
  }

  async completeJson<T>(request: JsonCompletionRequest<T>): Promise<JsonCompletion<T>> {
    if (!this.isConfigured()) {
      throw new LlmUnavailableError('OPENROUTER_API_KEY não configurada.');
    }

    const deadline = Date.now() + this.config.env.LLM_TOTAL_BUDGET_MS;
    const failures: string[] = [];

    for (const model of this.config.env.OPENROUTER_CHAT_MODELS) {
      if (this.isCoolingDown(model)) {
        failures.push(`${model}: em cooldown`);
        continue;
      }
      if (deadline - Date.now() < MIN_CALL_BUDGET_MS) {
        failures.push('prazo total esgotado');
        break;
      }

      try {
        const value = await this.requestValidJson(model, request, deadline);
        return { value, model };
      } catch (error) {
        this.startCooldownIfNeeded(model, error);
        const reason = describeError(error);
        failures.push(`${model}: ${reason}`);
        this.logger.warn(`LLM ${model} falhou: ${reason}`);
      }
    }

    throw new LlmUnavailableError(`Nenhum modelo disponível. ${failures.join(' | ')}`);
  }

  private async requestValidJson<T>(
    model: string,
    request: JsonCompletionRequest<T>,
    deadline: number,
  ): Promise<T> {
    const messages: ChatMessage[] = [
      { role: 'system', content: request.system },
      { role: 'user', content: request.user },
    ];
    let options: CallOptions = {
      useJsonSchema: true,
      disableReasoning: this.config.env.OPENROUTER_DISABLE_REASONING,
    };

    for (let attempt = 1; attempt <= ATTEMPTS_PER_MODEL; attempt++) {
      const response = await this.requestContent(model, messages, request, options, deadline);
      options = response.options;

      const validation = parseAndValidate(response.content, request.validate);
      if (validation.ok) return validation.value;

      messages.push(...repairMessages(response.content, validation.error));
    }

    throw new Error('resposta inválida após tentativa de reparo');
  }

  private async requestContent(
    model: string,
    messages: ChatMessage[],
    request: JsonCompletionRequest<unknown>,
    initialOptions: CallOptions,
    deadline: number,
  ): Promise<{ content: string; options: CallOptions }> {
    let options = initialOptions;
    for (;;) {
      try {
        const content = await this.sendCompletion(model, messages, request, options, deadline);
        return { content, options };
      } catch (error) {
        const relaxed = isBadRequest(error) ? relaxOptions(options) : null;
        if (!relaxed) throw error;
        options = relaxed;
      }
    }
  }

  private async sendCompletion(
    model: string,
    messages: ChatMessage[],
    request: JsonCompletionRequest<unknown>,
    options: CallOptions,
    deadline: number,
  ): Promise<string> {
    const remainingMs = deadline - Date.now();
    if (remainingMs < MIN_CALL_BUDGET_MS) throw new Error('prazo total esgotado');

    const body: ChatRequestBody = {
      model,
      messages,
      temperature: TEMPERATURE,
      max_tokens: request.maxTokens,
    };
    if (options.useJsonSchema) {
      body.response_format = {
        type: 'json_schema',
        json_schema: { name: request.schemaName, strict: true, schema: request.jsonSchema },
      };
    }
    if (options.disableReasoning) {
      body.reasoning = { enabled: false };
    }

    const completion = await this.client.chat.completions.create(body, {
      maxRetries: 0,
      timeout: Math.min(this.config.env.OPENROUTER_TIMEOUT_MS, remainingMs),
    });

    const choice = completion.choices[0];
    const content = choice?.message?.content;
    if (!content) {
      throw new Error(`resposta vazia (finish_reason=${choice?.finish_reason ?? '?'})`);
    }
    return content;
  }

  private isCoolingDown(model: string): boolean {
    const until = this.modelCooldowns.get(model);
    return until !== undefined && until > Date.now();
  }

  private startCooldownIfNeeded(model: string, error: unknown): void {
    const until = cooldownUntil(error);
    if (until !== null) this.modelCooldowns.set(model, until);
  }
}
