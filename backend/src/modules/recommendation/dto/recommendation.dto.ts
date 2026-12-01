import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  FeedbackType,
  IntensityLevel,
  Occasion,
  RecommendationMode,
} from '../../../generated/prisma/enums';
import { FAMILY_LABELS, STYLE_DEFINITIONS } from '../../catalog/i18n/labels.pt-BR';

export class PreferencesDto {
  @ApiPropertyOptional({
    type: [String],
    example: ['Velvet Sweet', 'Amber & Resin'],
    description: 'Famílias olfativas (chaves de /catalog/meta)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsIn(Object.keys(FAMILY_LABELS), { each: true })
  families: string[] = [];

  @ApiPropertyOptional({ type: [String], description: 'Ids de notas de que gosta' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(15)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  likedNoteIds: string[] = [];

  @ApiPropertyOptional({ type: [String], description: 'Ids de notas de que não gosta' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(15)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  dislikedNoteIds: string[] = [];

  @ApiPropertyOptional({
    type: [String],
    example: ['sweet', 'amber'],
    description: 'Estilos (chaves de /catalog/meta)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ArrayUnique()
  @IsIn(Object.keys(STYLE_DEFINITIONS), { each: true })
  styles: string[] = [];

  @ApiPropertyOptional({ enum: IntensityLevel })
  @IsOptional()
  @IsEnum(IntensityLevel)
  intensity?: IntensityLevel;
}

export class CreateRecommendationDto {
  @ApiProperty({ enum: RecommendationMode })
  @IsEnum(RecommendationMode)
  mode: RecommendationMode;

  @ApiPropertyOptional({ type: [String], description: 'Modo FAVORITES: 1 a 3 ids de perfumes' })
  @ValidateIf((o: CreateRecommendationDto) => o.mode === RecommendationMode.FAVORITES)
  @IsArray()
  @ArrayMinSize(1, { message: 'Selecione ao menos 1 perfume favorito.' })
  @ArrayMaxSize(3, { message: 'Selecione no máximo 3 perfumes favoritos.' })
  @ArrayUnique()
  @IsUUID('all', { each: true })
  favoritePerfumeIds?: string[];

  @ApiPropertyOptional({ type: PreferencesDto, description: 'Modo PREFERENCES' })
  @ValidateIf((o: CreateRecommendationDto) => o.mode === RecommendationMode.PREFERENCES)
  @ValidateNested()
  @Type(() => PreferencesDto)
  preferences?: PreferencesDto;

  @ApiProperty({
    enum: Occasion,
    isArray: true,
    description: 'Ocasiões de uso (obrigatório, uma ou mais)',
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'Selecione ao menos uma ocasião de uso.' })
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsEnum(Occasion, { each: true })
  occasions: Occasion[];
}

export const REFINEMENT_TYPES = [
  'MORE_LIKE_THIS',
  'MORE_SWEET',
  'MORE_FRESH',
  'MORE_INTENSE',
  'OTHER_OCCASION',
] as const;
export type RefinementType = (typeof REFINEMENT_TYPES)[number];

export class RefineRecommendationDto {
  @ApiProperty({ enum: REFINEMENT_TYPES })
  @IsIn(REFINEMENT_TYPES)
  type: RefinementType;

  @ApiPropertyOptional({ description: 'MORE_LIKE_THIS: item de referência' })
  @ValidateIf((o: RefineRecommendationDto) => o.type === 'MORE_LIKE_THIS')
  @IsUUID('all')
  itemId?: string;

  @ApiPropertyOptional({
    enum: Occasion,
    isArray: true,
    description: 'OTHER_OCCASION: novas ocasiões',
  })
  @ValidateIf((o: RefineRecommendationDto) => o.type === 'OTHER_OCCASION')
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsEnum(Occasion, { each: true })
  occasions?: Occasion[];
}

export class FeedbackDto {
  @ApiProperty({ enum: FeedbackType })
  @IsEnum(FeedbackType)
  type: FeedbackType;
}

export class HistoryQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize = 10;
}
