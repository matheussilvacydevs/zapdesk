'use client';
import { MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/client';
import { Button, ErrorText, Field, Input } from '@/components/ui';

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
    <div className="flex min-h-full items-center justify-center bg-gradient-to-br from-emerald-600 to-emerald-900 p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-surface p-8 shadow-2xl">
        <div className="mb-2 flex items-center gap-2">
          <div className="rounded-xl bg-emerald-600 p-2 text-white"><MessageCircle /></div>
          <div>
            <h1 className="text-xl font-bold">ZapDesk</h1>
            <p className="text-xs text-slate-500">Atendimento via WhatsApp para provedores</p>
          </div>
        </div>
        <Field label="E-mail"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></Field>
        <Field label="Senha"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
        <ErrorText error={error} />
        <Button className="w-full" disabled={loading}>{loading ? 'Entrando...' : 'Entrar'}</Button>
      </form>
    </div>
  );
}
