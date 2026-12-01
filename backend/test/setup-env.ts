if (!process.env.TEST_DATABASE_URL) {
  throw new Error(
    'TEST_DATABASE_URL não definida: os testes de integração não rodam no banco principal.',
  );
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.LANGSMITH_TRACING = 'false';
