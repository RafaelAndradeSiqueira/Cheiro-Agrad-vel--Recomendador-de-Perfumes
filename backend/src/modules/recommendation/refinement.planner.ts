import { BadRequestException, NotFoundException } from '@nestjs/common';
import { RANKING_CONFIG } from '../../config/ranking.config';
import { Occasion, RecommendationMode } from '../../generated/prisma/enums';
import { RefineRecommendationDto, RefinementType } from './dto/recommendation.dto';
import { StoredInput } from './recommendation.repository';
import { RecommendationModifiers } from './recommendation.types';

export interface RefinementSource {
  mode: RecommendationMode;
  input: StoredInput;
  occasions: Occasion[];
  items: { id: string; perfumeId: string }[];
}

export interface RecommendationPlan {
  mode: RecommendationMode;
  input: StoredInput;
  occasions: Occasion[];
}

const CHARACTERS_TO_BOOST: Partial<Record<RefinementType, string[]>> = {
  MORE_SWEET: ['sweet', 'creamy'],
  MORE_FRESH: ['fresh', 'clean', 'citrusy'],
};

const unique = <T>(items: T[]): T[] => [...new Set(items)];

function sameOccasions(a: Occasion[], b: Occasion[]): boolean {
  return a.length === b.length && a.every((occasion) => b.includes(occasion));
}

export function planRefinement(
  parent: RefinementSource,
  request: RefineRecommendationDto,
): RecommendationPlan {
  const shownPerfumeIds = parent.items.map((item) => item.perfumeId);
  const modifiers: RecommendationModifiers = parent.input.modifiers ?? {};
  const modifiersExcludingShown: RecommendationModifiers = {
    ...modifiers,
    excludePerfumeIds: unique([...(modifiers.excludePerfumeIds ?? []), ...shownPerfumeIds]),
  };
  const repeatWith = (nextModifiers: RecommendationModifiers): RecommendationPlan => ({
    mode: parent.mode,
    occasions: parent.occasions,
    input: { ...parent.input, modifiers: nextModifiers },
  });

  switch (request.type) {
    case 'MORE_LIKE_THIS': {
      const item = parent.items.find((candidate) => candidate.id === request.itemId);
      if (!item) throw new NotFoundException('Item não encontrado nesta recomendação.');
      return {
        mode: RecommendationMode.FAVORITES,
        occasions: parent.occasions,
        input: {
          favoritePerfumeIds: [item.perfumeId],
          modifiers: { excludePerfumeIds: shownPerfumeIds },
        },
      };
    }

    case 'MORE_SWEET':
    case 'MORE_FRESH':
      return repeatWith({
        ...modifiersExcludingShown,
        boostCharacters: unique([
          ...(modifiers.boostCharacters ?? []),
          ...(CHARACTERS_TO_BOOST[request.type] ?? []),
        ]),
      });

    case 'MORE_INTENSE':
      return repeatWith({
        ...modifiersExcludingShown,
        intensityDelta: (modifiers.intensityDelta ?? 0) + RANKING_CONFIG.modifiers.intensityStep,
      });

    case 'OTHER_OCCASION': {
      const occasions = request.occasions ?? [];
      if (sameOccasions(occasions, parent.occasions)) {
        throw new BadRequestException('Escolha ocasiões diferentes das da recomendação original.');
      }
      return { ...repeatWith(modifiers), occasions };
    }
  }
}
