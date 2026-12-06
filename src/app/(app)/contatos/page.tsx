'use client';
import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { formatDoc, formatPhone } from '@/lib/utils';
import { PageShell } from '@/components/page';
import { Button, Card, Empty, ErrorText, Field, Input, Modal, PageHeader } from '@/components/ui';

type Contact = { id: string; name: string; number: string; email: string | null; document: string | null; tags: { tag: { id: string; name: string; color: string } }[]; _count: { tickets: number } };

export default function ContatosPage() {
  const [list, setList] = useState<Contact[]>([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<{ name: string; number: string; document: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => api<Contact[]>(`/api/contacts?search=${encodeURIComponent(search)}`).then(setList), 250);
    return () => clearTimeout(t);
  }, [search]);

  async function save() {
    if (!form) return;
    try {
      const c = await api<Contact>('/api/contacts', { body: form });
      setList((p) => [{ ...c, tags: [], _count: { tickets: 0 } }, ...p]);
      setForm(null);
    } catch (e) { setError((e as Error).message); }
  }

  return (
    <PageShell>
      <PageHeader title="Contatos" subtitle={`${list.length} contato(s)`} actions={<Button onClick={() => { setError(null); setForm({ name: '', number: '55', document: '' }); }}><Plus size={16} /> Novo contato</Button>} />
      <div className="relative mb-4 max-w-md">
        <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
        <Input className="pl-9" placeholder="Buscar por nome, telefone ou CPF" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <Card>
        {!list.length && <Empty>Nenhum contato encontrado.</Empty>}
        {!!list.length && (
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
            <thead className="border-b bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Nome</th><th>WhatsApp</th><th>CPF/CNPJ</th><th>Etiquetas</th><th>Atendimentos</th></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="px-5 py-2.5 font-medium">{c.name}</td>
                  <td>{formatPhone(c.number)}</td>
                  <td>{c.document ? formatDoc(c.document) : '—'}</td>
                  <td><div className="flex gap-1">{c.tags.map(({ tag }) => <span key={tag.id} className="rounded px-1.5 text-[11px] text-white" style={{ background: tag.color }}>{tag.name}</span>)}</div></td>
                  <td>{c._count.tickets}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
      <Modal open={!!form} onClose={() => setForm(null)} title="Novo contato">
        {form && (
          <div className="space-y-3">
            <Field label="Nome"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="WhatsApp (DDI + DDD + número)"><Input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} /></Field>
            <Field label="CPF/CNPJ"><Input value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} /></Field>
            <ErrorText error={error} />
            <Button className="w-full" onClick={save}>Salvar</Button>
          </div>
        )}
      </Modal>
    </PageShell>
  );
}
