import {
  Briefcase,
  CalendarHeart,
  Dumbbell,
  Gem,
  type LucideIcon,
  PartyPopper,
  Shirt,
  Sparkles,
  Sun,
  Trees,
} from 'lucide-react';
import type { Occasion } from '../api/types';

export const OCCASION_ICONS: Record<Occasion, LucideIcon> = {
  WORK: Briefcase,
  GYM: Dumbbell,
  DAILY: Sun,
  DATE: CalendarHeart,
  PARTY: PartyPopper,
  FORMAL: Gem,
  OUTDOOR: Trees,
  CASUAL: Shirt,
  SPECIAL: Sparkles,
};

export const OCCASION_SHORT: Record<Occasion, string> = {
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

export const REFINEMENT_LABELS: Record<string, string> = {
  MORE_LIKE_THIS: 'mais parecido com um resultado',
  MORE_SWEET: 'mais doce',
  MORE_FRESH: 'mais fresco',
  MORE_INTENSE: 'mais intenso',
  OTHER_OCCASION: 'outra ocasião',
};

export const formatDate = (iso: string): string =>
  new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
