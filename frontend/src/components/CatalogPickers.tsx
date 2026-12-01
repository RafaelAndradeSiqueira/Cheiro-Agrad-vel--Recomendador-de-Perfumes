import { useNoteSearch, usePerfumeSearch } from '../api/hooks';
import type { NoteItem, PerfumeSearchItem } from '../api/types';
import { FamilyDot } from './FamilyDot';
import { SearchCombobox } from './SearchCombobox';

interface PerfumePickerProps {
  selected: PerfumeSearchItem[];
  onChange: (next: PerfumeSearchItem[]) => void;
  max: number;
  label?: string;
  hint?: string;
}

export function PerfumePicker({
  selected,
  onChange,
  max,
  label = 'Perfumes que você usa ou gosta',
  hint,
}: PerfumePickerProps) {
  return (
    <SearchCombobox<PerfumeSearchItem>
      label={label}
      hint={hint}
      placeholder="Busque por nome ou marca, ex.: Libre, Sauvage, Tom Ford"
      selected={selected}
      max={max}
      limitMessage={`Você já escolheu ${max}. Remova um para trocar.`}
      onAdd={(perfume) => onChange([...selected, perfume])}
      onRemove={(id) => onChange(selected.filter((perfume) => perfume.id !== id))}
      useSearch={usePerfumeSearch}
      renderOption={(perfume) => (
        <div className="flex items-center gap-3">
          <FamilyDot family={perfume.family.key} />
          <div className="min-w-0">
            <div className="truncate font-medium">{perfume.name}</div>
            <div className="label-mono truncate">
              {perfume.house} · {perfume.family.label}
            </div>
          </div>
        </div>
      )}
      renderChip={(perfume) => (
        <span className="flex items-center gap-2">
          <FamilyDot family={perfume.family.key} />
          <span className="font-medium">{perfume.name}</span>
          <span className="text-muted">{perfume.house}</span>
        </span>
      )}
    />
  );
}

interface NotePickerProps {
  label: string;
  selected: NoteItem[];
  onChange: (next: NoteItem[]) => void;
  max?: number;
  hint?: string;
  tone?: 'neutral' | 'negative';
}

export function NotePicker({
  label,
  selected,
  onChange,
  max = 15,
  hint,
  tone = 'neutral',
}: NotePickerProps) {
  return (
    <SearchCombobox<NoteItem>
      label={label}
      hint={hint}
      placeholder="Busque uma nota em português ou inglês, ex.: baunilha, bergamota"
      selected={selected}
      max={max}
      chipTone={tone}
      onAdd={(note) => onChange([...selected, note])}
      onRemove={(id) => onChange(selected.filter((note) => note.id !== id))}
      useSearch={useNoteSearch}
      renderOption={(note) => (
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-medium">{note.label}</span>
          {note.label !== note.name && <span className="label-mono">{note.name}</span>}
        </div>
      )}
      renderChip={(note) => <span className="font-medium">{note.label}</span>}
    />
  );
}
