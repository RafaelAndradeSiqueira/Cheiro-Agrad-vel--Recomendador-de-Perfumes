import { RecommendationMode, RecommendationStatus } from '../../generated/prisma/enums';
import { ExplanationCandidate, ExplanationInput, ItemExplanation } from './explanation.types';

const joinPt = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;

export function templateExplanation(
  candidate: ExplanationCandidate,
  mode: RecommendationMode,
): ItemExplanation {
  const label = (name: string) => candidate.noteLabels[name] ?? name;
  const sentences: string[] = [];

  if (candidate.matchedNotes.length) {
    const notes = candidate.matchedNotes.slice(0, 4).map(label);
    sentences.push(
      mode === RecommendationMode.FAVORITES
        ? `Compartilha com seus favoritos as notas de ${joinPt(notes)}.`
        : `Traz ${joinPt(notes)}, ${notes.length > 1 ? 'notas' : 'nota'} que você indicou gostar.`,
    );
  }
  const where =
    mode === RecommendationMode.FAVORITES
      ? 'presente nos perfumes que você já usa'
      : 'uma das suas preferidas';
  if (candidate.matchedFamily?.as === 'primary') {
    sentences.push(`É da família ${candidate.matchedFamily.label}, ${where}.`);
  } else if (candidate.matchedFamily?.as === 'secondary') {
    sentences.push(
      `Da família ${candidate.family}, com nuances de ${candidate.matchedFamily.label}, ${where}.`,
    );
  } else {
    sentences.push(`Família olfativa: ${candidate.family}.`);
  }
  if (candidate.matchedCharacters.length) {
    sentences.push(`Tem caráter ${joinPt(candidate.matchedCharacters)}, alinhado ao seu perfil.`);
  } else if (candidate.vectorMatch !== null && candidate.vectorMatch >= 0.5) {
    sentences.push('O perfil olfativo geral é semelhante ao que você procura.');
  }
  if (candidate.dislikedNotesPresent.length) {
    sentences.push(
      `Atenção: contém ${joinPt(candidate.dislikedNotesPresent.map(label))}, que você prefere evitar.`,
    );
  }

  const occasionParts = candidate.occasions.map((o) => {
    if (o.fit >= 0.6)
      return `boa escolha para ${o.label.toLowerCase()}${o.positive.length ? ` (${joinPt(o.positive.slice(0, 2))})` : ''}`;
    if (o.fit >= 0.4) return `adequação moderada para ${o.label.toLowerCase()}`;
    return `pouco indicado para ${o.label.toLowerCase()}${o.negative.length ? ` (${joinPt(o.negative.slice(0, 2))})` : ''}`;
  });
  const occasionNote = occasionParts.length
    ? `${occasionParts.join('; ').replace(/^./, (c) => c.toUpperCase())}.`
    : '';

  return {
    reason: sentences.join(' '),
    occasionNote,
    highlightedNotes: candidate.matchedNotes.slice(0, 4),
  };
}

export function templateSummary(input: ExplanationInput): string {
  const occasions = joinPt(input.occasions.map((o) => o.label.toLowerCase()));
  const n = input.candidates.length;
  if (input.status === RecommendationStatus.INSUFFICIENT) {
    return n === 0
      ? `Não encontramos perfumes com relevância suficiente para o seu perfil e para ${occasions}. Tente ampliar as preferências ou escolher outra ocasião.`
      : `Encontramos apenas ${n} perfume${n > 1 ? 's' : ''} com relevância suficiente para o seu perfil e para ${occasions}. Ampliar as preferências pode trazer mais opções.`;
  }
  return `Selecionamos ${n} perfumes do catálogo alinhados ao seu perfil para ${occasions}, equilibrando semelhança e variedade.`;
}
