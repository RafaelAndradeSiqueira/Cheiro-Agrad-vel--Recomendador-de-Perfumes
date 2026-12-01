import type { CSSProperties } from 'react';
import { familyColor } from '../lib/families';

interface BlotterProps {
  value: number;
  family: string;
  className?: string;
  delayMs?: number;
  label?: string;
}

export function Blotter({ value, family, className = '', delayMs = 0, label }: BlotterProps) {
  const style = {
    '--fill': `${Math.max(4, Math.min(100, value))}%`,
    '--dip': familyColor(family),
    '--delay': `${delayMs}ms`,
  } as CSSProperties;
  return (
    <div
      className={`blotter ${className}`}
      style={style}
      role="img"
      aria-label={label ?? `Compatibilidade estimada de ${value}%`}
    />
  );
}
