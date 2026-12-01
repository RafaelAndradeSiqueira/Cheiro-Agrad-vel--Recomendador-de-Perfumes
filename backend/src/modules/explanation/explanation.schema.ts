import { z } from 'zod';

export const explanationOutputSchema = z.object({
  summary: z.string().trim().min(1).max(1000),
  items: z
    .array(
      z.object({
        perfumeId: z.string().trim().min(1),
        reason: z.string().trim().min(1).max(900),
        occasionNote: z.string().trim().max(500),
        highlightedNotes: z.array(z.string().trim()).max(8),
      }),
    )
    .min(1)
    .max(12),
});
export type ExplanationOutput = z.infer<typeof explanationOutputSchema>;

export const EXPLANATION_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'items'],
  properties: {
    summary: {
      type: 'string',
      description: 'Resumo de 1 a 2 frases sobre o conjunto de recomendações.',
    },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['perfumeId', 'reason', 'occasionNote', 'highlightedNotes'],
        properties: {
          perfumeId: { type: 'string', description: 'perfumeId exatamente como recebido.' },
          reason: {
            type: 'string',
            description: 'Por que o perfume combina com o perfil (2 a 3 frases).',
          },
          occasionNote: {
            type: 'string',
            description: 'Adequação às ocasiões escolhidas (1 frase).',
          },
          highlightedNotes: {
            type: 'array',
            items: { type: 'string' },
            description: 'Até 4 notas do próprio perfume.',
          },
        },
      },
    },
  },
};
