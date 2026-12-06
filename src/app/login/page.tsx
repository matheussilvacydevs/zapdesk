'use client';
import { Bot, MessagesSquare, Plug, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/client';
import { Logo, LogoMark } from '@/components/brand';
import { Button, ErrorText, Field, Input } from '@/components/ui';

const FEATURES = [
  { icon: MessagesSquare, text: 'Vários atendentes no mesmo número' },
  { icon: Bot, text: 'Chatbot com menu e 2ª via de boleto' },
  { icon: Sparkles, text: 'Inteligência artificial para responder' },
  { icon: Plug, text: 'Integração com IXC e SGP' },
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api('/api/auth/login', { body: { email, password } });
      window.location.href = '/atendimentos';
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-full">
      {/* Painel da marca (computador) */}
      <div className="relative hidden flex-1 flex-col justify-between overflow-hidden bg-zinc-900 p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-emerald-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 right-0 h-[26rem] w-[26rem] rounded-full bg-emerald-700/20 blur-3xl" />
        <Logo size={40} tone="light" />
        <div className="relative max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">Atendimento no WhatsApp, <span className="text-emerald-400">organizado</span>.</h2>
          <p className="mt-3 text-zinc-400">Central de atendimento para provedores e empresas: equipe, chatbot e IA no mesmo número.</p>
          <ul className="mt-8 space-y-3">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-zinc-300">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-emerald-400 ring-1 ring-white/10"><Icon size={18} /></span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-zinc-500">© {new Date().getFullYear()} ZapDesk</p>
      </div>

      {/* Formulário */}
      <div className="flex flex-1 items-center justify-center bg-slate-100 p-4 lg:max-w-xl">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-surface p-8 shadow-xl ring-1 ring-black/5">
          <div className="mb-4 flex flex-col items-center gap-3 text-center">
            <LogoMark size={56} className="drop-shadow" />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Zap<span className="text-emerald-600 dark:text-emerald-400">Desk</span></h1>
              <p className="text-sm text-slate-500">Entre na sua conta</p>
            </div>
          </div>
          <Field label="E-mail"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus autoComplete="username" /></Field>
          <Field label="Senha"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></Field>
          <ErrorText error={error} />
          <Button className="w-full" disabled={loading}>{loading ? 'Entrando...' : 'Entrar'}</Button>
        </form>
      </div>
    </div>
  );
}
