import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { AppConfig } from '../src/config/app-config';
import { PrismaService } from '../src/infra/prisma/prisma.service';
import { CatalogImportService } from '../src/modules/catalog-import/catalog-import.service';
import { ScentoReader } from '../src/modules/catalog-import/scento.reader';
import { EMBEDDING_PROVIDER } from '../src/modules/embeddings/embedding.provider';
import { EmbeddingsService } from '../src/modules/embeddings/embeddings.service';
import { LLM_CLIENT } from '../src/modules/explanation/llm.client';
import { FeaturesService } from '../src/modules/features/features.service';
import { FakeEmbeddingProvider, FakeLlmClient } from './fakes';

function buildFixture(): string {
  const source = join(process.cwd(), 'data', 'scento');
  const dir = mkdtempSync(join(tmpdir(), 'scento-fixture-'));
  const lines = readFileSync(join(source, 'perfumes.jsonl'), 'utf-8')
    .split('\n')
    .filter((line) => {
      if (!line.trim()) return false;
      const row = JSON.parse(line) as { id: string; popularity_rank: number | null };
      return (row.popularity_rank !== null && row.popularity_rank <= 80) || row.id === 'ysl-libre';
    });
  writeFileSync(join(dir, 'perfumes.jsonl'), lines.join('\n'));
  for (const file of ['houses.csv', 'materials.csv', 'datapackage.json'])
    copyFileSync(join(source, file), join(dir, file));
  return dir;
}

