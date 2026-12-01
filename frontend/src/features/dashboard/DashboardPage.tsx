import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { useHistory } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { Blotter } from '../../components/Blotter';
import { EmptyState, ErrorNotice, LoadingState } from '../../components/Feedback';
import { FamilyDot } from '../../components/FamilyDot';
import { formatDate, OCCASION_SHORT, REFINEMENT_LABELS } from '../../lib/occasions';

const ENTRIES = [
  {
    to: '/recomendar?modo=favoritos',
    title: 'A partir dos meus perfumes',
    body: 'Escolha até 3 perfumes que você usa e diga onde pretende usar o próximo.',
    strips: ['White Bloom', 'Sunlit Citrus', 'Wood & Root'],
  },
  {
    to: '/recomendar?modo=preferencias',
    title: 'A partir do que eu gosto',
    body: 'Conte as famílias, notas e estilos que te agradam e o que você prefere evitar.',
    strips: ['Velvet Sweet', 'Green Leaf', 'Powder Veil'],
  },
];

export function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, error } = useHistory(1);
  const recent = data?.items.slice(0, 4) ?? [];

  return (
    <div className="space-y-12">
      <section className="space-y-2">
        <p className="label-mono">Olá, {user?.displayName}</p>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">
          Qual vai ser o próximo perfume?
        </h1>
      </section>

      <section className="grid gap-4 md:grid-cols-2" aria-label="Formas de pedir uma recomendação">
        {ENTRIES.map((entry) => (
          <Link
            key={entry.to}
            to={entry.to}
            className="card group flex min-h-48 gap-5 p-6 transition-colors hover:border-ink"
          >
            <div className="flex gap-1.5" aria-hidden>
              {entry.strips.map((family, i) => (
                <Blotter
                  key={family}
                  family={family}
                  value={45 + i * 18}
                  delayMs={i * 90}
                  className="h-full min-h-36"
                  label=""
                />
              ))}
            </div>
            <div className="flex flex-1 flex-col">
              <h2 className="font-display text-2xl leading-snug">{entry.title}</h2>
              <p className="mt-2 text-muted">{entry.body}</p>
              <span className="mt-auto inline-flex items-center gap-2 pt-4 text-sm font-semibold">
                Começar{' '}
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-1"
                  aria-hidden
                />
              </span>
            </div>
          </Link>
        ))}
      </section>

      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl">Recomendações recentes</h2>
          {recent.length > 0 && (
            <Link to="/historico" className="text-sm font-semibold underline underline-offset-4">
              Ver histórico
            </Link>
          )}
        </div>
        {isLoading && <LoadingState />}
        {error && <ErrorNotice message={(error as Error).message} />}
        {!isLoading && !error && recent.length === 0 && (
          <EmptyState title="Nenhuma recomendação ainda">
            <p className="text-muted">
              Escolha uma das formas acima. A primeira recomendação aparece aqui.
            </p>
          </EmptyState>
        )}
        <ul className={recent.length ? 'divide-y divide-line border-y border-line' : 'hidden'}>
          {recent.map((rec) => (
            <li key={rec.id}>
              <Link
                to={`/recomendacoes/${rec.id}`}
                className="flex flex-col gap-2 py-4 hover:bg-surface sm:flex-row sm:items-center sm:gap-6 sm:px-2"
              >
                <span className="label-mono w-32 shrink-0">{formatDate(rec.createdAt)}</span>
                <span className="w-44 shrink-0 text-sm font-medium">
                  {rec.occasions.map((o) => OCCASION_SHORT[o]).join(' + ')}
                  {rec.refinement && (
                    <span className="block text-xs text-muted">
                      ajuste: {REFINEMENT_LABELS[rec.refinement]}
                    </span>
                  )}
                </span>
                <span className="flex min-w-0 flex-1 flex-wrap gap-x-4 gap-y-1 text-sm">
                  {rec.topPerfumes.map((p) => (
                    <span key={p.id} className="inline-flex items-center gap-1.5">
                      <FamilyDot family={p.family} />
                      {p.name}
                    </span>
                  ))}
                  {rec.topPerfumes.length === 0 && (
                    <span className="text-muted">Sem resultados relevantes</span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
