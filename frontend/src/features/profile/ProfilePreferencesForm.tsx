import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client';
import { useCatalogMeta, useUpdateProfile } from '../../api/hooks';
import type { IntensityLevel, NoteItem, Occasion, Profile } from '../../api/types';
import { NotePicker } from '../../components/CatalogPickers';
import { ChipGroup } from '../../components/ChipGroup';
import { FamilyDot } from '../../components/FamilyDot';
import { ErrorNotice, useToast } from '../../components/Feedback';
import { OccasionPicker } from '../../components/OccasionPicker';

interface ProfilePreferences {
  families: string[];
  styles: string[];
  likedNotes: NoteItem[];
  dislikedNotes: NoteItem[];
  intensity: IntensityLevel | null;
  occasions: Occasion[];
}

function fromProfile(profile: Profile): ProfilePreferences {
  const saved = profile.preferences;
  return {
    families: saved.favoriteFamilies.map((family) => family.key),
    styles: saved.preferredStyles,
    likedNotes: saved.likedNotes,
    dislikedNotes: saved.dislikedNotes,
    intensity: saved.intensity,
    occasions: saved.preferredOccasions,
  };
}

function toUpdatePayload(preferences: ProfilePreferences) {
  return {
    favoriteFamilies: preferences.families,
    preferredStyles: preferences.styles,
    likedNoteIds: preferences.likedNotes.map((note) => note.id),
    dislikedNoteIds: preferences.dislikedNotes.map((note) => note.id),
    preferredOccasions: preferences.occasions,
    ...(preferences.intensity ? { intensity: preferences.intensity } : {}),
  };
}

export function ProfilePreferencesForm({ profile }: { profile: Profile }) {
  const toast = useToast();
  const { data: meta } = useCatalogMeta();
  const update = useUpdateProfile();
  const [preferences, setPreferences] = useState(() => fromProfile(profile));

  const set = <K extends keyof ProfilePreferences>(key: K, value: ProfilePreferences[K]) =>
    setPreferences((current) => ({ ...current, [key]: value }));

  const toggleIntensity = (level: IntensityLevel) =>
    set('intensity', preferences.intensity === level ? null : level);

  const save = (event: FormEvent) => {
    event.preventDefault();
    update.mutate(toUpdatePayload(preferences), {
      onSuccess: () => toast('Preferências salvas'),
    });
  };

  const saveError =
    update.error instanceof ApiError ? update.error.message : 'Não foi possível salvar.';

  return (
    <form onSubmit={save} className="space-y-8" noValidate>
      <header className="space-y-2">
        <h1 className="font-display text-4xl">Perfil</h1>
        <p className="text-muted">
          {profile.user.displayName} · {profile.user.email}
        </p>
      </header>

      <p className="text-sm text-muted">
        Estas preferências já vêm preenchidas em novas recomendações. As notas que você evita valem
        para todas elas, inclusive as feitas a partir dos seus perfumes.
      </p>

      <ChipGroup
        legend="Famílias favoritas"
        options={meta?.families ?? []}
        value={preferences.families}
        onChange={(families) => set('families', families)}
        max={5}
        renderLeading={(key) => <FamilyDot family={key} />}
      />

      <ChipGroup
        legend="Estilos preferidos"
        options={meta?.styles ?? []}
        value={preferences.styles}
        onChange={(styles) => set('styles', styles)}
        max={6}
      />

      <NotePicker
        label="Notas de que você gosta"
        selected={preferences.likedNotes}
        onChange={(notes) => set('likedNotes', notes)}
      />

      <NotePicker
        label="Notas que você evita"
        selected={preferences.dislikedNotes}
        onChange={(notes) => set('dislikedNotes', notes)}
        tone="negative"
      />

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Intensidade preferida</legend>
        <div className="flex flex-wrap gap-2">
          {(meta?.intensityLevels ?? []).map((level) => (
            <button
              key={level.key}
              type="button"
              role="radio"
              aria-checked={preferences.intensity === level.key}
              className="chip capitalize"
              onClick={() => toggleIntensity(level.key)}
            >
              {level.label}
            </button>
          ))}
        </div>
      </fieldset>

      <OccasionPicker
        legend="Ocasiões em que você mais usa perfume"
        value={preferences.occasions}
        onChange={(occasions) => set('occasions', occasions)}
        options={meta?.occasions ?? []}
      />

      {update.error && <ErrorNotice message={saveError} />}
      <button type="submit" className="btn btn-primary" disabled={update.isPending}>
        {update.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
        Salvar preferências
      </button>
    </form>
  );
}
