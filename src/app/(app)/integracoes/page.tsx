'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { money } from '@/lib/utils';
import { PageShell } from '@/components/page';
import { Button, Card, ErrorText, Field, Input, PageHeader, Select, Toggle } from '@/components/ui';

type Erp = { type: 'IXC' | 'SGP' | 'DEMO'; baseUrl: string; token: string; extra: Record<string, string>; active: boolean };

const HELP = {
  IXC: { url: 'https://seuprovedor.ixcsoft.com.br', token: 'Formato "ID:HASH" — gere em Configurações › Usuários › Token de API' },
  SGP: { url: 'https://seuprovedor.sgp.net.br', token: 'Token criado em Sistema › Tokens (API URA)' },
  DEMO: { url: '', token: '' },
};

export default function IntegracoesPage() {
  const [f, setF] = useState<Erp>({ type: 'IXC', baseUrl: '', token: '', extra: {}, active: true });
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [doc, setDoc] = useState('');
  const [test, setTest] = useState<any>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => { api<Erp | null>('/api/erp').then((r) => r && setF({ ...r, extra: (r.extra ?? {}) as Record<string, string> })); }, []);

  async function save() {
    setError(null);
    try {
      await api('/api/erp', { method: 'PUT', body: f });
      setMsg('Integração salva!');
      setTimeout(() => setMsg(null), 2000);
    } catch (e) { setError((e as Error).message); }
  }
  async function runTest() {
    setTesting(true); setTest(null); setError(null);
    try { setTest(await api('/api/erp/test', { body: { document: doc } })); }
    catch (e) { setError((e as Error).message); }
    finally { setTesting(false); }
  }

  return (
    <PageShell>
      <PageHeader title="Integração com ERP" subtitle="Permite ao chatbot enviar 2ª via, PIX e liberar desbloqueio de confiança automaticamente" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <Field label="Sistema">
            <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Erp['type'] })}>
              <option value="IXC">IXC Soft</option>
              <option value="SGP">SGP</option>
              <option value="DEMO">Demonstração (dados fictícios)</option>
            </Select>
          </Field>
          {f.type !== 'DEMO' && (
            <>
              <Field label="URL do sistema" hint={`Ex.: ${HELP[f.type].url}`}><Input value={f.baseUrl} onChange={(e) => setF({ ...f, baseUrl: e.target.value })} /></Field>
              <Field label="Token" hint={HELP[f.type].token}><Input type="password" value={f.token} onChange={(e) => setF({ ...f, token: e.target.value })} /></Field>
              {f.type === 'SGP' && <Field label="Nome do app (SGP)"><Input value={f.extra.app ?? ''} onChange={(e) => setF({ ...f, extra: { ...f.extra, app: e.target.value } })} /></Field>}
            </>
          )}
          {f.type === 'DEMO' && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Modo demonstração: qualquer CPF/CNPJ válido retorna um cliente fictício com fatura em aberto. CPFs terminados em <b>00</b> simulam “cliente não encontrado”.</p>}
          <Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Integração ativa" />
          <ErrorText error={error} />
          {msg && <p className="text-sm text-emerald-600">{msg}</p>}
          <Button onClick={save}>Salvar</Button>
        </Card>
        <Card className="space-y-4 p-5">
          <h3 className="font-semibold">Testar consulta</h3>
          <div className="flex gap-2">
            <Input placeholder="CPF ou CNPJ de um cliente" value={doc} onChange={(e) => setDoc(e.target.value)} />
            <Button onClick={runTest} disabled={testing || doc.length < 11}>{testing ? '...' : 'Consultar'}</Button>
          </div>
          {test && !test.found && <p className="text-sm text-slate-500">Cliente não encontrado.</p>}
          {test?.found && (
            <div className="space-y-3 text-sm">
              <div><b>{test.client.name}</b> (ID {test.client.id})</div>
              {test.client.contracts.map((c: any) => (
                <div key={c.id} className="rounded-lg bg-slate-50 p-2">Contrato {c.id} — {c.plan} — <b className={c.blocked ? 'text-red-600' : 'text-emerald-600'}>{c.statusLabel}</b></div>
              ))}
              <div className="font-semibold">Faturas em aberto: {test.invoices.length}</div>
              {test.invoices.slice(0, 5).map((i: any) => <div key={i.id} className="text-slate-600">{i.dueDate} — {money(i.amount)}{i.pixCode ? ' — PIX ✓' : ''}</div>)}
            </div>
          )}
        </Card>
      </div>
    </PageShell>
  );
}
