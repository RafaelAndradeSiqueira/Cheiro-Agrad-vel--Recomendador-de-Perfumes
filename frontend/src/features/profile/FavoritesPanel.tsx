import { X } from 'lucide-react';
import { useFavorites, useToggleFavorite } from '../../api/hooks';
import type { PerfumeSearchItem } from '../../api/types';
import { PerfumePicker } from '../../components/CatalogPickers';
import { FamilyDot } from '../../components/FamilyDot';
import { useToast } from '../../components/Feedback';

export function FavoritesPanel() {
  const toast = useToast();
  const { data: favorites = [] } = useFavorites();
  const toggleFavorite = useToggleFavorite();

  const add = (selection: PerfumeSearchItem[]) => {
    const perfume = selection[0];
    if (!perfume) return;
    toggleFavorite.mutate(
      { perfumeId: perfume.id, add: true },
      { onSuccess: () => toast(`${perfume.name} adicionado aos favoritos`) },
    );
  };

  const remove = (perfumeId: string) => toggleFavorite.mutate({ perfumeId, add: false });

  return (
    <aside className="space-y-4" aria-labelledby="favorites-title">
      <h2 id="favorites-title" className="font-display text-2xl">
        Perfumes favoritos
      </h2>
      <p className="text-sm text-muted">
        Ficam à mão para escolher na recomendação “pelos meus perfumes”.
      </p>

      <PerfumePicker label="Adicionar favorito" selected={[]} max={1} onChange={add} />

      <ul className="divide-y divide-line border-y border-line">
        {favorites.map((favorite) => (
          <li key={favorite.id} className="flex items-center gap-3 py-2.5">
            <FamilyDot family={favorite.family.key} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{favorite.name}</span>
              <span className="label-mono block truncate">{favorite.house}</span>
            </span>
            <button
              type="button"
              onClick={() => remove(favorite.id)}
              className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink"
              aria-label={`Remover ${favorite.name} dos favoritos`}
            >
              <X className="size-4" aria-hidden />
            </button>
          </li>
        ))}
        {favorites.length === 0 && (
          <li className="py-3 text-sm text-muted">Nenhum favorito salvo.</li>
        )}
      </ul>
    </aside>
  );
}
