import 'reflect-metadata';
import { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { Client } from 'pg';
import { loadEnv } from '../config/env';
import { CatalogImportService } from '../modules/catalog-import/catalog-import.service';
import { EmbeddingsService } from '../modules/embeddings/embeddings.service';
import { FeaturesService } from '../modules/features/features.service';
import { CliModule } from './cli.module';
import { runEvaluation } from './eval';

const BOOTSTRAP_LOCK_ID = 7_270_001;

const USAGE = `Uso: node dist/cli/main.js <comando> [--force]
  bootstrap           migrations + importação + features + embeddings pendentes (com lock)
  import              importa/atualiza o catálogo Scento (idempotente)
  features            recalcula intensidade estimada e adequação por ocasião
  embeddings:sync     gera embeddings ausentes ou desatualizados (--force recria todos)
  embeddings:status   mostra a cobertura de embeddings do modelo ativo
  eval                roda cenários fixos de recomendação para inspeção manual`;

const print = (title: string, data: unknown) =>
  console.log(`\n=== ${title} ===\n${JSON.stringify(data, null, 2)}`);

async function createContext(): Promise<INestApplicationContext> {
  const app = await NestFactory.createApplicationContext(CliModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  return app;
}

function runMigrations(): void {
  console.log('> prisma migrate deploy');
  const result = spawnSync(
    join(process.cwd(), 'node_modules', '.bin', 'prisma'),
    ['migrate', 'deploy'],
    {
      stdio: 'inherit',
      env: process.env,
    },
  );
  if (result.status !== 0)
    throw new Error(`prisma migrate deploy falhou (código ${result.status})`);
}

async function importAndPrepare(app: INestApplicationContext, force: boolean): Promise<void> {
  const stats = await app.get(CatalogImportService).run();
  const { genderHints, ...summary } = stats;
  print('Importação do catálogo', {
    ...summary,
    genderHints: { masculine: genderHints.masculine, feminine: genderHints.feminine },
  });

  const features = app.get(FeaturesService);
  const catalogChanged = stats.perfumes.inserted + stats.perfumes.updated > 0;
  if (force || catalogChanged || !(await features.isUpToDate())) {
    const report = await features.computeAll();
    print('Features derivadas', {
      version: report.version,
      perfumes: report.perfumes,
      intensity: report.intensity,
    });
  } else {
    console.log('Features já atualizadas.');
  }

  const embeddings = app.get(EmbeddingsService);
  if (!embeddings.isConfigured()) {
    console.warn(
      'AVISO: OPENROUTER_API_KEY ausente. Embeddings não gerados; recomendações indisponíveis até configurar a chave.',
    );
    return;
  }
  print('Embeddings', await embeddings.sync());
}

async function bootstrap(force: boolean): Promise<void> {
  const env = loadEnv();
  const lock = new Client({ connectionString: env.DATABASE_URL });
  await lock.connect();
  console.log('Aguardando lock de inicialização...');
  await lock.query('SELECT pg_advisory_lock($1)', [BOOTSTRAP_LOCK_ID]);
  try {
    runMigrations();
    const app = await createContext();
    try {
      await importAndPrepare(app, force);
    } finally {
      await app.close();
    }
  } finally {
    await lock.query('SELECT pg_advisory_unlock($1)', [BOOTSTRAP_LOCK_ID]).catch(() => undefined);
    await lock.end();
  }
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  const force = args.includes('--force');
  if (command === 'bootstrap') return bootstrap(force);

  const app = await createContext();
  try {
    switch (command) {
      case 'import':
        await importAndPrepare(app, force);
        break;
      case 'features': {
        const report = await app.get(FeaturesService).computeAll();
        print('Features derivadas', report);
        break;
      }
      case 'embeddings:sync':
        print('Embeddings', await app.get(EmbeddingsService).sync({ force }));
        break;
      case 'embeddings:status':
        print('Status dos embeddings', await app.get(EmbeddingsService).status());
        break;
      case 'eval':
        await runEvaluation(app, args);
        break;
      default:
        console.log(USAGE);
        process.exitCode = command ? 1 : 0;
    }
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
