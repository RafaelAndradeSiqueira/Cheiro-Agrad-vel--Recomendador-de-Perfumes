import { BadRequestException, NotFoundException } from '@nestjs/common';
import { RANKING_CONFIG } from '../../config/ranking.config';
import { Occasion, RecommendationMode } from '../../generated/prisma/enums';
import { planRefinement, RefinementSource } from './refinement.planner';

const parent: RefinementSource = {
  mode: RecommendationMode.PREFERENCES,
  input: {
    preferences: {
      families: [],
      likedNoteIds: [],
      dislikedNoteIds: [],
      styles: ['woody'],
      intensity: null,
    },
  },
  occasions: [Occasion.WORK],
  items: [
    { id: 'item-1', perfumeId: 'perfume-1' },
    { id: 'item-2', perfumeId: 'perfume-2' },
  ],
};

describe('planRefinement', () => {
  it('"mais parecido com este" vira Modo 1 com o perfume escolhido como favorito', () => {
    const plan = planRefinement(parent, { type: 'MORE_LIKE_THIS', itemId: 'item-2' });
    expect(plan.mode).toBe(RecommendationMode.FAVORITES);
    expect(plan.input.favoritePerfumeIds).toEqual(['perfume-2']);
    expect(plan.input.modifiers?.excludePerfumeIds).toEqual(['perfume-1', 'perfume-2']);
  });

  it('"mais doce" mantém o pedido original, reforça o caráter e não repete os perfumes mostrados', () => {
    const plan = planRefinement(parent, { type: 'MORE_SWEET' });
    expect(plan.mode).toBe(parent.mode);
    expect(plan.input.preferences).toEqual(parent.input.preferences);
    expect(plan.input.modifiers?.boostCharacters).toEqual(['sweet', 'creamy']);
    expect(plan.input.modifiers?.excludePerfumeIds).toEqual(['perfume-1', 'perfume-2']);
  });

  it('"mais intenso" acumula o ajuste de intensidade', () => {
    const once = planRefinement(parent, { type: 'MORE_INTENSE' });
    const twice = planRefinement({ ...parent, input: once.input }, { type: 'MORE_INTENSE' });
    expect(twice.input.modifiers?.intensityDelta).toBeCloseTo(
      2 * RANKING_CONFIG.modifiers.intensityStep,
    );
  });

  it('"outra ocasião" troca só as ocasiões e recusa as mesmas da original', () => {
    const plan = planRefinement(parent, { type: 'OTHER_OCCASION', occasions: [Occasion.DATE] });
    expect(plan.occasions).toEqual([Occasion.DATE]);
    expect(() =>
      planRefinement(parent, { type: 'OTHER_OCCASION', occasions: [Occasion.WORK] }),
    ).toThrow(BadRequestException);
  });

  it('recusa item que não pertence à recomendação', () => {
    expect(() => planRefinement(parent, { type: 'MORE_LIKE_THIS', itemId: 'outro' })).toThrow(
      NotFoundException,
    );
  });
});
