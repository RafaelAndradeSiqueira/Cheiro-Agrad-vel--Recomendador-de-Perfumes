import { useCatalogMeta } from '../../api/hooks';
import type { IntensityLevel, NoteItem } from '../../api/types';
import { NotePicker } from '../../components/CatalogPickers';
import { ChipGroup } from '../../components/ChipGroup';
import { FamilyDot } from '../../components/FamilyDot';
import { StepHeading } from './StepHeading';

export interface PreferencesState {
  families: string[];
  styles: string[];
  likedNotes: NoteItem[];
  dislikedNotes: NoteItem[];
  intensity: IntensityLevel | null;
}

export const EMPTY_PREFERENCES: PreferencesState = {
  families: [],
  styles: [],
  likedNotes: [],
  dislikedNotes: [],
  intensity: null,
};

export function hasAnyPositivePreference(preferences: PreferencesState): boolean {
  return (
    preferences.families.length + preferences.styles.length + preferences.likedNotes.length > 0
  );
}

interface PreferencesStepProps {
  value: PreferencesState;
  onChange: (next: PreferencesState) => void;
}

export function PreferencesStep({ value, onChange }: PreferencesStepProps) {
  const { data: meta } = useCatalogMeta();
  const update = <K extends keyof PreferencesState>(key: K, next: PreferencesState[K]) =>
    onChange({ ...value, [key]: next });

  const intensityOptions = [...(meta?.intensityLevels ?? []), { key: null, label: 'tanto faz' }];

  return (
    <>
      <StepHeading
        step={1}
        title="Suas preferências"
        hint="Preencha o que souber; nenhum campo é obrigatório sozinho."
      />

      <ChipGroup
        legend="Famílias olfativas favoritas"
        options={meta?.families ?? []}
        value={value.families}
        onChange={(families) => update('families', families)}
        max={5}
        renderLeading={(key) => <FamilyDot family={key} />}
      />

      <ChipGroup
        legend="Estilos que você prefere"
        options={meta?.styles ?? []}
        value={value.styles}
        onChange={(styles) => update('styles', styles)}
        max={6}
      />

      <NotePicker
        label="Notas de que você gosta"
        selected={value.likedNotes}
        onChange={(notes) => update('likedNotes', notes)}
      />

      <NotePicker
        label="Notas que você não gosta"
        hint="Perfumes com essas notas perdem pontos, mais ainda quando elas estão no coração ou no fundo."
        selected={value.dislikedNotes}
        onChange={(notes) => update('dislikedNotes', notes)}
        tone="negative"
      />

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Intensidade</legend>
        <div className="flex flex-wrap gap-2">
          {intensityOptions.map((option) => (
            <button
              key={option.key ?? 'any'}
              type="button"
              role="radio"
              aria-checked={value.intensity === option.key}
              className="chip capitalize"
              onClick={() => update('intensity', option.key)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
