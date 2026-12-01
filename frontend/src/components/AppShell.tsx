import { LogOut } from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useCatalogMeta } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { APP_AUTHOR, APP_NAME, APP_TAGLINE } from '../lib/brand';
import { ThemeToggle } from './ThemeToggle';
import { Wordmark } from './Wordmark';

const NAV_ITEMS = [
  { to: '/', label: 'Início', end: true },
  { to: '/recomendar', label: 'Recomendar' },
  { to: '/historico', label: 'Histórico' },
  { to: '/perfil', label: 'Perfil' },
];

const ICON_BUTTON =
  'grid size-10 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink';

function useScrollToTopOnNavigate() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
}

function MainNav({ variant }: { variant: 'desktop' | 'mobile' }) {
  const isMobile = variant === 'mobile';
  const linkClass = ({ isActive }: { isActive: boolean }) => {
    const base = isMobile
      ? 'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium'
      : 'rounded-full px-4 py-2 text-sm font-medium';
    const state = isActive
      ? 'bg-ink text-paper'
      : isMobile
        ? 'border border-line text-muted'
        : 'text-muted hover:text-ink';
    return `${base} ${state}`;
  };

  return (
    <nav
      aria-label={isMobile ? 'Principal (celular)' : 'Principal'}
      className={
        isMobile ? 'flex gap-1 overflow-x-auto px-4 pb-3 md:hidden' : 'hidden gap-1 md:flex'
      }
    >
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

function AppFooter() {
  const { data: meta } = useCatalogMeta();
  const totalPerfumes = (meta?.totalPerfumes ?? 1479).toLocaleString('pt-BR');

  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-6xl space-y-1 px-4 py-6 text-xs text-muted sm:px-6">
        <p className="font-medium text-ink">
          {APP_NAME} · {APP_TAGLINE} · por {APP_AUTHOR}
        </p>
        <p>
          Catálogo de {totalPerfumes} perfumes:{' '}
          <a
            className="underline underline-offset-2 hover:text-ink"
            href="https://www.scento.com/perfume-database"
            target="_blank"
            rel="noreferrer"
          >
            Scento Perfume Database
          </a>{' '}
          (CC BY 4.0), com rótulos traduzidos e dados derivados.
        </p>
        <p>
          Notas, famílias e caráter vêm da base. Intensidade e adequação por ocasião são estimativas
          calculadas a partir desses dados.
        </p>
      </div>
    </footer>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  useScrollToTopOnNavigate();

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Pular para o conteúdo
      </a>

      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="mr-auto" aria-label={`${APP_NAME}, início`}>
            <Wordmark />
          </Link>
          <MainNav variant="desktop" />
          <ThemeToggle />
          <button
            type="button"
            onClick={() => void logout()}
            className={ICON_BUTTON}
            aria-label={`Sair da conta de ${user?.displayName ?? ''}`}
          >
            <LogOut className="size-5" aria-hidden />
          </button>
        </div>
        <MainNav variant="mobile" />
      </header>

      <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      <AppFooter />
    </div>
  );
}
