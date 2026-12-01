import { useState } from 'react';
import { Link } from 'react-router';
import { useHistory } from '../../api/hooks';
import { EmptyState, ErrorNotice, LoadingState } from '../../components/Feedback';
import { FamilyDot } from '../../components/FamilyDot';
import { formatDate, OCCASION_SHORT, REFINEMENT_LABELS } from '../../lib/occasions';

export function HistoryPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, isPlaceholderData } = useHistory(page);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="font-display text-4xl">Histórico</h1>
        <p className="text-muted">
          Cada recomendação fica salva com o que você pediu e o que recebeu.
        </p>
      </header>

      {isLoading && <LoadingState />}
      {error && <ErrorNotice message={(error as Error).message} />}
      {data && data.items.length === 0 && (
        <EmptyState title="Seu histórico está vazio">
          <Link to="/recomendar" className="btn btn-primary">
            Pedir a primeira recomendação
          </Link>
        </EmptyState>
      )}

      {data && data.items.length > 0 && (
        <ol className={`space-y-3 ${isPlaceholderData ? 'opacity-60' : ''}`}>
          {data.items.map((rec) => (
            <li key={rec.id}>
              <Link
                to={`/recomendacoes/${rec.id}`}
                className="card block space-y-3 p-5 transition-colors hover:border-ink"
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-semibold">
                    {rec.occasions.map((o) => OCCASION_SHORT[o]).join(' + ')}
                  </span>
                  <span className="label-mono">
                    {rec.mode === 'FAVORITES' ? 'pelos seus perfumes' : 'pelas suas preferências'}
                  </span>
                  {rec.refinement && (
                    <span className="label-mono">ajuste: {REFINEMENT_LABELS[rec.refinement]}</span>
                  )}
                  {rec.status === 'INSUFFICIENT' && (
                    <span className="label-mono text-danger">poucos resultados relevantes</span>
                  )}
                  <span className="label-mono ml-auto">{formatDate(rec.createdAt)}</span>
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
                  {rec.topPerfumes.map((p) => (
                    <span key={p.id} className="inline-flex items-center gap-1.5">
                      <FamilyDot family={p.family} />
                      <span className="font-medium">{p.name}</span>
                      <span className="text-muted">{p.house}</span>
                      <span className="font-mono text-xs text-muted">{p.compatibility}%</span>
                    </span>
                  ))}
                  {rec.itemCount > rec.topPerfumes.length && (
                    <span className="text-muted">+{rec.itemCount - rec.topPerfumes.length}</span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}

      {data && totalPages > 1 && (
        <nav className="flex items-center justify-between" aria-label="Paginação do histórico">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Anteriores
          </button>
          <span className="label-mono">
            Página {page} de {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Seguintes
          </button>
        </nav>
      )}
    </div>
  );
}
