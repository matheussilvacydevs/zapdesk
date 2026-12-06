'use client';
import { Loader2, MessageCircle, Search, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { formatPhone } from '@/lib/utils';
import { Button, ErrorText, Field, Input, Modal, Select, Textarea } from '../ui';
import { Avatar } from '../chat/ticket-list';
import { openChat } from './open-chat';
import type { BoardColumn, BoardSummary, KCard, UserLite } from './types';

type ContactLite = { id: string; name: string; number: string; avatarUrl: string | null };
type Draft = { title: string; value: string; columnId: string; assigneeId: string; dueDate: string; notes: string; contact: (ContactLite & { tickets?: { id: string }[] }) | null };

/** Criar/editar um card. `card` vazio = novo card na coluna `columnId`. */
export function CardModal({
  open, onClose, boardId: fixedBoard, columns: fixedColumns, boards, users, card, columnId, presetContact, onSaved,
}: {
  open: boolean; onClose: () => void; boardId?: string; columns?: BoardColumn[]; boards?: BoardSummary[]; users: UserLite[];
  card?: KCard | null; columnId?: string; presetContact?: ContactLite | null; onSaved?: (c: KCard | null) => void;
}) {
  const [d, setD] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickedBoard, setPickedBoard] = useState(boards?.[0]?.id ?? '');
  const boardId = fixedBoard ?? pickedBoard;
  const columns = fixedColumns ?? boards?.find((b) => b.id === pickedBoard)?.columns ?? [];

  useEffect(() => {
    if (!open) return;
    setError(null);
    setD(card
      ? { title: card.title, value: card.value ? String(card.value).replace('.', ',') : '', columnId: card.columnId, assigneeId: card.assigneeId ?? '', dueDate: card.dueDate?.slice(0, 10) ?? '', notes: card.notes, contact: card.contact }
      : { title: presetContact?.name ?? '', value: '', columnId: columnId ?? columns[0]?.id ?? '', assigneeId: '', dueDate: '', notes: '', contact: presetContact ?? null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, card, columnId, presetContact]);

  if (!d) return null;
  const set = (p: Partial<Draft>) => setD({ ...d, ...p });

  async function save() {
    if (!d) return;
    setSaving(true);
    setError(null);
    const value = Number(d.value.replace(/\./g, '').replace(',', '.')) || 0;
    const body = { title: d.title.trim() || d.contact?.name || '', value, contactId: d.contact?.id ?? null, assigneeId: d.assigneeId || null, dueDate: d.dueDate || null, notes: d.notes };
    try {
      const r = card
        ? await api<KCard>(`/api/cards/${card.id}`, { method: 'PATCH', body: { ...body, ...(d.columnId !== card.columnId ? { columnId: d.columnId, beforeId: null } : {}) } })
        : await api<KCard>('/api/cards', { body: { ...body, boardId, columnId: d.columnId, ...(d.assigneeId ? {} : { assigneeId: undefined }) } });
      onSaved?.(r);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function remove() {
    if (!card || !confirm('Excluir este card?')) return;
    await api(`/api/cards/${card.id}`, { method: 'DELETE' });
    onSaved?.(null);
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={card ? 'Editar card' : 'Novo card'}>
      <div className="space-y-3">
        <Field label="Cliente (contato)">
          {d.contact ? (
            <div className="flex items-center gap-2 rounded-lg border p-2">
              <Avatar name={d.contact.name} url={d.contact.avatarUrl} size={34} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{d.contact.name}</div>
                <div className="text-xs text-slate-500">{formatPhone(d.contact.number)}</div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => openChat({ ...d.contact!, tickets: d.contact!.tickets })} title="Abrir conversa"><MessageCircle size={14} /> Conversa</Button>
              <button onClick={() => set({ contact: null })} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Remover contato"><X size={16} /></button>
            </div>
          ) : (
            <ContactSearch onPick={(c) => set({ contact: c, title: d.title || c.name })} />
          )}
        </Field>
        {boards && !card && boards.length > 1 && (
          <Field label="Quadro">
            <Select value={pickedBoard} onChange={(e) => { setPickedBoard(e.target.value); set({ columnId: boards.find((b) => b.id === e.target.value)?.columns[0]?.id ?? '' }); }}>
              {boards.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Título"><Input value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder={d.contact?.name || 'Ex.: Plano 500 MB — empresa X'} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Valor (R$)"><Input inputMode="decimal" value={d.value} onChange={(e) => set({ value: e.target.value.replace(/[^\d.,]/g, '') })} placeholder="0,00" /></Field>
          <Field label="Prazo"><Input type="date" value={d.dueDate} onChange={(e) => set({ dueDate: e.target.value })} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Etapa">
            <Select value={d.columnId} onChange={(e) => set({ columnId: e.target.value })}>
              {columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Responsável">
            <Select value={d.assigneeId} onChange={(e) => set({ assigneeId: e.target.value })}>
              <option value="">{card ? 'Ninguém' : 'Eu'}</option>
              {users.filter((u) => u.active || u.id === d.assigneeId).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Anotações"><Textarea rows={4} value={d.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Detalhes da negociação, endereço, próximo passo…" /></Field>
        <ErrorText error={error} />
        <div className="flex gap-2">
          {card && <Button variant="ghost" className="text-red-600" onClick={remove}><Trash2 size={15} /> Excluir</Button>}
          <Button className="ml-auto" onClick={save} disabled={saving || (!d.title.trim() && !d.contact)}>{saving ? 'Salvando...' : card ? 'Salvar' : 'Criar card'}</Button>
        </div>
      </div>
    </Modal>
  );
}

function ContactSearch({ onPick }: { onPick: (c: ContactLite & { tickets?: { id: string }[] }) => void }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState<ContactLite[] | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (q.trim().length < 2) return setList(null);
    setLoading(true);
    const t = setTimeout(() => {
      api<ContactLite[]>(`/api/contacts?search=${encodeURIComponent(q.trim())}`).then((r) => setList(r.slice(0, 8))).finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="relative">
      <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-surface px-2.5 focus-within:border-emerald-500">
        {loading ? <Loader2 size={15} className="animate-spin text-slate-400" /> : <Search size={15} className="text-slate-400" />}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome ou telefone (opcional)" className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none" />
      </div>
      {list && (
        <div className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-lg border bg-surface shadow-lg scroll-thin">
          {list.map((c) => (
            <button key={c.id} onClick={() => { onPick(c); setQ(''); }} className="flex w-full items-center gap-2 px-2.5 py-2 text-left hover:bg-slate-50">
              <Avatar name={c.name} url={c.avatarUrl} size={28} />
              <span className="min-w-0 flex-1 truncate text-sm">{c.name}</span>
              <span className="text-xs text-slate-400">{formatPhone(c.number)}</span>
            </button>
          ))}
          {!list.length && <p className="p-3 text-center text-xs text-slate-400">Nenhum contato encontrado</p>}
        </div>
      )}
    </div>
  );
}
