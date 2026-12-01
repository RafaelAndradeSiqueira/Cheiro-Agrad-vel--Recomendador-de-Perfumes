interface StepHeadingProps {
  step: number;
  title: string;
  hint?: string;
}

export function StepHeading({ step, title, hint }: StepHeadingProps) {
  return (
    <div className="flex items-baseline gap-3">
      <span className="font-mono text-sm text-muted" aria-hidden>
        {step}
      </span>
      <div>
        <h2 className="font-display text-2xl">{title}</h2>
        {hint && <p className="text-sm text-muted">{hint}</p>}
      </div>
    </div>
  );
}
