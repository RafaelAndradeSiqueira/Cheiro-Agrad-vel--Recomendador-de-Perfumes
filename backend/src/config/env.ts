import { z } from 'zod';

export const VECTOR_COLUMN_DIMENSIONS = 1024;

const csvList = z.string().transform((value) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET deve ter pelo menos 32 caracteres'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(14),
  FRONTEND_ORIGIN: csvList.default(['http://localhost:5173']),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  OPENROUTER_API_KEY: z.string().default(''),
  OPENROUTER_BASE_URL: z.url().default('https://openrouter.ai/api/v1'),
  OPENROUTER_EMBEDDING_MODEL: z.string().min(1).default('nvidia/nemotron-3.5-embed-8b:free'),
  EMBEDDING_DIMENSIONS: z.coerce
    .number()
    .int()
    .refine((value) => value === VECTOR_COLUMN_DIMENSIONS, {
      message: `EMBEDDING_DIMENSIONS deve ser ${VECTOR_COLUMN_DIMENSIONS} (dimensão da coluna vector). Para mudar, crie uma migration.`,
    })
    .default(VECTOR_COLUMN_DIMENSIONS),
  OPENROUTER_CHAT_MODELS: csvList
    .refine((models) => models.length > 0, { message: 'Informe ao menos um modelo de chat' })
    .default(['nvidia/nemotron-3.5-super-vl:free', 'openrouter/free']),
  OPENROUTER_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  OPENROUTER_DISABLE_REASONING: z.stringbool().default(true),
  LLM_TOTAL_BUDGET_MS: z.coerce.number().int().positive().default(45000),
  OPENROUTER_APP_NAME: z.string().default('Cheiro Agradavel - Recomendador de Perfumes'),
  LANGSMITH_TRACING: z.stringbool().default(false),
  LANGSMITH_API_KEY: z.string().default(''),
  LANGSMITH_PROJECT: z.string().default('cheiro-agradavel'),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Variáveis de ambiente inválidas:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
