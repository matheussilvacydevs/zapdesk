'use client';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { PageShell } from '@/components/page';
import { Button, Card, Empty, Field, Input, Modal, PageHeader } from '@/components/ui';

type Queue = { id: string; name: string; color: string; users: { userId: string }[] };

export default function SetoresPage() {
  const [list, setList] = useState<Queue[]>([]);
  const [edit, setEdit] = useState<Partial<Queue> | null>(null);
  const load = () => api<Queue[]>('/api/queues').then(setList);
  useEffect(() => { load(); }, []);

  async function save() {
    if (!edit?.name) return;
    if (edit.id) await api(`/api/queues/${edit.id}`, { method: 'PATCH', body: { name: edit.name, color: edit.color } });
    else await api('/api/queues', { body: { name: edit.name, color: edit.color } });
    setEdit(null);
    load();
  }
  async function remove(q: Queue) {
    if (!confirm(`Excluir o setor ${q.name}?`)) return;
    await api(`/api/queues/${q.id}`, { method: 'DELETE' });
    load();
  }

  return (
    <PageShell>
      <PageHeader title="Setores" subtitle="Filas de atendimento (Financeiro, Suporte, Comercial…)" actions={<Button onClick={() => setEdit({ color: '#2563eb' })}><Plus size={16} /> Novo setor</Button>} />
      <Card>
        {!list.length && <Empty>Nenhum setor cadastrado.</Empty>}
        {list.map((q) => (
          <div key={q.id} className="flex items-center gap-3 border-b px-5 py-3 last:border-0">
            <span className="h-4 w-4 rounded-full" style={{ background: q.color }} />
            <span className="flex-1 font-medium">{q.name}</span>
            <span className="text-sm text-slate-500">{q.users.length} atendente(s)</span>
            <Button variant="ghost" size="sm" onClick={() => setEdit(q)}><Pencil size={14} /></Button>
            <Button variant="ghost" size="sm" onClick={() => remove(q)}><Trash2 size={14} /></Button>
          </div>
        ))}
      </Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar setor' : 'Novo setor'}>
        <div className="space-y-3">
          <Field label="Nome"><Input value={edit?.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus /></Field>
          <Field label="Cor"><input type="color" value={edit?.color ?? '#2563eb'} onChange={(e) => setEdit({ ...edit, color: e.target.value })} className="h-10 w-20 rounded border" /></Field>
          <Button className="w-full" onClick={save}>Salvar</Button>
        </div>
      </Modal>
    </PageShell>
  );
}
