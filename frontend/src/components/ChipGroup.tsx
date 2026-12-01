import type { ReactNode } from 'react';

interface ChipGroupProps<K extends string> {
  legend: string;
  options: { key: K; label: string }[];
  value: K[];
  onChange: (next: K[]) => void;
  max?: number;
  description?: string;
  renderLeading?: (key: K) => ReactNode;
}

export function ChipGroup<K extends string>({
  legend,
  options,
  value,
  onChange,
  max,
  description,
  renderLeading,
}: ChipGroupProps<K>) {
  const limitReached = max !== undefined && value.length >= max;

  const toggle = (key: K) => {
    onChange(value.includes(key) ? value.filter((item) => item !== key) : [...value, key]);
  };

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{legend}</legend>
      {description && <p className="text-sm text-muted">{description}</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        {options.map((option) => {
          const pressed = value.includes(option.key);
          return (
            <button
              key={option.key}
              type="button"
              className="chip"
              aria-pressed={pressed}
              disabled={!pressed && limitReached}
              onClick={() => toggle(option.key)}
            >
              {renderLeading?.(option.key)}
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
