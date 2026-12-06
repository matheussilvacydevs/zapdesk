'use client';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { PageShell } from '@/components/page';
import { isManagerRole, useMe } from '@/components/session';
import { Button, Card, Empty, Field, Input, Modal, PageHeader, Textarea } from '@/components/ui';

type QR = { id: string; shortcut: string; message: string };

export default function RespostasPage() {
  const me = useMe();
  const canEdit = isManagerRole(me.role);
  const [list, setList] = useState<QR[]>([]);
  const [edit, setEdit] = useState<Partial<QR> | null>(null);
  const load = () => api<QR[]>('/api/quick-replies').then(setList);
  useEffect(() => { load(); }, []);

  async function save() {
    if (!edit?.shortcut || !edit.message) return;
    if (edit.id) await api(`/api/quick-replies/${edit.id}`, { method: 'PATCH', body: { shortcut: edit.shortcut, message: edit.message } });
    else await api('/api/quick-replies', { body: { shortcut: edit.shortcut, message: edit.message } });
    setEdit(null);
    load();
  }

  return (
    <PageShell>
      <PageHeader title="Respostas rápidas" subtitle="No chat, digite / para usar. Variáveis: {{nome}}, {{atendente}}, {{protocolo}}" actions={canEdit && <Button onClick={() => setEdit({})}><Plus size={16} /> Nova</Button>} />
      <Card>
        {!list.length && <Empty>Nenhuma resposta rápida.</Empty>}
        {list.map((r) => (
          <div key={r.id} className="flex items-start gap-4 border-b px-5 py-3 last:border-0">
            <span className="w-32 shrink-0 font-mono text-sm text-emerald-700">/{r.shortcut}</span>
            <span className="flex-1 whitespace-pre-wrap text-sm text-slate-600">{r.message}</span>
            {canEdit && (
              <>
                <Button variant="ghost" size="sm" onClick={() => setEdit(r)}><Pencil size={14} /></Button>
                <Button variant="ghost" size="sm" onClick={async () => { if (confirm('Excluir?')) { await api(`/api/quick-replies/${r.id}`, { method: 'DELETE' }); load(); } }}><Trash2 size={14} /></Button>
              </>
            )}
          </div>
        ))}
      </Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar resposta' : 'Nova resposta'}>
        <div className="space-y-3">
          <Field label="Atalho"><Input value={edit?.shortcut ?? ''} onChange={(e) => setEdit({ ...edit, shortcut: e.target.value })} placeholder="ex.: boleto" /></Field>
          <Field label="Mensagem"><Textarea rows={5} value={edit?.message ?? ''} onChange={(e) => setEdit({ ...edit, message: e.target.value })} /></Field>
          <Button className="w-full" onClick={save}>Salvar</Button>
        </div>
      </Modal>
    </PageShell>
  );
}
