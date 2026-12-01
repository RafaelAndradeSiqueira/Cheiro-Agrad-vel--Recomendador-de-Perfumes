import { familyColor } from '../lib/families';

export function FamilyDot({ family }: { family: string }) {
  return (
    <span
      className="inline-block size-2.5 rounded-full ring-1 ring-black/10"
      style={{ background: familyColor(family) }}
      aria-hidden
    />
  );
}
