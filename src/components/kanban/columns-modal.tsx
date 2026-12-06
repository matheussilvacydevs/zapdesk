'use client';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { Button, ErrorText, Field, Input, Modal, cx } from '../ui';
import { COLUMN_COLORS, type Board } from './types';

type Col = { id?: string; name: string; color: string; count: number };

/** Renomear o quadro e editar as etapas (colunas). */
export function ColumnsModal({ open, onClose, board, onSaved, onDeleted }: { open: boolean; onClose: () => void; board: Board; onSaved: () => void; onDeleted: () => void }) {
  const [name, setName] = useState(board.name);
  const [cols, setCols] = useState<Col[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    setName(board.name);
    setCols(board.columns.map((c) => ({ ...c, count: board.cards.filter((k) => k.columnId === c.id).length })));
    setError(null);
  }, [open, board]);

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= cols.length) return;
    const n = [...cols];
    [n[i], n[j]] = [n[j], n[i]];
    setCols(n);
  };

  async function save() {
    setSaving(true);
    setError(null);
    try {
      if (name.trim() !== board.name) await api(`/api/boards/${board.id}`, { method: 'PATCH', body: { name: name.trim() } });
      await api(`/api/boards/${board.id}/columns`, { method: 'PUT', body: { columns: cols.map(({ id, name, color }) => ({ id, name: name.trim(), color })) } });
      onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function removeBoard() {
    const typed = prompt(`Excluir o quadro e TODOS os ${board.cards.length} card(s)?\n\nDigite o nome do quadro para confirmar:\n${board.name}`);
    if (typed === null) return;
    if (typed.trim() !== board.name) return alert('Nome não confere.');
    await api(`/api/boards/${board.id}`, { method: 'DELETE' });
    onDeleted();
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Editar quadro">
      <div className="space-y-4">
        <Field label="Nome do quadro"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <div>
          <div className="mb-1.5 text-sm font-medium text-slate-700">Etapas</div>
          <div className="space-y-2">
            {cols.map((c, i) => (
              <div key={c.id ?? `new${i}`} className="rounded-lg border p-2">
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: c.color }} />
                  <input value={c.name} onChange={(e) => setCols(cols.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} className="min-w-0 flex-1 bg-transparent px-1 py-1 text-sm font-medium outline-none" placeholder="Nome da etapa" />
                  <span className="text-xs text-slate-400">{c.count}</span>
                  <button onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30" aria-label="Subir"><ArrowUp size={14} /></button>
                  <button onClick={() => move(i, 1)} disabled={i === cols.length - 1} className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30" aria-label="Descer"><ArrowDown size={14} /></button>
                  <button onClick={() => setCols(cols.filter((_, k) => k !== i))} disabled={c.count > 0 || cols.length === 1} title={c.count ? 'Mova os cards antes de remover' : 'Remover'} className="rounded p-1 text-red-500 hover:bg-red-50 disabled:opacity-30"><Trash2 size={14} /></button>
                </div>
                <div className="mt-1.5 flex gap-1.5 pl-5">
                  {COLUMN_COLORS.map((col) => (
                    <button key={col} onClick={() => setCols(cols.map((x, k) => (k === i ? { ...x, color: col } : x)))} className={cx('h-5 w-5 rounded-full ring-offset-2 ring-offset-surface', c.color === col && 'ring-2 ring-slate-400')} style={{ background: col }} aria-label={col} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => setCols([...cols, { name: '', color: COLUMN_COLORS[cols.length % COLUMN_COLORS.length], count: 0 }])} disabled={cols.length >= 20}><Plus size={14} /> Adicionar etapa</Button>
        </div>
        <ErrorText error={error} />
        <div className="flex gap-2 border-t pt-3">
          <Button variant="ghost" className="text-red-600" onClick={removeBoard}><Trash2 size={15} /> Excluir quadro</Button>
          <Button className="ml-auto" onClick={save} disabled={saving || cols.some((c) => !c.name.trim()) || !name.trim()}>{saving ? 'Salvando...' : 'Salvar'}</Button>
        </div>
      </div>
    </Modal>
  );
}
