'use client';
import Link from 'next/link';
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/client';
import { AuthShell } from '@/components/site/auth-shell';
import { IconInput } from '@/components/site/icon-input';
import { ErrorText } from '@/components/ui';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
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
    <AuthShell>
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Bem-vindo de volta</h1>
      <p className="mt-1.5 text-slate-500">Entre para continuar atendendo.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <IconInput icon={Mail} label="E-mail" type="email" value={email} onChange={setEmail} autoComplete="username" autoFocus placeholder="voce@empresa.com" />
        <div>
          <IconInput icon={Lock} label="Senha" type={show ? 'text' : 'password'} value={password} onChange={setPassword} autoComplete="current-password" placeholder="Sua senha"
            right={<button type="button" onClick={() => setShow(!show)} className="p-1 text-slate-400 hover:text-slate-600" aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>} />
          <p className="mt-1.5 text-right text-xs"><Link href="/esqueci-senha" className="font-medium text-emerald-700 hover:underline">Esqueceu a senha?</Link></p>
        </div>
        <ErrorText error={error} />
        <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-semibold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-60">
          {loading && <Loader2 size={18} className="animate-spin" />} {loading ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
      <p className="mt-8 text-center text-sm text-slate-500">
        Ainda não tem conta? <Link href="/cadastro" className="font-semibold text-emerald-700 hover:underline">Criar conta</Link>
      </p>
    </AuthShell>
  );
}
