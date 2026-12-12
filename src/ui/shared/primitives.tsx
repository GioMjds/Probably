import type { ReactNode } from 'react';

export function Panel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-3xl border border-line bg-white/80 shadow-[0_2px_24px_rgba(28,25,23,0.06)] ${className}`}
    >
      {children}
    </section>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11px] font-bold tracking-[0.22em] text-accent uppercase">
      {children}
    </p>
  );
}

export function Chip({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'accent' | 'rust' | 'amber';
}) {
  const tones: Record<string, string> = {
    neutral: 'border-line bg-parchment text-ink-soft',
    accent: 'border-accent/30 bg-accent/10 text-accent-deep',
    rust: 'border-rust/30 bg-rust/10 text-rust',
    amber: 'border-amber-brand/30 bg-amber-brand/10 text-amber-brand',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
