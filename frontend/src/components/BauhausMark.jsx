import { cn } from '@/lib/utils';

// The Bauhaus mark: a blue square, red circle, and yellow triangle —
// the three primary shapes and colors of the Bauhaus visual language.
export function BauhausMark({ className }) {
  return (
    <svg viewBox="0 0 36 36" className={cn('h-8 w-8', className)} aria-hidden="true">
      <rect x="2" y="2" width="15" height="15" fill="hsl(222 72% 42%)" />
      <circle cx="26.5" cy="9.5" r="7.5" fill="hsl(352 72% 47%)" />
      <polygon points="9.5,19 17,34 2,34" fill="hsl(48 96% 52%)" />
      <rect x="19" y="19" width="15" height="15" fill="#141414" />
    </svg>
  );
}
