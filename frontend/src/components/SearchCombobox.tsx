import { Loader2, Search, X } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import { useDebounced } from '../lib/useDebounced';

interface SearchComboboxProps<T extends { id: string }> {
  label: string;
  placeholder: string;
  selected: T[];
  max: number;
  onAdd: (item: T) => void;
  onRemove: (id: string) => void;
  useSearch: (query: string) => { data?: T[]; isFetching: boolean };
  renderOption: (item: T) => ReactNode;
  renderChip: (item: T) => ReactNode;
  hint?: string;
  limitMessage?: string;
  chipTone?: 'neutral' | 'negative';
}

export function SearchCombobox<T extends { id: string }>({
  label,
  placeholder,
  selected,
  max,
  onAdd,
  onRemove,
  useSearch,
  renderOption,
  renderChip,
  hint,
  limitMessage,
  chipTone = 'neutral',
}: SearchComboboxProps<T>) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const debounced = useDebounced(query.trim(), 220);
  const { data, isFetching } = useSearch(debounced);
  const selectedIds = new Set(selected.map((s) => s.id));
  const options = (data ?? []).filter((item) => !selectedIds.has(item.id));
  const full = selected.length >= max;
  const showList = open && !full && debounced.length >= 2;

  const choose = (item: T) => {
    onAdd(item);
    setQuery('');
    setActive(0);
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-2">
      <label htmlFor={`${id}-input`} className="block text-sm font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}

      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={`${label}: selecionados`}>
          {selected.map((item) => (
            <li
              key={item.id}
              className={`inline-flex items-center gap-2 rounded-full border py-1 pl-3 pr-1 text-sm ${
                chipTone === 'negative' ? 'border-danger/40 bg-danger/5' : 'border-line bg-surface'
              }`}
            >
              {renderChip(item)}
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                className="grid size-7 place-items-center rounded-full text-muted hover:bg-paper hover:text-ink"
                aria-label="Remover"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <input
          ref={inputRef}
          id={`${id}-input`}
          className="field pl-9"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-describedby={hint ? `${id}-hint` : undefined}
          aria-activedescendant={showList && options[active] ? `${id}-opt-${active}` : undefined}
          placeholder={full ? (limitMessage ?? `Limite de ${max} atingido`) : placeholder}
          disabled={full}
          value={query}
          autoComplete="off"
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(a + 1, Math.max(0, options.length - 1)));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === 'Enter' && showList && options[active]) {
              e.preventDefault();
              choose(options[active]);
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
        />
        {isFetching && (
          <Loader2
            className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted"
            aria-hidden
          />
        )}

        {showList && (
          <ul
            id={`${id}-list`}
            role="listbox"
            className="card absolute z-20 mt-2 max-h-72 w-full overflow-auto p-1 shadow-lg shadow-black/5"
          >
            {options.length === 0 && !isFetching && (
              <li className="px-3 py-2.5 text-sm text-muted">
                Nada encontrado para “{debounced}”.
              </li>
            )}
            {options.map((item, index) => (
              <li
                key={item.id}
                id={`${id}-opt-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(item);
                }}
                onMouseEnter={() => setActive(index)}
                className={`cursor-pointer rounded-lg px-3 py-2 ${index === active ? 'bg-paper' : ''}`}
              >
                {renderOption(item)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
