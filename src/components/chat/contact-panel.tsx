'use client';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { formatDoc, formatPhone } from '@/lib/utils';
import { Button, Field, Input, Textarea, cx } from '../ui';
import { Avatar } from './ticket-list';
import { ContactCards } from '../kanban/contact-cards';
import type { Tag, Ticket } from './types';

export function ContactPanel({ ticket, tags, onClose }: { ticket: Ticket; tags: Tag[]; onClose: () => void }) {
  const c = ticket.contact;
  const [form, setForm] = useState({ name: c.name, email: c.email ?? '', document: c.document ?? '', notes: c.notes ?? '' });
  const [tagIds, setTagIds] = useState<string[]>(c.tags.map((t) => t.tag.id));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm({ name: c.name, email: c.email ?? '', document: c.document ?? '', notes: c.notes ?? '' });
    setTagIds(c.tags.map((t) => t.tag.id));
  }, [c]);

  async function save() {
    setSaving(true);
    try {
      await api(`/api/contacts/${c.id}`, { method: 'PATCH', body: { ...form, email: form.email || null, document: form.document || null, notes: form.notes || null, tagIds } });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-surface lg:static lg:z-auto lg:w-80 lg:shrink-0 lg:border-l lg:border-slate-200">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="font-semibold">Dados do contato</span>
        <button onClick={onClose} className="rounded p-1 hover:bg-slate-100"><X size={18} /></button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4 scroll-thin">
        <div className="flex flex-col items-center gap-2 text-center">
          <Avatar name={c.name} url={c.avatarUrl} size={72} />
          <div className="text-sm text-slate-500">{formatPhone(c.number)}</div>
          {c.erpClientId && <div className="rounded bg-sky-50 px-2 py-0.5 text-xs text-sky-700">Cliente ERP #{c.erpClientId}</div>}
        </div>
        <Field label="Nome"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="CPF / CNPJ" hint={form.document ? formatDoc(form.document) : 'Usado pelo chatbot para consultar o ERP'}>
          <Input value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} />
        </Field>
        <Field label="E-mail"><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Etiquetas">
          <div className="flex flex-wrap gap-1.5">
            {tags.map((t) => {
              const on = tagIds.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTagIds(on ? tagIds.filter((x) => x !== t.id) : [...tagIds, t.id])}
                  className={cx('rounded-full border px-2 py-0.5 text-xs', on ? 'text-white' : 'bg-surface text-slate-600')}
                  style={on ? { background: t.color, borderColor: t.color } : { borderColor: t.color }}
                >
                  {t.name}
                </button>
              );
            })}
            {!tags.length && <span className="text-xs text-slate-400">Nenhuma etiqueta cadastrada</span>}
          </div>
        </Field>
        <Field label="Observações"><Textarea rows={4} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
        <Button className="w-full" onClick={save} disabled={saving}>{saved ? 'Salvo ✓' : saving ? 'Salvando...' : 'Salvar'}</Button>
        <ContactCards contact={c} />
        <div className="space-y-1 border-t pt-3 text-xs text-slate-500">
          <div>Conexão: {ticket.connection.name}</div>
          <div>Aberto em: {new Date(ticket.createdAt).toLocaleString('pt-BR')}</div>
        </div>
      </div>
    </div>
  );
}
