import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ApiError } from '../../api/client';
import { useCatalogMeta, useCreateRecommendation, useProfile } from '../../api/hooks';
import type { CreateRecommendationInput, Occasion, PerfumeSearchItem } from '../../api/types';
import { ErrorNotice } from '../../components/Feedback';
import { OccasionPicker } from '../../components/OccasionPicker';
import { FavoritesStep } from './FavoritesStep';
import {
  EMPTY_PREFERENCES,
  hasAnyPositivePreference,
  PreferencesStep,
  type PreferencesState,
} from './PreferencesStep';
import { StepHeading } from './StepHeading';
import { useProgressMessage } from './useProgressMessage';

type Mode = 'favoritos' | 'preferencias';

interface FormErrors {
  firstStep?: string;
  occasions?: string;
}

const MODE_TABS: { mode: Mode; label: string }[] = [
  { mode: 'favoritos', label: 'Pelos meus perfumes' },
  { mode: 'preferencias', label: 'Pelo que eu gosto' },
];

function validate(
  mode: Mode,
  favorites: PerfumeSearchItem[],
  preferences: PreferencesState,
  occasions: Occasion[],
): FormErrors {
  const errors: FormErrors = {};
  if (mode === 'favoritos' && favorites.length === 0) {
    errors.firstStep = 'Escolha pelo menos 1 perfume.';
  }
  if (mode === 'preferencias' && !hasAnyPositivePreference(preferences)) {
    errors.firstStep = 'Escolha pelo menos uma família, um estilo ou uma nota de que você gosta.';
  }
  if (occasions.length === 0) {
    errors.occasions = 'Escolha pelo menos uma ocasião de uso.';
  }
  return errors;
}

function buildInput(
  mode: Mode,
  favorites: PerfumeSearchItem[],
  preferences: PreferencesState,
  occasions: Occasion[],
): CreateRecommendationInput {
  if (mode === 'favoritos') {
    return {
      mode: 'FAVORITES',
      favoritePerfumeIds: favorites.map((perfume) => perfume.id),
      occasions,
    };
  }
  return {
    mode: 'PREFERENCES',
    occasions,
    preferences: {
      families: preferences.families,
      styles: preferences.styles,
      likedNoteIds: preferences.likedNotes.map((note) => note.id),
      dislikedNoteIds: preferences.dislikedNotes.map((note) => note.id),
      ...(preferences.intensity ? { intensity: preferences.intensity } : {}),
    },
  };
}

function ModeTabs({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <div
      role="tablist"
      aria-label="Como você quer começar"
      className="inline-flex rounded-full border border-line bg-surface p-1"
    >
      {MODE_TABS.map((tab) => (
        <button
          key={tab.mode}
          type="button"
          role="tab"
          aria-selected={mode === tab.mode}
          onClick={() => onChange(tab.mode)}
          className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            mode === tab.mode ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function usePrefillFromProfile(
  setPreferences: (preferences: PreferencesState) => void,
  setOccasions: (occasions: Occasion[]) => void,
) {
  const { data: profile } = useProfile();
  const prefilled = useRef(false);

  useEffect(() => {
    if (!profile || prefilled.current) return;
    prefilled.current = true;
    const saved = profile.preferences;
    setPreferences({
      families: saved.favoriteFamilies.map((family) => family.key),
      styles: saved.preferredStyles,
      likedNotes: saved.likedNotes,
      dislikedNotes: saved.dislikedNotes,
      intensity: saved.intensity,
    });
    setOccasions(saved.preferredOccasions.slice(0, 4));
  }, [profile, setPreferences, setOccasions]);
}

export function RecommendPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get('modo') === 'preferencias' ? 'preferencias' : 'favoritos';
  const { data: meta } = useCatalogMeta();
  const create = useCreateRecommendation();
  const progressMessage = useProgressMessage(create.isPending);

  const [favorites, setFavorites] = useState<PerfumeSearchItem[]>([]);
  const [preferences, setPreferences] = useState<PreferencesState>(EMPTY_PREFERENCES);
  const [occasions, setOccasions] = useState<Occasion[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  usePrefillFromProfile(setPreferences, setOccasions);

  const changeMode = (next: Mode) => {
    setParams({ modo: next }, { replace: true });
    setErrors({});
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors = validate(mode, favorites, preferences, occasions);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    create.mutate(buildInput(mode, favorites, preferences, occasions), {
      onSuccess: (recommendation) => navigate(`/recomendacoes/${recommendation.id}`),
    });
  };

  const requestError =
    create.error instanceof ApiError
      ? create.error.message
      : 'Não foi possível gerar a recomendação.';

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-10" noValidate>
      <header className="space-y-4">
        <h1 className="font-display text-4xl">Nova recomendação</h1>
        <ModeTabs mode={mode} onChange={changeMode} />
      </header>

      <section className="space-y-6">
        {mode === 'favoritos' ? (
          <FavoritesStep selected={favorites} onChange={setFavorites} />
        ) : (
          <PreferencesStep value={preferences} onChange={setPreferences} />
        )}
        {errors.firstStep && (
          <p className="text-sm font-medium text-danger" role="alert">
            {errors.firstStep}
          </p>
        )}
      </section>

      <section className="space-y-6">
        <StepHeading
          step={2}
          title="Ocasião de uso"
          hint="A ocasião muda o ranking: o mesmo gosto pede perfumes diferentes para a academia e para um jantar."
        />
        <OccasionPicker
          value={occasions}
          onChange={setOccasions}
          options={meta?.occasions ?? []}
          error={errors.occasions}
        />
      </section>

      {create.error && <ErrorNotice message={requestError} />}

      <div className="sticky bottom-0 -mx-4 border-t border-line bg-paper/90 px-4 py-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <button
          type="submit"
          className="btn btn-primary w-full sm:w-auto"
          disabled={create.isPending}
        >
          {create.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {create.isPending ? progressMessage : 'Gerar recomendações'}
        </button>
      </div>
    </form>
  );
}
