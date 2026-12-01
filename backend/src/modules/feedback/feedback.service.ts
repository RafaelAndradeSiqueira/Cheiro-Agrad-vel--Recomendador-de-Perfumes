import { Injectable, NotFoundException } from '@nestjs/common';
import { FeedbackType } from '../../generated/prisma/enums';
import { PrismaService } from '../../infra/prisma/prisma.service';

const OPPOSITE: Partial<Record<FeedbackType, FeedbackType>> = {
  LIKE: FeedbackType.DISLIKE,
  DISLIKE: FeedbackType.LIKE,
};

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertOwnership(userId: string, requestId: string, itemId: string): Promise<void> {
    const item = await this.prisma.recommendationItem.findFirst({
      where: { id: itemId, requestId, request: { userId } },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Item de recomendação não encontrado.');
  }

  async set(
    userId: string,
    requestId: string,
    itemId: string,
    type: FeedbackType,
  ): Promise<FeedbackType[]> {
    await this.assertOwnership(userId, requestId, itemId);
    const opposite = OPPOSITE[type];
    await this.prisma.$transaction(async (tx) => {
      if (opposite)
        await tx.recommendationFeedback.deleteMany({ where: { userId, itemId, type: opposite } });
      await tx.recommendationFeedback.upsert({
        where: { userId_itemId_type: { userId, itemId, type } },
        create: { userId, itemId, type },
        update: {},
      });
    });
    return this.current(userId, itemId);
  }

  async remove(
    userId: string,
    requestId: string,
    itemId: string,
    type: FeedbackType,
  ): Promise<FeedbackType[]> {
    await this.assertOwnership(userId, requestId, itemId);
    await this.prisma.recommendationFeedback.deleteMany({ where: { userId, itemId, type } });
    return this.current(userId, itemId);
  }

  private async current(userId: string, itemId: string): Promise<FeedbackType[]> {
    const rows = await this.prisma.recommendationFeedback.findMany({
      where: { userId, itemId },
      select: { type: true },
    });
    return rows.map((r) => r.type);
  }
}
