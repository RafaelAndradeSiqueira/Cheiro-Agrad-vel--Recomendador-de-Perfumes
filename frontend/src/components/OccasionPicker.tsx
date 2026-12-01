import type { Occasion } from '../api/types';
import { OCCASION_ICONS, OCCASION_SHORT } from '../lib/occasions';

const MAX_OCCASIONS = 4;

interface OccasionOption {
  key: Occasion;
  label: string;
  shortLabel: string;
}

interface OccasionPickerProps {
  value: Occasion[];
  onChange: (next: Occasion[]) => void;
  options: OccasionOption[];
  error?: string | null;
  legend?: string;
}

export function OccasionPicker({
  value,
  onChange,
  options,
  error,
  legend = 'Onde você vai usar?',
}: OccasionPickerProps) {
  const limitReached = value.length >= MAX_OCCASIONS;

  const toggle = (occasion: Occasion) => {
    onChange(
      value.includes(occasion) ? value.filter((item) => item !== occasion) : [...value, occasion],
    );
  };

  return (
    <fieldset className="space-y-3" aria-describedby={error ? 'occasion-error' : undefined}>
      <legend className="text-sm font-semibold">
        {legend} <span className="font-normal text-muted">(escolha de 1 a {MAX_OCCASIONS})</span>
      </legend>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {options.map((option) => {
          const Icon = OCCASION_ICONS[option.key];
          const checked = value.includes(option.key);
          return (
            <button
              key={option.key}
              type="button"
              role="checkbox"
              aria-checked={checked}
              title={option.label}
              disabled={!checked && limitReached}
              onClick={() => toggle(option.key)}
              className="chip h-12 justify-start rounded-xl px-3 text-left"
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{option.shortLabel ?? OCCASION_SHORT[option.key]}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <p id="occasion-error" className="text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
