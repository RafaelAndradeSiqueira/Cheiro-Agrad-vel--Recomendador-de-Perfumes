import { ArrowLeft, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import {
  useCatalogMeta,
  useFeedback,
  useRecommendation,
  useRefineRecommendation,
} from '../../api/hooks';
import type { FeedbackType, Occasion, RefinementType } from '../../api/types';
import { ErrorNotice, LoadingState, useToast } from '../../components/Feedback';
import { OccasionPicker } from '../../components/OccasionPicker';
import { formatDate, OCCASION_ICONS, REFINEMENT_LABELS } from '../../lib/occasions';
import { RecommendationCard } from './RecommendationCard';

const FEEDBACK_TOASTS: Record<FeedbackType, string> = {
  LIKE: 'Anotado: próximas recomendações vão puxar para perfis assim.',
  DISLIKE: 'Anotado: este perfume e os muito parecidos perdem espaço.',
  ALREADY_KNOWN: 'Anotado: ele não volta a aparecer nas próximas.',
};

export function ResultsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: rec, isLoading, error } = useRecommendation(id);
  const { data: meta } = useCatalogMeta();
  const feedback = useFeedback(id);
  const refine = useRefineRecommendation(id);
  const [otherOccasion, setOtherOccasion] = useState(false);
  const [newOccasions, setNewOccasions] = useState<Occasion[]>([]);

  if (isLoading) return <LoadingState label="Carregando recomendação…" />;
  if (error || !rec) {
    return (
      <ErrorNotice
        message={
          error instanceof ApiError && error.status === 404
            ? 'Recomendação não encontrada.'
            : 'Não foi possível carregar a recomendação.'
        }
        action={
          <Link to="/historico" className="font-semibold underline">
            Ver histórico
          </Link>
        }
      />
    );
  }

  const runRefine = (
    type: RefinementType,
    extra: { itemId?: string; occasions?: Occasion[] } = {},
  ) =>
    refine.mutate(
      { type, ...extra },
      {
        onSuccess: (next) => {
          setOtherOccasion(false);
          navigate(`/recomendacoes/${next.id}`);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      },
    );

  return (
    <div className="space-y-10">
      <header className="space-y-5">
        <Link
          to="/historico"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden /> Histórico
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {rec.occasions.map((o) => {
            const Icon = OCCASION_ICONS[o.key];
            return (
              <span
                key={o.key}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1 text-sm font-medium text-paper"
              >
                <Icon className="size-3.5" aria-hidden /> {o.shortLabel}
              </span>
            );
          })}
          <span className="label-mono ml-1">
            {rec.mode === 'FAVORITES'
              ? 'a partir dos seus perfumes'
              : 'a partir das suas preferências'}{' '}
            · {formatDate(rec.createdAt)}
            {rec.refinement && ` · ajuste: ${REFINEMENT_LABELS[rec.refinement]}`}
          </span>
        </div>
        {rec.summary && (
          <p className="max-w-3xl font-display text-xl leading-snug sm:text-2xl">{rec.summary}</p>
        )}
        <p className="label-mono">
          {rec.explanationSource === 'LLM'
            ? 'Explicações escritas por IA a partir dos dados do ranking'
            : 'Explicações automáticas a partir dos dados do ranking'}
        </p>
        {rec.statusMessage && <ErrorNotice message={rec.statusMessage} />}
      </header>

      {rec.items.length > 0 ? (
        <section
          className="grid grid-cols-1 gap-5 lg:grid-cols-2"
          aria-label="Perfumes recomendados"
        >
          {rec.items.map((item, index) => (
            <RecommendationCard
              key={item.id}
              item={item}
              index={index}
              busy={feedback.isPending || refine.isPending}
              onFeedback={(type, active) =>
                feedback.mutate(
                  { itemId: item.id, type, active },
                  { onSuccess: () => !active && toast(FEEDBACK_TOASTS[type]) },
                )
              }
              onMoreLikeThis={() => runRefine('MORE_LIKE_THIS', { itemId: item.id })}
            />
          ))}
        </section>
      ) : (
        <p className="text-muted">
          Nenhum perfume passou no critério mínimo de relevância. Tente outra ocasião ou amplie as
          preferências.
        </p>
      )}

      <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="refine-title">
        <h2 id="refine-title" className="font-display text-2xl">
          Ajustar a busca
        </h2>
        <p className="text-sm text-muted">
          Gera uma nova recomendação a partir desta, sem repetir os perfumes acima.
        </p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['MORE_SWEET', 'Mais doce'],
              ['MORE_FRESH', 'Mais fresco'],
              ['MORE_INTENSE', 'Mais intenso'],
            ] as const
          ).map(([type, label]) => (
            <button
              key={type}
              type="button"
              className="chip"
              disabled={refine.isPending}
              onClick={() => runRefine(type)}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className="chip"
            aria-expanded={otherOccasion}
            disabled={refine.isPending}
            onClick={() => setOtherOccasion((v) => !v)}
          >
            Outra ocasião
          </button>
        </div>
        {otherOccasion && (
          <div className="space-y-4 border-t border-line pt-4">
            <OccasionPicker
              legend="Para qual ocasião?"
              value={newOccasions}
              onChange={setNewOccasions}
              options={(meta?.occasions ?? []).filter(
                (o) => !rec.occasions.some((r) => r.key === o.key),
              )}
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={newOccasions.length === 0 || refine.isPending}
              onClick={() => runRefine('OTHER_OCCASION', { occasions: newOccasions })}
            >
              Recomendar para esta ocasião
            </button>
          </div>
        )}
        {refine.isPending && (
          <p className="flex items-center gap-2 text-sm text-muted" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Gerando a nova recomendação…
          </p>
        )}
        {refine.error && <ErrorNotice message={(refine.error as Error).message} />}
      </section>
    </div>
  );
}
