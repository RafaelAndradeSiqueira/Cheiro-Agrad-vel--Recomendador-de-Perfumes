import { ExternalLink } from 'lucide-react';
import type { PerfumeCard, ScoreBreakdown } from '../../api/types';

const CRITERIA_LABELS: Record<string, string> = {
  vector: 'Semelhança olfativa geral',
  notes: 'Notas em comum',
  family: 'Família olfativa',
  character: 'Caráter / acordes',
  occasion: 'Adequação à ocasião',
  intensity: 'Intensidade estimada',
  feedback: 'Parecido com o que você aprovou',
};

const PENALTY_LABELS: Record<string, string> = {
  dislikedNotes: 'Notas que você evita',
  occasionMismatch: 'Pouco adequado à ocasião',
  similarToDisliked: 'Parecido com algo que você reprovou',
};

const asPercent = (value: number | undefined) => Math.round((value ?? 0) * 100);

interface ScoreDetailsProps {
  breakdown: ScoreBreakdown;
  perfume: PerfumeCard;
}

export function ScoreDetails({ breakdown, perfume }: ScoreDetailsProps) {
  const criteria = Object.entries(breakdown.components);
  const penalties = Object.entries(breakdown.penalties);
  const dataSource = perfume.attribution.split(' (')[0];

  return (
    <details className="group text-sm">
      <summary className="cursor-pointer select-none font-semibold text-muted hover:text-ink">
        Como calculamos
      </summary>
      <div className="mt-3 space-y-3">
        <table className="w-full text-left">
          <caption className="sr-only">Critérios do ranking</caption>
          <thead>
            <tr className="label-mono">
              <th className="pb-1 font-normal">Critério</th>
              <th className="pb-1 text-right font-normal">Peso</th>
              <th className="pb-1 text-right font-normal">Nota</th>
            </tr>
          </thead>
          <tbody className="font-mono text-[0.8125rem]">
            {criteria.map(([key, criterion]) => (
              <tr key={key} className="border-t border-line">
                <td className="py-1 font-sans">{CRITERIA_LABELS[key] ?? key}</td>
                <td className="py-1 text-right">{asPercent(criterion?.weight)}</td>
                <td className="py-1 text-right">{asPercent(criterion?.value)}</td>
              </tr>
            ))}
            {penalties.map(([key, penalty]) => (
              <tr key={key} className="border-t border-line text-danger">
                <td className="py-1 font-sans">{PENALTY_LABELS[key] ?? key}</td>
                <td className="py-1 text-right">—</td>
                <td className="py-1 text-right">−{asPercent(penalty.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-muted">
          A compatibilidade é a média ponderada dos critérios menos as penalidades. Dados de{' '}
          {dataSource}.{' '}
          <a
            href={perfume.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-ink"
          >
            Ver na Scento <ExternalLink className="size-3" aria-hidden />
          </a>
        </p>
      </div>
    </details>
  );
}
