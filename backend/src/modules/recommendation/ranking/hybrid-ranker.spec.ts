import { RANKING_CONFIG } from '../../../config/ranking.config';
import { NotePosition, Occasion } from '../../../generated/prisma/enums';
import {
  makeCandidate,
  makeFacts,
  makeProfile,
  occasionScores,
} from '../../../test-utils/fixtures';
import { HybridRanker } from './hybrid-ranker';

describe('HybridRanker', () => {
  const ranker = new HybridRanker(RANKING_CONFIG);

  it('a ocasião muda a ordem: o mesmo par de perfumes inverte entre academia e encontro', () => {
    const fresh = makeCandidate(makeFacts({ name: 'Fresco' }), {
      derived: { occasions: occasionScores({ GYM: 0.95, DATE: 0.2 }) },
    });
    const warm = makeCandidate(makeFacts({ name: 'Quente' }), {
      derived: { occasions: occasionScores({ GYM: 0.15, DATE: 0.95 }) },
    });

    const gym = ranker.rank([warm, fresh], makeProfile({ occasions: [Occasion.GYM] }));
    const date = ranker.rank([fresh, warm], makeProfile({ occasions: [Occasion.DATE] }));

    expect(gym[0].candidate.facts.name).toBe('Fresco');
    expect(date[0].candidate.facts.name).toBe('Quente');
  });

  it('aplica penalidade maior para nota rejeitada no fundo do que na saída', () => {
    const base = makeCandidate(makeFacts({ noteSpecs: [['Oud', NotePosition.BASE, 'Oud']] }));
    const top = makeCandidate(makeFacts({ noteSpecs: [['Oud', NotePosition.TOP, 'Oud']] }));
    const profile = makeProfile({ dislikedNotes: new Set(['n-Oud']) });

    const [rankedBase] = ranker.rank([base], profile);
    const [rankedTop] = ranker.rank([top], profile);

    expect(rankedBase.breakdown.penalties.dislikedNotes.value).toBe(
      RANKING_CONFIG.penalties.dislikedNoteHeartBase,
    );
    expect(rankedTop.breakdown.penalties.dislikedNotes.value).toBe(
      RANKING_CONFIG.penalties.dislikedNoteTopOther,
    );
    expect(rankedBase.finalScore).toBeLessThan(rankedTop.finalScore);
  });

  it('redistribui o peso de critérios que não se aplicam (sem notas, família ou intensidade no perfil)', () => {
    const [ranked] = ranker.rank([makeCandidate(makeFacts())], makeProfile());
    const keys = Object.keys(ranked.breakdown.components).sort();
    expect(keys).toEqual(['occasion', 'vector']);
    expect(ranked.finalScore).toBeGreaterThan(0);
    expect(ranked.finalScore).toBeLessThanOrEqual(1);
  });

  it('premia notas em comum e registra quais casaram', () => {
    const matching = makeCandidate(
      makeFacts({ noteSpecs: [['Vanilla', NotePosition.BASE, 'Gourmand']] }),
    );
    const other = makeCandidate(makeFacts({ noteSpecs: [['Lemon', NotePosition.TOP, 'Citrus']] }));
    const profile = makeProfile({ positiveNotes: new Map([['n-Vanilla', 1]]) });

    const ranked = ranker.rank([other, matching], profile);
    expect(ranked[0].candidate).toBe(matching);
    expect(ranked[0].breakdown.components.notes?.detail?.matchedNotes).toEqual(['Vanilla']);
    expect(ranked[1].breakdown.components.notes?.value).toBe(0);
  });

  it('penaliza perfumes claramente inadequados para a ocasião', () => {
    const [ranked] = ranker.rank(
      [makeCandidate(makeFacts(), { derived: { occasions: occasionScores({ GYM: 0.05 }) } })],
      makeProfile({ occasions: [Occasion.GYM] }),
    );
    expect(ranked.breakdown.penalties.occasionMismatch).toBeDefined();
  });
});
