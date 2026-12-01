import type { NoteItem, PerfumeCard } from '../../api/types';

interface NoteRowProps {
  label: string;
  notes: NoteItem[];
  highlighted: Set<string>;
}

function NoteRow({ label, notes, highlighted }: NoteRowProps) {
  if (notes.length === 0) return null;
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-3 py-1.5">
      <dt className="label-mono pt-0.5">{label}</dt>
      <dd className="text-sm leading-relaxed">
        {notes.map((note, index) => (
          <span key={note.id}>
            <span className={highlighted.has(note.name) ? 'font-semibold' : 'text-muted'}>
              {note.label}
            </span>
            {index < notes.length - 1 && <span className="text-muted"> · </span>}
          </span>
        ))}
      </dd>
    </div>
  );
}

interface NotePyramidProps {
  notes: PerfumeCard['notes'];
  highlightedNames: string[];
}

export function NotePyramid({ notes, highlightedNames }: NotePyramidProps) {
  const highlighted = new Set(highlightedNames);
  const otherNotesLabel = notes.top.length > 0 ? 'Outras' : 'Notas';

  return (
    <dl className="border-y border-line py-2">
      <NoteRow label="Saída" notes={notes.top} highlighted={highlighted} />
      <NoteRow label="Coração" notes={notes.heart} highlighted={highlighted} />
      <NoteRow label="Fundo" notes={notes.base} highlighted={highlighted} />
      <NoteRow label={otherNotesLabel} notes={notes.unspecified} highlighted={highlighted} />
    </dl>
  );
}
