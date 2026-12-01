import type { RecommendationItem } from '../../api/types';

function FitBar({ label, score }: { label: string; score: number }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-24 shrink-0 text-sm">{label}</span>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
        <span className="block h-full rounded-full bg-ink" style={{ width: `${score}%` }} />
      </span>
      <span className="w-10 text-right font-mono text-sm">{score}%</span>
    </div>
  );
}

interface OccasionFitListProps {
  fits: RecommendationItem['occasionFit'];
  note: string | null;
}

export function OccasionFitList({ fits, note }: OccasionFitListProps) {
  return (
    <div className="space-y-2">
      {fits.map((fit) => (
        <FitBar key={fit.occasion} label={fit.label} score={fit.score} />
      ))}
      {note && <p className="pt-1 text-sm text-muted">{note}</p>}
    </div>
  );
}
