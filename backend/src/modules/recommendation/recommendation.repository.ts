import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import {
  ExplanationSource,
  Occasion,
  RecommendationMode,
  RecommendationStatus,
} from '../../generated/prisma/enums';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { PreferencesInput, RecommendationModifiers } from './recommendation.types';

export interface StoredInput {
  favoritePerfumeIds?: string[];
  preferences?: PreferencesInput;
  modifiers?: RecommendationModifiers;
}

export interface NewRecommendation {
  userId: string;
  mode: RecommendationMode;
  input: StoredInput;
  occasions: Occasion[];
  parentRequestId: string | null;
  refinement: string | null;
  status: RecommendationStatus;
  summary: string;
  rankingVersion: string;
  classifierVersion: string;
  embeddingModel: string;
  explanationSource: ExplanationSource;
  llmModel: string | null;
  items: {
    perfumeId: string;
    rank: number;
    finalScore: number;
    compatibility: number;
    scoreBreakdown: unknown;
    occasionFit: unknown;
    reason: string;
    occasionNote: string | null;
    highlightedNotes: string[];
  }[];
}

const withItems = (userId: string) =>
  ({
    items: {
      orderBy: { rank: 'asc' },
      include: { feedback: { where: { userId }, select: { type: true } } },
    },
  }) satisfies Prisma.RecommendationRequestInclude;

export type RecommendationRecord = Prisma.RecommendationRequestGetPayload<{
  include: ReturnType<typeof withItems>;
}>;

@Injectable()
export class RecommendationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(data: NewRecommendation): Promise<string> {
    const created = await this.prisma.recommendationRequest.create({
      data: {
        userId: data.userId,
        mode: data.mode,
        input: data.input as unknown as Prisma.InputJsonValue,
        occasions: data.occasions,
        parentRequestId: data.parentRequestId,
        refinement: data.refinement,
        status: data.status,
        summary: data.summary,
        rankingVersion: data.rankingVersion,
        classifierVersion: data.classifierVersion,
        embeddingModel: data.embeddingModel,
        explanationSource: data.explanationSource,
        llmModel: data.llmModel,
        items: {
          createMany: {
            data: data.items.map((item) => ({
              ...item,
              scoreBreakdown: item.scoreBreakdown as Prisma.InputJsonValue,
              occasionFit: item.occasionFit as Prisma.InputJsonValue,
            })),
          },
        },
      },
      select: { id: true },
    });
    return created.id;
  }

  findOwned(userId: string, id: string): Promise<RecommendationRecord | null> {
    return this.prisma.recommendationRequest.findFirst({
      where: { id, userId },
      include: withItems(userId),
    });
  }

  async listOwned(userId: string, page: number, pageSize: number) {
    const [total, rows] = await Promise.all([
      this.prisma.recommendationRequest.count({ where: { userId } }),
      this.prisma.recommendationRequest.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          items: {
            orderBy: { rank: 'asc' },
            take: 3,
            select: {
              compatibility: true,
              perfume: {
                select: { id: true, name: true, family: true, house: { select: { name: true } } },
              },
            },
          },
          _count: { select: { items: true } },
        },
      }),
    ]);
    return { total, rows };
  }
}
