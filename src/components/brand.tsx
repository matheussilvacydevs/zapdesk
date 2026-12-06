import { useId } from 'react';

/** Símbolo do ZapDesk: balão de conversa com um "Z". Acompanha a paleta (variáveis --brand-*). */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="ZapDesk">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--brand-400, #34d399)" />
          <stop offset="1" stopColor="var(--brand-700, #047857)" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#g${id})`} />
      <path d={BUBBLE} fill="#fff" />
      <path d={ZED} fill="none" stroke="var(--brand-600, #059669)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Logo completa (símbolo + nome). `tone="light"` para fundos escuros. */
export function Logo({ size = 32, tone = 'auto', subtitle }: { size?: number; tone?: 'auto' | 'light'; subtitle?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} className="shrink-0 drop-shadow-sm" />
      <span className="leading-tight">
        <span className="block font-extrabold tracking-tight" style={{ fontSize: size * 0.56 }}>
          <span className={tone === 'light' ? 'text-white' : 'text-slate-900'}>Zap</span>
          <span className="text-emerald-500">Desk</span>
        </span>
        {subtitle && <span className={tone === 'light' ? 'block text-xs text-zinc-400' : 'block text-xs text-slate-500'}>{subtitle}</span>}
      </span>
    </span>
  );
}

export const BUBBLE = 'M32 12C20.95 12 12 19.95 12 29.75c0 4.55 1.93 8.7 5.1 11.85L14.5 51.5l10.4-4.35c2.2.8 4.6 1.2 7.1 1.2 11.05 0 20-7.95 20-17.75S43.05 12 32 12z';
export const ZED = 'M24.5 23H39.5L24.5 37H39.5';
