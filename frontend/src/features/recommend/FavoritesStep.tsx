import { useFavorites } from '../../api/hooks';
import type { PerfumeSearchItem } from '../../api/types';
import { PerfumePicker } from '../../components/CatalogPickers';
import { FamilyDot } from '../../components/FamilyDot';
import { StepHeading } from './StepHeading';

const MAX_FAVORITES = 3;
const MAX_QUICK_ADD = 8;

interface FavoritesStepProps {
  selected: PerfumeSearchItem[];
  onChange: (next: PerfumeSearchItem[]) => void;
}

export function FavoritesStep({ selected, onChange }: FavoritesStepProps) {
  const { data: savedFavorites = [] } = useFavorites();
  const notSelectedYet = savedFavorites.filter(
    (favorite) => !selected.some((perfume) => perfume.id === favorite.id),
  );
  const canAddMore = selected.length < MAX_FAVORITES;

  return (
    <>
      <StepHeading
        step={1}
        title="Seus perfumes"
        hint="O perfil é montado a partir das notas, famílias e caráter deles."
      />
      <PerfumePicker
        selected={selected}
        onChange={onChange}
        max={MAX_FAVORITES}
        hint={`Até ${MAX_FAVORITES} perfumes.`}
      />

      {canAddMore && notSelectedYet.length > 0 && (
        <div className="space-y-2">
          <p className="label-mono">Dos seus favoritos salvos</p>
          <div className="flex flex-wrap gap-2">
            {notSelectedYet.slice(0, MAX_QUICK_ADD).map((favorite) => (
              <button
                key={favorite.id}
                type="button"
                className="chip"
                onClick={() => onChange([...selected, favorite])}
              >
                <FamilyDot family={favorite.family.key} />
                {favorite.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
