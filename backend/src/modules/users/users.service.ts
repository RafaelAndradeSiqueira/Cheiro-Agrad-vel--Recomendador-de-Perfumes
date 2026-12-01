import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CatalogService } from '../catalog/catalog.service';
import { FAMILY_LABELS, label } from '../catalog/i18n/labels.pt-BR';
import { UpdateProfileDto } from './dto/profile.dto';

const MAX_FAVORITES = 20;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogService,
  ) {}

  async getProfile(userId: string) {
    const [user, profile] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, displayName: true, createdAt: true },
      }),
      this.prisma.userPreferenceProfile.findUnique({ where: { userId } }),
    ]);
    if (!user) throw new NotFoundException('Usuário não encontrado.');
    const [likedNotes, dislikedNotes] = await Promise.all([
      this.catalog.getNotesByIds(profile?.likedNoteIds ?? []),
      this.catalog.getNotesByIds(profile?.dislikedNoteIds ?? []),
    ]);
    return {
      user,
      preferences: {
        favoriteFamilies: (profile?.favoriteFamilies ?? []).map((key) => ({
          key,
          label: label(FAMILY_LABELS, key),
        })),
        likedNotes,
        dislikedNotes,
        preferredStyles: profile?.preferredStyles ?? [],
        intensity: profile?.intensity ?? null,
        preferredOccasions: profile?.preferredOccasions ?? [],
        updatedAt: profile?.updatedAt ?? null,
      },
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const noteIds = [...new Set([...(dto.likedNoteIds ?? []), ...(dto.dislikedNoteIds ?? [])])];
    if (noteIds.length) {
      const count = await this.prisma.note.count({ where: { id: { in: noteIds } } });
      if (count !== noteIds.length)
        throw new BadRequestException('Uma ou mais notas informadas não existem.');
    }
    const overlap = (dto.likedNoteIds ?? []).filter((id) =>
      (dto.dislikedNoteIds ?? []).includes(id),
    );
    if (overlap.length)
      throw new BadRequestException(
        'Uma nota não pode estar ao mesmo tempo em "gosto" e "não gosto".',
      );

    const data = {
      favoriteFamilies: dto.favoriteFamilies,
      likedNoteIds: dto.likedNoteIds,
      dislikedNoteIds: dto.dislikedNoteIds,
      preferredStyles: dto.preferredStyles,
      intensity: dto.intensity,
      preferredOccasions: dto.preferredOccasions,
    };
    await this.prisma.userPreferenceProfile.upsert({
      where: { userId },
      create: { userId, ...data, intensity: dto.intensity ?? null },
      update: data,
    });
    return this.getProfile(userId);
  }

  async listFavorites(userId: string) {
    const rows = await this.prisma.userFavoritePerfume.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      include: {
        perfume: {
          select: { id: true, name: true, family: true, house: { select: { name: true } } },
        },
      },
    });
    return rows.map((row) => ({
      id: row.perfume.id,
      name: row.perfume.name,
      house: row.perfume.house.name,
      family: { key: row.perfume.family, label: label(FAMILY_LABELS, row.perfume.family) },
      addedAt: row.createdAt,
    }));
  }

  async addFavorite(userId: string, perfumeId: string) {
    const exists = await this.prisma.perfume.count({ where: { id: perfumeId } });
    if (!exists) throw new NotFoundException('Perfume não encontrado.');
    const total = await this.prisma.userFavoritePerfume.count({ where: { userId } });
    if (total >= MAX_FAVORITES)
      throw new BadRequestException(`Limite de ${MAX_FAVORITES} perfumes favoritos atingido.`);
    await this.prisma.userFavoritePerfume.upsert({
      where: { userId_perfumeId: { userId, perfumeId } },
      create: { userId, perfumeId },
      update: {},
    });
    return this.listFavorites(userId);
  }

  async removeFavorite(userId: string, perfumeId: string) {
    await this.prisma.userFavoritePerfume.deleteMany({ where: { userId, perfumeId } });
    return this.listFavorites(userId);
  }
}
