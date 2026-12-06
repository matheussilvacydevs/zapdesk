'use client';
import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ACCENTS, DEFAULT_THEME, applyTheme, readTheme, saveTheme, type Theme, type ThemeMode } from '@/lib/theme';
import { cx } from './ui';

const MODES: { key: ThemeMode; label: string; icon: typeof Sun }[] = [
  { key: 'light', label: 'Claro', icon: Sun },
  { key: 'dark', label: 'Escuro', icon: Moon },
  { key: 'system', label: 'Auto', icon: Monitor },
];

/** Botão de aparência (modo claro/escuro + paleta), usado no menu lateral. */
export function AppearanceButton() {
  const [open, setOpen] = useState(false);
  const [t, setT] = useState<Theme>(DEFAULT_THEME);

  useEffect(() => {
    setT(readTheme());
    // segue o sistema quando estiver em "Auto"
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme(readTheme());
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  function set(next: Partial<Theme>) {
    const v = { ...t, ...next };
    setT(v);
    saveTheme(v);
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} title="Aparência" className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white">
        <Palette size={17} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute bottom-full left-0 z-50 mb-2 w-60 rounded-xl border bg-surface p-3 text-slate-700 shadow-xl">
            <div className="mb-2 text-xs font-semibold text-slate-500">Modo</div>
            <div className="mb-3 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {MODES.map(({ key, label, icon: Icon }) => (
                <button key={key} onClick={() => set({ mode: key })} className={cx('flex flex-col items-center gap-0.5 rounded-md py-1.5 text-[11px]', t.mode === key ? 'bg-surface font-semibold text-emerald-700 shadow' : 'text-slate-500')}>
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
            <div className="mb-2 text-xs font-semibold text-slate-500">Paleta</div>
            <div className="space-y-1">
              {ACCENTS.map((a) => (
                <button key={a.key} onClick={() => set({ accent: a.key })} className={cx('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100', t.accent === a.key && 'bg-slate-100 font-medium')}>
                  <span className="flex overflow-hidden rounded-full ring-1 ring-black/10">
                    <span className="h-5 w-2.5" style={{ background: a.colors[0] }} />
                    <span className="h-5 w-2.5" style={{ background: a.colors[1] }} />
                  </span>
                  <span className="flex-1 text-left">{a.label}</span>
                  {t.accent === a.key && <Check size={15} className="text-emerald-600" />}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
