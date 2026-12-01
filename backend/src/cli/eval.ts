import { INestApplicationContext } from '@nestjs/common';
import { IntensityLevel, Occasion, RecommendationMode } from '../generated/prisma/enums';
import { PrismaService } from '../infra/prisma/prisma.service';
import { RecommendationEngine } from '../modules/recommendation/recommendation.engine';
import { EMPTY_SIGNALS } from '../modules/recommendation/recommendation.types';

interface Scenario {
  name: string;
  occasions: Occasion[];
  favorites?: string[];
  preferences?: {
    families?: string[];
    likedNotes?: string[];
    dislikedNotes?: string[];
    styles?: string[];
    intensity?: IntensityLevel;
  };
}

const SCENARIOS: Scenario[] = [
  { name: 'Favorito Libre -> Trabalho', favorites: ['ysl-libre'], occasions: ['WORK'] },
  { name: 'Favorito Libre -> Encontro', favorites: ['ysl-libre'], occasions: ['DATE'] },
  {
    name: 'Favoritos amadeirados frescos -> Academia',
    favorites: ['dior-sauvage-eau-de-toilette', 'armani-acqua-di-gio'],
    occasions: ['GYM'],
  },
  {
    name: 'Favoritos amadeirados frescos -> Festa',
    favorites: ['dior-sauvage-eau-de-toilette', 'armani-acqua-di-gio'],
    occasions: ['PARTY'],
  },
  {
    name: 'Preferência fresco/cítrico -> Academia',
    preferences: { styles: ['fresh', 'citrus'], intensity: 'SOFT' },
    occasions: ['GYM'],
  },
  {
    name: 'Preferência doce/ambarado + baunilha -> Encontro',
    preferences: { styles: ['sweet', 'amber'], likedNotes: ['Vanilla', 'Tonka Bean'] },
    occasions: ['DATE'],
  },
  {
    name: 'Amadeirado sem oud/patchouli -> Formal',
    preferences: {
      families: ['Wood & Root'],
      styles: ['woody'],
      dislikedNotes: ['Oud', 'Patchouli'],
    },
    occasions: ['FORMAL'],
  },
  {
    name: 'Floral -> Trabalho + Dia a dia',
    preferences: { families: ['White Bloom', 'Petal Garden'] },
    occasions: ['WORK', 'DAILY'],
  },
];

const fmt = (v: unknown) => (typeof v === 'number' ? v.toFixed(2) : '-');

export async function runEvaluation(app: INestApplicationContext, args: string[]): Promise<void> {
  const prisma = app.get(PrismaService);
  const engine = app.get(RecommendationEngine);
  const only = args.find((a) => !a.startsWith('--'));

  for (const scenario of SCENARIOS.filter(
    (s) => !only || s.name.toLowerCase().includes(only.toLowerCase()),
  )) {
    console.log(`\n### ${scenario.name}`);
    let favoriteIds: string[] | undefined;
    if (scenario.favorites) {
      const found = await prisma.perfume.findMany({
        where: { sourceId: { in: scenario.favorites } },
        select: { id: true, sourceId: true },
      });
      const missing = scenario.favorites.filter((s) => !found.some((f) => f.sourceId === s));
      if (missing.length)
        console.log(`  (ignorando favoritos ausentes do catálogo: ${missing.join(', ')})`);
      if (found.length === 0) continue;
      favoriteIds = found.map((f) => f.id);
    }
    const noteIds = async (names: string[] = []) =>
      (await prisma.note.findMany({ where: { name: { in: names } }, select: { id: true } })).map(
        (n) => n.id,
      );

    const result = await engine.recommend({
      mode: favoriteIds ? RecommendationMode.FAVORITES : RecommendationMode.PREFERENCES,
      favoritePerfumeIds: favoriteIds,
      preferences: scenario.preferences
        ? {
            families: scenario.preferences.families ?? [],
            likedNoteIds: await noteIds(scenario.preferences.likedNotes),
            dislikedNoteIds: await noteIds(scenario.preferences.dislikedNotes),
            styles: scenario.preferences.styles ?? [],
            intensity: scenario.preferences.intensity ?? null,
          }
        : undefined,
      occasions: scenario.occasions,
      signals: EMPTY_SIGNALS,
    });

    const finals = result.ranked.map((r) => r.finalScore).sort((a, b) => a - b);
    const pct = (p: number) =>
      fmt(finals[Math.min(finals.length - 1, Math.floor(p * finals.length))]);
    console.log(
      `  status=${result.status} candidatos=${result.candidatesEvaluated} relevantes=${result.relevantCount} vetor=${result.profile.queryVectorSource} | final p25=${pct(0.25)} p50=${pct(0.5)} p75=${pct(0.75)} p90=${pct(0.9)} max=${pct(1)}`,
    );
    console.log('  #  final  cos   vec  note fam  char occ  int  | penal | perfume');
    result.selected.forEach((r, i) => {
      const c = r.breakdown.components;
      const penalties =
        Object.entries(r.breakdown.penalties)
          .map(([k, p]) => `${k}:${p.value}`)
          .join(',') || '-';
      const name = `${r.candidate.facts.name} (${r.candidate.facts.houseName}) [${r.candidate.facts.family}; ${r.candidate.facts.characters.join('/')}]`;
      console.log(
        `  ${i + 1}  ${fmt(r.finalScore)}  ${fmt(r.candidate.similarity)}  ${fmt(c.vector?.value)} ${fmt(c.notes?.value)} ${fmt(c.family?.value)} ${fmt(c.character?.value)} ${fmt(c.occasion?.value)} ${fmt(c.intensity?.value)} | ${penalties} | ${name}`,
      );
    });
  }
}
