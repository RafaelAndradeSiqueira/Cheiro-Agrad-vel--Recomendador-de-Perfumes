import { Inject, Injectable, Logger, Module } from '@nestjs/common';
import { z } from 'zod';
import {
  EXPLANATION_JSON_SCHEMA,
  ExplanationOutput,
  explanationOutputSchema,
} from './explanation.schema';
import { ExplanationInput, ExplanationResult } from './explanation.types';
import { reconcileExplanation } from './explanation.validator';
import { LLM_CLIENT, OpenRouterLlmClient } from './llm.client';
import type { LlmClient } from './llm.client';
import { buildUserPrompt, SYSTEM_PROMPT } from './prompt.builder';
import { templateExplanation, templateSummary } from './template-explainer';

@Injectable()
export class ExplanationService {
  private readonly logger = new Logger(ExplanationService.name);

  constructor(@Inject(LLM_CLIENT) private readonly llm: LlmClient) {}

  async explain(input: ExplanationInput): Promise<ExplanationResult> {
    const template = (): ExplanationResult => ({
      summary: templateSummary(input),
      items: new Map(
        input.candidates.map((c) => [c.perfumeId, templateExplanation(c, input.mode)]),
      ),
      source: input.candidates.length ? 'TEMPLATE' : 'NONE',
      model: null,
    });

    if (input.candidates.length === 0 || !this.llm.isConfigured()) return template();

    try {
      const { value, model } = await this.llm.completeJson<ExplanationOutput>({
        system: SYSTEM_PROMPT,
        user: buildUserPrompt(input),
        schemaName: 'perfume_recommendation_explanations',
        jsonSchema: EXPLANATION_JSON_SCHEMA,
        maxTokens: 2500,
        validate: (raw) => {
          const parsed = explanationOutputSchema.safeParse(raw);
          return parsed.success
            ? { ok: true, value: parsed.data }
            : { ok: false, error: z.prettifyError(parsed.error) };
        },
      });
      const { items, missing, rejectedIds } = reconcileExplanation(value, input.candidates);
      if (rejectedIds.length)
        this.logger.warn(
          `LLM citou ids fora dos candidatos (descartados): ${rejectedIds.join(', ')}`,
        );
      if (items.size === 0) return template();
      for (const id of missing) {
        const candidate = input.candidates.find((c) => c.perfumeId === id)!;
        items.set(id, templateExplanation(candidate, input.mode));
      }
      return { summary: value.summary, items, source: 'LLM', model };
    } catch (error) {
      this.logger.warn(
        `Explicação via LLM indisponível, usando template: ${(error as Error).message}`,
      );
      return template();
    }
  }
}

@Module({
  providers: [ExplanationService, { provide: LLM_CLIENT, useClass: OpenRouterLlmClient }],
  exports: [ExplanationService, LLM_CLIENT],
})
export class ExplanationModule {}
