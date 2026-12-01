import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { IntensityLevel, Occasion } from '../../../generated/prisma/enums';
import { FAMILY_LABELS, STYLE_DEFINITIONS } from '../../catalog/i18n/labels.pt-BR';

export class UpdateProfileDto {
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsIn(Object.keys(FAMILY_LABELS), { each: true })
  favoriteFamilies?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(15)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  likedNoteIds?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Notas evitadas em TODAS as recomendações' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(15)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  dislikedNoteIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ArrayUnique()
  @IsIn(Object.keys(STYLE_DEFINITIONS), { each: true })
  preferredStyles?: string[];

  @ApiPropertyOptional({ enum: IntensityLevel, nullable: true })
  @IsOptional()
  @IsEnum(IntensityLevel)
  intensity?: IntensityLevel | null;

  @ApiPropertyOptional({ enum: Occasion, isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(9)
  @ArrayUnique()
  @IsEnum(Occasion, { each: true })
  preferredOccasions?: Occasion[];
}