describe('API (integração)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const llm = new FakeLlmClient();
  let fixtureDir: string;
  let fixtureSize: number;

  const http = () => request(app.getHttpServer());
  let counter = 0;
  async function newUser() {
    counter++;
    const response = await http()
      .post('/api/auth/register')
      .send({
        email: `int.${counter}.${Date.now()}@example.com`,
        password: 'senhaTeste123',
        displayName: `Teste ${counter}`,
      })
      .expect(201);
    return response.body.accessToken as string;
  }
  async function perfumeId(sourceId: string) {
    return (await prisma.perfume.findUniqueOrThrow({ where: { sourceId } })).id;
  }
  async function noteId(name: string) {
    return (await prisma.note.findUniqueOrThrow({ where: { name } })).id;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EMBEDDING_PROVIDER)
      .useValue(new FakeEmbeddingProvider())
      .overrideProvider(LLM_CLIENT)
      .useValue(llm)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    configureApp(app, app.get(AppConfig));
    await app.init();
    prisma = app.get(PrismaService);

    fixtureDir = buildFixture();
    const stats = await new CatalogImportService(prisma, new ScentoReader()).run(fixtureDir);
    fixtureSize = stats.perfumes.inserted;
    await app.get(FeaturesService, { strict: false }).computeAll();
    await app.get(EmbeddingsService, { strict: false }).sync();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('a importação é idempotente (rodar de novo não duplica nem altera)', async () => {
    const second = await new CatalogImportService(prisma, new ScentoReader()).run(fixtureDir);
    expect(fixtureSize).toBeGreaterThan(50);
    expect(second.perfumes).toEqual({ inserted: 0, updated: 0, unchanged: fixtureSize });
    expect(await prisma.perfume.count()).toBe(fixtureSize);
  });

  it('health informa banco e cobertura de embeddings', async () => {
    const { body } = await http().get('/api/health').expect(200);
    expect(body.database).toBe('up');
    expect(body.embeddings.coverage).toBe(1);
  });

  describe('autenticação', () => {
    it('exige token nas rotas protegidas', async () => {
      await http().get('/api/recommendations').expect(401);
    });

    it('login, refresh com rotação e logout', async () => {
      const email = `sessao.${Date.now()}@example.com`;
      await http()
        .post('/api/auth/register')
        .send({ email, password: 'senhaTeste123', displayName: 'Sessão' })
        .expect(201);
      await http().post('/api/auth/login').send({ email, password: 'senhaErrada123' }).expect(401);

      const login = await http()
        .post('/api/auth/login')
        .send({ email, password: 'senhaTeste123' })
        .expect(200);
      const cookie = login.headers['set-cookie'];
      expect(String(cookie)).toMatch(/pr_refresh=.*HttpOnly/i);
      await http()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .expect(200);

      const refreshed = await http().post('/api/auth/refresh').set('Cookie', cookie).expect(200);
      expect(refreshed.body.accessToken).toBeDefined();
      await http().post('/api/auth/refresh').set('Cookie', cookie).expect(401);
      await http()
        .post('/api/auth/refresh')
        .set('Cookie', refreshed.headers['set-cookie'])
        .expect(401);
    });
  });

  describe('recomendações', () => {
    let token: string;
    beforeAll(async () => {
      token = await newUser();
    });

    it('Modo 1: recomenda a partir de favoritos, sem repetir os favoritos', async () => {
      const libre = await perfumeId('ysl-libre');
      const { body } = await http()
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${token}`)
        .send({ mode: 'FAVORITES', favoritePerfumeIds: [libre], occasions: ['WORK'] })
        .expect(201);

      expect(body.items.length).toBeGreaterThan(0);
      expect(body.items.length).toBeLessThanOrEqual(6);
      expect(body.items.map((i: { perfume: { id: string } }) => i.perfume.id)).not.toContain(libre);
      expect(body.explanationSource).toBe('LLM');
      for (const item of body.items) {
        expect(item.reason).toContain('Motivo simulado');
        const realNotes = [
          ...item.perfume.notes.top,
          ...item.perfume.notes.heart,
          ...item.perfume.notes.base,
          ...item.perfume.notes.unspecified,
        ].map((n: { name: string }) => n.name);
        for (const highlighted of item.highlightedNotes)
          expect(realNotes).toContain(highlighted.name);
        expect(item.highlightedNotes.map((n: { name: string }) => n.name)).not.toContain(
          'Nota Inventada',
        );
      }
    });

    it('a ocasião muda o ranking para o mesmo perfil', async () => {
      const favorites = [await perfumeId('ysl-libre')];
      const ids = async (occasion: string) =>
        (
          await http()
            .post('/api/recommendations')
            .set('Authorization', `Bearer ${token}`)
            .send({ mode: 'FAVORITES', favoritePerfumeIds: favorites, occasions: [occasion] })
            .expect(201)
        ).body.items.map((i: { perfume: { id: string } }) => i.perfume.id);
      expect(await ids('GYM')).not.toEqual(await ids('PARTY'));
    });

    it('Modo 2: notas rejeitadas viram penalidade registrada no ranking', async () => {
      const vanilla = await noteId('Vanilla');
      const musk = await noteId('Musk');
      const { body } = await http()
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${token}`)
        .send({
          mode: 'PREFERENCES',
          preferences: {
            styles: ['sweet'],
            likedNoteIds: [vanilla],
            dislikedNoteIds: [musk],
            families: [],
          },
          occasions: ['DATE'],
        })
        .expect(201);
      for (const item of body.items) {
        const notes = [
          ...item.perfume.notes.top,
          ...item.perfume.notes.heart,
          ...item.perfume.notes.base,
          ...item.perfume.notes.unspecified,
        ];
        if (notes.some((n: { name: string }) => n.name === 'Musk')) {
          expect(item.scoreBreakdown.penalties.dislikedNotes).toBeDefined();
        }
      }
    });

    it('usa a explicação por template quando a LLM falha (a recomendação não depende dela)', async () => {
      llm.fail = true;
      try {
        const { body } = await http()
          .post('/api/recommendations')
          .set('Authorization', `Bearer ${token}`)
          .send({
            mode: 'FAVORITES',
            favoritePerfumeIds: [await perfumeId('ysl-libre')],
            occasions: ['DAILY'],
          })
          .expect(201);
        expect(body.explanationSource).toBe('TEMPLATE');
        expect(body.items.length).toBeGreaterThan(0);
        expect(body.items[0].reason.length).toBeGreaterThan(10);
      } finally {
        llm.fail = false;
      }
    });

    it('valida a entrada: ocasião obrigatória e no máximo 3 favoritos', async () => {
      const id = await perfumeId('ysl-libre');
      await http()
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${token}`)
        .send({ mode: 'FAVORITES', favoritePerfumeIds: [id], occasions: [] })
        .expect(400);
      const four = (await prisma.perfume.findMany({ take: 4, select: { id: true } })).map(
        (p) => p.id,
      );
      await http()
        .post('/api/recommendations')
        .set('Authorization', `Bearer ${token}`)
        .send({ mode: 'FAVORITES', favoritePerfumeIds: four, occasions: ['WORK'] })
        .expect(400);
    });

    it('feedback: "já conheço" tira o perfume das próximas recomendações', async () => {
      const favorites = [await perfumeId('ysl-libre')];
      const first = (
        await http()
          .post('/api/recommendations')
          .set('Authorization', `Bearer ${token}`)
          .send({ mode: 'FAVORITES', favoritePerfumeIds: favorites, occasions: ['CASUAL'] })
          .expect(201)
      ).body;
      const top = first.items[0];
      await http()
        .put(`/api/recommendations/${first.id}/items/${top.id}/feedback`)
        .set('Authorization', `Bearer ${token}`)
        .send({ type: 'LIKE' })
        .expect(200, ['LIKE']);
      await http()
        .put(`/api/recommendations/${first.id}/items/${top.id}/feedback`)
        .set('Authorization', `Bearer ${token}`)
        .send({ type: 'ALREADY_KNOWN' })
        .expect(200);

      const second = (
        await http()
          .post('/api/recommendations')
          .set('Authorization', `Bearer ${token}`)
          .send({ mode: 'FAVORITES', favoritePerfumeIds: favorites, occasions: ['CASUAL'] })
          .expect(201)
      ).body;
      expect(second.items.map((i: { perfume: { id: string } }) => i.perfume.id)).not.toContain(
        top.perfume.id,
      );
    });
  });

  describe('isolamento entre usuários', () => {
    it('um usuário não lê nem altera recomendações de outro', async () => {
      const tokenA = await newUser();
      const tokenB = await newUser();
      const rec = (
        await http()
          .post('/api/recommendations')
          .set('Authorization', `Bearer ${tokenA}`)
          .send({
            mode: 'FAVORITES',
            favoritePerfumeIds: [await perfumeId('ysl-libre')],
            occasions: ['WORK'],
          })
          .expect(201)
      ).body;

      await http()
        .get(`/api/recommendations/${rec.id}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .expect(404);
      await http()
        .put(`/api/recommendations/${rec.id}/items/${rec.items[0].id}/feedback`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ type: 'DISLIKE' })
        .expect(404);
      await http()
        .post(`/api/recommendations/${rec.id}/refine`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ type: 'MORE_SWEET' })
        .expect(404);
      const history = await http()
        .get('/api/recommendations')
        .set('Authorization', `Bearer ${tokenB}`)
        .expect(200);
      expect(history.body.total).toBe(0);
    });
  });
});
