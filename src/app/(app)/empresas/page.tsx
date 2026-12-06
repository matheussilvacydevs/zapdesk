'use client';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { PageShell } from '@/components/page';
import { Button, Card, ErrorText, Field, Input, Modal, PageHeader, Toggle } from '@/components/ui';

type Company = { id: string; name: string; document: string | null; active: boolean; createdAt: string; _count: { users: number; connections: number; tickets: number } };

export default function EmpresasPage() {
  const [list, setList] = useState<Company[]>([]);
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => api<Company[]>('/api/companies').then(setList);
  useEffect(() => { load(); }, []);

  async function create() {
    setError(null);
    try {
      await api('/api/companies', { body: form });
      setForm(null);
      load();
    } catch (e) { setError((e as Error).message); }
  }

  return (
    <PageShell>
      <PageHeader title="Empresas" subtitle="Provedores clientes da plataforma (multiempresa)" actions={<Button onClick={() => { setError(null); setForm({ name: '', document: '', adminName: '', adminEmail: '', adminPassword: '' }); }}><Plus size={16} /> Nova empresa</Button>} />
      <Card>
        <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
          <thead className="border-b bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Empresa</th><th>Usuários</th><th>Conexões</th><th>Atendimentos</th><th>Ativa</th></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id} className="border-b last:border-0">
                <td className="px-5 py-3"><div className="font-medium">{c.name}</div><div className="text-xs text-slate-500">{c.document}</div></td>
                <td>{c._count.users}</td><td>{c._count.connections}</td><td>{c._count.tickets}</td>
                <td><Toggle checked={c.active} onChange={async (v) => { await api(`/api/companies/${c.id}`, { method: 'PATCH', body: { active: v } }); load(); }} /></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Card>
      <Modal open={!!form} onClose={() => setForm(null)} title="Nova empresa">
        {form && (
          <div className="space-y-3">
            <Field label="Nome do provedor"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="CNPJ"><Input value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} /></Field>
            <p className="pt-2 text-xs font-semibold uppercase text-slate-500">Administrador da empresa</p>
            <Field label="Nome"><Input value={form.adminName} onChange={(e) => setForm({ ...form, adminName: e.target.value })} /></Field>
            <Field label="E-mail"><Input type="email" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} /></Field>
            <Field label="Senha"><Input type="password" value={form.adminPassword} onChange={(e) => setForm({ ...form, adminPassword: e.target.value })} /></Field>
            <ErrorText error={error} />
            <Button className="w-full" onClick={create}>Criar empresa</Button>
          </div>
        )}
      </Modal>
    </PageShell>
  );
}
