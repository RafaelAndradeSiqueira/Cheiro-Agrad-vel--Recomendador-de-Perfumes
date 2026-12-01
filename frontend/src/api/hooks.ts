import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, json } from './client';
import type {
  CatalogMeta,
  CreateRecommendationInput,
  FavoritePerfume,
  FeedbackType,
  HistoryPage,
  NoteItem,
  Occasion,
  PerfumeSearchItem,
  Profile,
  Recommendation,
  RefinementType,
} from './types';

export const keys = {
  meta: ['catalog', 'meta'] as const,
  perfumeSearch: (q: string) => ['catalog', 'perfumes', q] as const,
  noteSearch: (q: string) => ['catalog', 'notes', q] as const,
  profile: ['me', 'profile'] as const,
  favorites: ['me', 'favorites'] as const,
  history: (page: number) => ['recommendations', 'history', page] as const,
  recommendation: (id: string) => ['recommendations', id] as const,
};

export const useCatalogMeta = () =>
  useQuery({
    queryKey: keys.meta,
    queryFn: () => api<CatalogMeta>('/catalog/meta'),
    staleTime: Infinity,
  });

export const usePerfumeSearch = (q: string) =>
  useQuery({
    queryKey: keys.perfumeSearch(q),
    queryFn: () =>
      api<PerfumeSearchItem[]>(`/catalog/perfumes/search?q=${encodeURIComponent(q)}&limit=8`),
    enabled: q.trim().length >= 2,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });

export const useNoteSearch = (q: string) =>
  useQuery({
    queryKey: keys.noteSearch(q),
    queryFn: () => api<NoteItem[]>(`/catalog/notes/search?q=${encodeURIComponent(q)}&limit=8`),
    enabled: q.trim().length >= 2,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });

export const useProfile = () =>
  useQuery({ queryKey: keys.profile, queryFn: () => api<Profile>('/me/profile') });

export const useFavorites = () =>
  useQuery({ queryKey: keys.favorites, queryFn: () => api<FavoritePerfume[]>('/me/favorites') });

export const useHistory = (page: number) =>
  useQuery({
    queryKey: keys.history(page),
    queryFn: () => api<HistoryPage>(`/recommendations?page=${page}&pageSize=10`),
    placeholderData: keepPreviousData,
  });

export const useRecommendation = (id: string) =>
  useQuery({
    queryKey: keys.recommendation(id),
    queryFn: () => api<Recommendation>(`/recommendations/${id}`),
  });

export function useCreateRecommendation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRecommendationInput) =>
      api<Recommendation>('/recommendations', { method: 'POST', body: json(input) }),
    onSuccess: (rec) => {
      client.setQueryData(keys.recommendation(rec.id), rec);
      void client.invalidateQueries({ queryKey: ['recommendations', 'history'] });
    },
  });
}

export function useRefineRecommendation(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { type: RefinementType; itemId?: string; occasions?: Occasion[] }) =>
      api<Recommendation>(`/recommendations/${id}/refine`, { method: 'POST', body: json(input) }),
    onSuccess: (rec) => {
      client.setQueryData(keys.recommendation(rec.id), rec);
      void client.invalidateQueries({ queryKey: ['recommendations', 'history'] });
    },
  });
}

export function useFeedback(recommendationId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      itemId,
      type,
      active,
    }: {
      itemId: string;
      type: FeedbackType;
      active: boolean;
    }) =>
      active
        ? api<FeedbackType[]>(
            `/recommendations/${recommendationId}/items/${itemId}/feedback/${type}`,
            { method: 'DELETE' },
          )
        : api<FeedbackType[]>(`/recommendations/${recommendationId}/items/${itemId}/feedback`, {
            method: 'PUT',
            body: json({ type }),
          }),
    onSuccess: (feedback, { itemId }) => {
      client.setQueryData<Recommendation>(keys.recommendation(recommendationId), (current) =>
        current
          ? {
              ...current,
              items: current.items.map((item) =>
                item.id === itemId ? { ...item, feedback } : item,
              ),
            }
          : current,
      );
    },
  });
}

export function useUpdateProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      api<Profile>('/me/profile', { method: 'PUT', body: json(input) }),
    onSuccess: (profile) => client.setQueryData(keys.profile, profile),
  });
}

export function useToggleFavorite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ perfumeId, add }: { perfumeId: string; add: boolean }) =>
      api<FavoritePerfume[]>(`/me/favorites/${perfumeId}`, { method: add ? 'PUT' : 'DELETE' }),
    onSuccess: (favorites) => client.setQueryData(keys.favorites, favorites),
  });
}
