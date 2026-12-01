import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { RecommendationMode } from '../../../generated/prisma/enums';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import {
  FAMILY_LABELS,
  INTENSITY_LABELS,
  STYLE_DEFINITIONS,
  label,
} from '../../catalog/i18n/labels.pt-BR';
import { buildPreferenceDocument } from '../../embeddings/document.builder';
import { EmbeddingsService } from '../../embeddings/embeddings.service';
import { INTENSITY_TARGETS } from '../../features/intensity.estimator';
import { PreferenceProfile, PreferencesInput } from '../recommendation.types';
import { stylesToCharacters } from './profile.utils';

@Injectable()
export class PreferencesProfileBuilder {
  private readonly logger = new Logger(PreferencesProfileBuilder.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingsService,
  ) {}

  async build(input: PreferencesInput): Promise<PreferenceProfile> {
    if (
      input.families.length === 0 &&
      input.likedNoteIds.length === 0 &&
      input.styles.length === 0
    ) {
      throw new BadRequestException(
        'Informe ao menos uma família, nota ou estilo de que você gosta.',
      );
    }
    const noteIds = [...new Set([...input.likedNoteIds, ...input.dislikedNoteIds])];
    const notes = await this.prisma.note.findMany({ where: { id: { in: noteIds } } });
    if (notes.length !== noteIds.length)
      throw new BadRequestException('Uma ou mais notas informadas não existem.');
    const byId = new Map(notes.map((n) => [n.id, n]));
    const liked = input.likedNoteIds.map((id) => byId.get(id)!);
    const disliked = input.dislikedNoteIds.map((id) => byId.get(id)!);

    const characters = stylesToCharacters(input.styles);
    const document = buildPreferenceDocument({
      families: input.families,
      characters: [...characters.keys()],
      noteNames: liked.map((n) => n.name),
      noteMaterialFamilies: liked.map((n) => n.materialFamily).filter((f): f is string => !!f),
    });

    let queryVector: number[] = [];
    let queryVectorSource: PreferenceProfile['queryVectorSource'] = 'preference-embedding';
    try {
      queryVector = await this.embeddings.embedQuery(document);
    } catch (error) {
      this.logger.warn(
        `Embedding da preferência indisponível; usando fallback estrutural: ${(error as Error).message}`,
      );
      queryVectorSource = 'structural-centroid';
    }

    const summary = [
      input.families.length
        ? `Famílias favoritas: ${input.families.map((f) => label(FAMILY_LABELS, f)).join(', ')}`
        : '',
      input.styles.length
        ? `Estilos preferidos: ${input.styles.map((s) => STYLE_DEFINITIONS[s]?.label ?? s).join(', ')}`
        : '',
      liked.length ? `Notas de que gosta: ${liked.map((n) => n.labelPt ?? n.name).join(', ')}` : '',
      disliked.length
        ? `Notas que quer evitar: ${disliked.map((n) => n.labelPt ?? n.name).join(', ')}`
        : '',
      input.intensity ? `Intensidade desejada: ${INTENSITY_LABELS[input.intensity]}` : '',
    ].filter(Boolean);

    return {
      mode: RecommendationMode.PREFERENCES,
      queryVector,
      positiveNotes: new Map(liked.map((n) => [n.id, 1])),
      noteNames: new Map(notes.map((n) => [n.id, n.labelPt ?? n.name])),
      families: new Map(input.families.map((f) => [f, 1])),
      characters,
      desiredIntensity: input.intensity ? INTENSITY_TARGETS[input.intensity] : null,
      intensityWeightOverride: null,
      dislikedNotes: new Set(disliked.map((n) => n.id)),
      occasions: [],
      excludeIds: new Set(),
      seedIds: [],
      likedVectors: [],
      dislikedVectors: [],
      summary,
      queryVectorSource,
    };
  }
}
