import type { FeedbackType, PerfumeCard, RecommendationItem } from '../../api/types';
import { Blotter } from '../../components/Blotter';
import { FeedbackActions } from './FeedbackActions';
import { NotePyramid } from './NotePyramid';
import { OccasionFitList } from './OccasionFitList';
import { ScoreDetails } from './ScoreDetails';

const BLOTTER_DELAY_STEP_MS = 110;

function PerfumeHeading({ perfume, headingId }: { perfume: PerfumeCard; headingId: string }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="label-mono truncate">
        {perfume.house}
        {perfume.concentration && ` · ${perfume.concentration.label}`}
      </p>
      <h3 id={headingId} className="font-display text-2xl leading-tight sm:text-[1.75rem]">
        {perfume.name}
      </h3>
      <p className="text-sm text-muted">
        {perfume.family.label}
        {perfume.secondaryFamily && ` com ${perfume.secondaryFamily.label}`}
        {perfume.intensity && ` · intensidade estimada ${perfume.intensity.label}`}
      </p>
      {perfume.gender && <p className="label-mono">{perfume.gender.label}</p>}
    </div>
  );
}

function Compatibility({ value }: { value: number }) {
  return (
    <div className="shrink-0 text-right">
      <p className="font-mono text-3xl leading-none">{value}%</p>
      <p className="label-mono mt-1">compatível</p>
    </div>
  );
}

interface RecommendationCardProps {
  item: RecommendationItem;
  index: number;
  busy: boolean;
  onFeedback: (type: FeedbackType, isActive: boolean) => void;
  onMoreLikeThis: () => void;
}

export function RecommendationCard({
  item,
  index,
  busy,
  onFeedback,
  onMoreLikeThis,
}: RecommendationCardProps) {
  const { perfume } = item;
  const headingId = `perfume-${item.id}`;

  return (
    <article className="card flex gap-4 p-4 sm:gap-5 sm:p-6" aria-labelledby={headingId}>
      <Blotter
        value={item.compatibility}
        family={perfume.family.key}
        delayMs={index * BLOTTER_DELAY_STEP_MS}
        className="min-h-60 self-stretch"
        label={`Compatibilidade estimada de ${item.compatibility}%, família ${perfume.family.label}`}
      />

      <div className="min-w-0 flex-1 space-y-5">
        <header className="flex items-start justify-between gap-4">
          <PerfumeHeading perfume={perfume} headingId={headingId} />
          <Compatibility value={item.compatibility} />
        </header>

        <p className="leading-relaxed">{item.reason}</p>

        <NotePyramid
          notes={perfume.notes}
          highlightedNames={item.highlightedNotes.map((note) => note.name)}
        />

        <OccasionFitList fits={item.occasionFit} note={item.occasionNote} />

        <FeedbackActions
          active={item.feedback}
          busy={busy}
          onToggle={onFeedback}
          onMoreLikeThis={onMoreLikeThis}
        />

        <ScoreDetails breakdown={item.scoreBreakdown} perfume={perfume} />
      </div>
    </article>
  );
}
