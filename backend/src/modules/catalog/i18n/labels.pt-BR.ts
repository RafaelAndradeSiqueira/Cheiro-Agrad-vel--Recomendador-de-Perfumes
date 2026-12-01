import { IntensityLevel, Occasion } from '../../../generated/prisma/enums';

export const FAMILY_LABELS: Record<string, string> = {
  'Wood & Root': 'Madeiras e Raízes',
  'White Bloom': 'Flores Brancas',
  'Petal Garden': 'Jardim de Pétalas',
  'Green Leaf': 'Folhas Verdes',
  'Velvet Sweet': 'Doce Aveludado',
  'Sunlit Citrus': 'Cítricos Solares',
  'Spice Route': 'Rota das Especiarias',
  'Orchard Fruit': 'Frutas do Pomar',
  'Amber & Resin': 'Âmbar e Resinas',
  'Powder Veil': 'Véu Atalcado',
  'Skin Musk': 'Almíscar de Pele',
  'Smoke & Leather': 'Fumaça e Couro',
  'Salt & Mineral': 'Sal e Minerais',
  'Oud Court': 'Oud',
};

export const CHARACTER_LABELS: Record<string, string> = {
  floral: 'floral',
  warm: 'quente',
  citrusy: 'cítrico',
  fresh: 'fresco',
  sweet: 'doce',
  spicy: 'especiado',
  woody: 'amadeirado',
  fruity: 'frutado',
  earthy: 'terroso',
  creamy: 'cremoso',
  herbal: 'herbal',
  powdery: 'atalcado',
  resinous: 'resinoso',
  musky: 'almiscarado',
  green: 'verde',
  amber: 'ambarado',
  smoky: 'defumado',
  clean: 'limpo',
  salty: 'salgado',
  leathery: 'couro',
  rich: 'encorpado',
};

export const MATERIAL_FAMILY_LABELS: Record<string, string> = {
  Floral: 'florais',
  Gourmand: 'gourmand',
  Fruit: 'frutadas',
  Wood: 'amadeiradas',
  'Aromatic herb': 'aromáticas (ervas)',
  Green: 'verdes',
  Spice: 'especiadas',
  'White floral': 'florais brancas',
  Citrus: 'cítricas',
  'Resin & incense': 'resinosas e incenso',
  Musk: 'almiscaradas',
  'Earth & moss': 'terrosas e musgos',
  'Marine & mineral': 'marinhas e minerais',
  'Smoke & leather': 'defumadas e couro',
  Powdery: 'atalcadas',
  Amber: 'ambaradas',
  Oud: 'de oud',
};

export const SEASON_LABELS: Record<string, string> = {
  spring: 'primavera',
  summer: 'verão',
  autumn: 'outono',
  winter: 'inverno',
};

export const TIME_OF_DAY_LABELS: Record<string, string> = {
  day: 'dia',
  evening: 'fim de tarde e noite',
  night: 'noite e madrugada',
};

export const CONCENTRATION_LABELS: Record<string, string> = {
  'eau-de-cologne': 'Eau de Cologne',
  'eau-de-toilette': 'Eau de Toilette',
  'eau-de-parfum': 'Eau de Parfum',
  parfum: 'Parfum',
  extrait: 'Extrait de Parfum',
  elixir: 'Elixir',
};

export const OCCASION_LABELS: Record<Occasion, string> = {
  WORK: 'Trabalho e ambiente profissional',
  GYM: 'Academia e atividades físicas',
  DAILY: 'Dia a dia',
  DATE: 'Encontros românticos',
  PARTY: 'Festas e baladas',
  FORMAL: 'Eventos formais',
  OUTDOOR: 'Passeios e atividades ao ar livre',
  CASUAL: 'Uso casual',
  SPECIAL: 'Ocasiões especiais',
};

export const OCCASION_SHORT_LABELS: Record<Occasion, string> = {
  WORK: 'Trabalho',
  GYM: 'Academia',
  DAILY: 'Dia a dia',
  DATE: 'Encontro',
  PARTY: 'Festa',
  FORMAL: 'Formal',
  OUTDOOR: 'Ao ar livre',
  CASUAL: 'Casual',
  SPECIAL: 'Ocasião especial',
};

export const INTENSITY_LABELS: Record<IntensityLevel, string> = {
  SOFT: 'suave',
  MODERATE: 'moderada',
  INTENSE: 'intensa',
};

export const STYLE_DEFINITIONS: Record<string, { label: string; characters: string[] }> = {
  sweet: { label: 'Doce', characters: ['sweet', 'creamy'] },
  citrus: { label: 'Cítrico', characters: ['citrusy'] },
  woody: { label: 'Amadeirado', characters: ['woody', 'earthy'] },
  fresh: { label: 'Fresco', characters: ['fresh', 'clean'] },
  fruity: { label: 'Frutado', characters: ['fruity'] },
  amber: { label: 'Ambarado', characters: ['amber', 'resinous', 'warm'] },
  floral: { label: 'Floral', characters: ['floral'] },
  spicy: { label: 'Especiado', characters: ['spicy'] },
  powdery: { label: 'Atalcado', characters: ['powdery'] },
  musky: { label: 'Almiscarado', characters: ['musky'] },
  green: { label: 'Verde e aromático', characters: ['green', 'herbal'] },
  smoky: { label: 'Defumado e couro', characters: ['smoky', 'leathery'] },
  marine: { label: 'Aquático e salgado', characters: ['salty'] },
};

export const label = (map: Record<string, string>, key: string | null | undefined): string =>
  key ? (map[key] ?? key) : '';
