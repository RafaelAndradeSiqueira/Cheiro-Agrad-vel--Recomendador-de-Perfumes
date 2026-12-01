import {
  CHARACTER_LABELS,
  FAMILY_LABELS,
  MATERIAL_FAMILY_LABELS,
  SEASON_LABELS,
  TIME_OF_DAY_LABELS,
} from '../catalog/i18n/labels.pt-BR';

export function describeFeature(key: string): string {
  const [kind, value] = key.includes(':') ? (key.split(/:(.+)/) as [string, string]) : [key, ''];
  switch (kind) {
    case 'char':
      return `caráter ${CHARACTER_LABELS[value] ?? value}`;
    case 'family':
      return `família ${FAMILY_LABELS[value] ?? value}`;
    case 'season':
      return `indicado para ${SEASON_LABELS[value] ?? value}`;
    case 'time':
      return `uso de ${TIME_OF_DAY_LABELS[value] ?? value}`;
    case 'mat':
      return `notas ${MATERIAL_FAMILY_LABELS[value] ?? value} em destaque`;
    case 'conc':
      return 'concentração elevada';
    case 'versatility':
      return 'versátil (várias estações e horários)';
    case 'intensity_high':
      return 'intensidade estimada alta';
    case 'intensity_mid':
      return 'intensidade estimada moderada';
    case 'intensity_low':
      return 'intensidade estimada suave';
    default:
      return key;
  }
}
