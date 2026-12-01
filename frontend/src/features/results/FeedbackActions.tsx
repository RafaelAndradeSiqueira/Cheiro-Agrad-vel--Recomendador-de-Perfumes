import { Check, Sparkles, ThumbsDown, ThumbsUp, type LucideIcon } from 'lucide-react';
import type { FeedbackType } from '../../api/types';

const FEEDBACK_BUTTONS: { type: FeedbackType; label: string; Icon: LucideIcon }[] = [
  { type: 'LIKE', label: 'Gostei', Icon: ThumbsUp },
  { type: 'DISLIKE', label: 'Não gostei', Icon: ThumbsDown },
  { type: 'ALREADY_KNOWN', label: 'Já conheço', Icon: Check },
];

interface FeedbackActionsProps {
  active: FeedbackType[];
  busy: boolean;
  onToggle: (type: FeedbackType, isActive: boolean) => void;
  onMoreLikeThis: () => void;
}

export function FeedbackActions({ active, busy, onToggle, onMoreLikeThis }: FeedbackActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {FEEDBACK_BUTTONS.map(({ type, label, Icon }) => {
        const isActive = active.includes(type);
        return (
          <button
            key={type}
            type="button"
            className="chip"
            aria-pressed={isActive}
            disabled={busy}
            onClick={() => onToggle(type, isActive)}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        );
      })}
      <button type="button" className="chip" disabled={busy} onClick={onMoreLikeThis}>
        <Sparkles className="size-4" aria-hidden />
        Mais parecidos com este
      </button>
    </div>
  );
}
