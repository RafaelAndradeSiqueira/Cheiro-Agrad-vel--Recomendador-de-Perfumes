import type { CSSProperties, ReactNode } from 'react';
import { Wordmark } from '../../components/Wordmark';
import { APP_TAGLINE } from '../../lib/brand';
import { familyColor, FAN_FAMILIES } from '../../lib/families';

const FAN_SPREAD_DEG = 9;
const FAN_DELAY_STEP_MS = 70;

function fanStripStyle(family: string, index: number): CSSProperties {
  const centerIndex = (FAN_FAMILIES.length - 1) / 2;
  return {
    '--angle': `${(index - centerIndex) * FAN_SPREAD_DEG}deg`,
    '--dip': familyColor(family),
    '--fill': `${38 + ((index * 17) % 40)}%`,
    '--delay': `${index * FAN_DELAY_STEP_MS}ms`,
  } as CSSProperties;
}

function BlotterFan() {
  return (
    <div className="blotter-fan" aria-hidden>
      {FAN_FAMILIES.map((family, index) => (
        <div key={family} className="blotter" style={fanStripStyle(family, index)} />
      ))}
    </div>
  );
}

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-surface p-10 lg:flex">
        <div className="space-y-1">
          <Wordmark className="text-3xl" />
          <p className="label-mono">{APP_TAGLINE}</p>
        </div>
        <div className="flex flex-col gap-6">
          <p className="max-w-md font-display text-4xl leading-tight">
            Do que você já usa ao próximo frasco, <em>para cada ocasião</em>.
          </p>
          <BlotterFan />
        </div>
        <p className="label-mono">1.479 perfumes · 420 notas · 160 casas</p>
      </section>

      <section className="flex flex-col justify-center px-5 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm space-y-8">
          <div className="space-y-2">
            <div className="space-y-1 lg:hidden">
              <Wordmark className="text-3xl" />
              <p className="label-mono">{APP_TAGLINE}</p>
            </div>
            <h1 className="font-display text-4xl">{title}</h1>
            <p className="text-muted">{subtitle}</p>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
