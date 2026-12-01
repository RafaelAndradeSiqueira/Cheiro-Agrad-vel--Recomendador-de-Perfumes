import { Injectable } from '@nestjs/common';
import { FeedbackType } from '../../generated/prisma/enums';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { UserSignals } from './recommendation.types';

@Injectable()
export class UserSignalsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async load(userId: string): Promise<UserSignals> {
    const [feedback, profile] = await Promise.all([
      this.prisma.recommendationFeedback.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
        select: { type: true, item: { select: { perfumeId: true } } },
      }),
      this.prisma.userPreferenceProfile.findUnique({
        where: { userId },
        select: { dislikedNoteIds: true },
      }),
    ]);

    const opinion = new Map<string, FeedbackType>();
    const known = new Set<string>();
    for (const entry of feedback) {
      if (entry.type === FeedbackType.ALREADY_KNOWN) known.add(entry.item.perfumeId);
      else opinion.set(entry.item.perfumeId, entry.type);
    }
    const idsWith = (type: FeedbackType) =>
      [...opinion.entries()].filter(([, t]) => t === type).map(([id]) => id);

    return {
      likedPerfumeIds: idsWith(FeedbackType.LIKE),
      dislikedPerfumeIds: idsWith(FeedbackType.DISLIKE),
      knownPerfumeIds: [...known],
      savedDislikedNoteIds: profile?.dislikedNoteIds ?? [],
    };
  }
}
