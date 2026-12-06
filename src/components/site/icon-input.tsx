'use client';

/** Campo com ícone à esquerda usado no login e no cadastro. */
export function IconInput({ icon: Icon, label, value, onChange, right, hint, ...p }: {
  icon: React.ComponentType<{ size?: number; className?: string }>; label: string; value: string; onChange: (v: string) => void; right?: React.ReactNode; hint?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      <span className="flex items-center gap-2 rounded-xl border border-slate-300 bg-surface px-3 transition focus-within:border-emerald-500 focus-within:ring-4 focus-within:ring-emerald-500/15">
        <Icon size={17} className="shrink-0 text-slate-400" />
        <input {...p} value={value} onChange={(e) => onChange(e.target.value)} required={p.required ?? true} className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] outline-none placeholder:text-slate-400" />
        {right}
      </span>
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}
