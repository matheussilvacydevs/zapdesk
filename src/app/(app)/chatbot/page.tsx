'use client';
import { Bot, CornerDownRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { PageShell } from '@/components/page';
import { Button, Card, ErrorText, Field, Input, Modal, PageHeader, Select, Textarea } from '@/components/ui';

type NodeType = 'MENU' | 'QUEUE' | 'MESSAGE' | 'ERP_INVOICE' | 'ERP_UNLOCK' | 'ERP_STATUS' | 'AI';
type BotNode = { id: string; parentId: string | null; key: string; label: string; type: NodeType; message: string | null; queueId: string | null; order: number };
type Queue = { id: string; name: string; color: string };

const TYPES: Record<NodeType, { label: string; desc: string; color: string }> = {
  MENU: { label: 'Submenu', desc: 'Mostra novas opções', color: 'bg-zinc-700' },
  QUEUE: { label: 'Transferir p/ setor', desc: 'Coloca o cliente na fila do setor', color: 'bg-emerald-600' },
  MESSAGE: { label: 'Mensagem', desc: 'Envia um texto informativo', color: 'bg-sky-600' },
  ERP_INVOICE: { label: '2ª via boleto/PIX', desc: 'Consulta faturas abertas no ERP', color: 'bg-amber-600' },
  ERP_UNLOCK: { label: 'Desbloqueio de confiança', desc: 'Libera o acesso via ERP', color: 'bg-amber-600' },
  ERP_STATUS: { label: 'Situação do contrato', desc: 'Mostra status dos contratos no ERP', color: 'bg-amber-600' },
  AI: { label: 'Assistente IA', desc: 'A inteligência artificial conversa e tira dúvidas', color: 'bg-violet-600' },
};

export default function ChatbotPage() {
  const [nodes, setNodes] = useState<BotNode[]>([]);
  const [queues, setQueues] = useState<Queue[]>([]);
  const [edit, setEdit] = useState<Partial<BotNode> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => api<BotNode[]>('/api/bot').then(setNodes);
  useEffect(() => { load(); api<Queue[]>('/api/queues').then(setQueues); }, []);

  const childrenOf = (id: string | null) => nodes.filter((n) => n.parentId === id).sort((a, b) => a.order - b.order || a.key.localeCompare(b.key));

  function openNew(parentId: string | null) {
    setError(null);
    const siblings = childrenOf(parentId);
    const next = String(siblings.reduce((m, n) => Math.max(m, Number(n.key) || 0), 0) + 1);
    setEdit({ parentId, key: next, label: '', type: 'QUEUE', message: '', queueId: queues[0]?.id ?? null, order: siblings.length + 1 });
  }

  async function save() {
    if (!edit) return;
    setError(null);
    try {
      const body = { key: edit.key, label: edit.label, type: edit.type, message: edit.message || null, queueId: edit.type === 'QUEUE' || edit.type === 'AI' ? edit.queueId : null, order: edit.order ?? 0, parentId: edit.parentId ?? null };
      if (edit.id) await api(`/api/bot/${edit.id}`, { method: 'PATCH', body });
      else await api('/api/bot', { body });
      setEdit(null);
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function remove(n: BotNode) {
    if (!confirm(`Excluir "${n.label}"${n.type === 'MENU' ? ' e todas as opções dentro dele' : ''}?`)) return;
    await api(`/api/bot/${n.id}`, { method: 'DELETE' });
    load();
  }

  function Tree({ parentId, depth }: { parentId: string | null; depth: number }) {
    return (
      <div className={depth ? 'ml-3 border-l-2 border-dashed border-slate-200 pl-2 sm:ml-8 sm:pl-4' : ''}>
        {childrenOf(parentId).map((n) => (
          <div key={n.id} className="py-1.5">
            <div className="flex items-center gap-2 rounded-lg border bg-surface px-2 py-2 shadow-sm sm:gap-3 sm:px-3">
              {depth > 0 && <CornerDownRight size={14} className="text-slate-300" />}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700">{n.key}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{n.label}</div>
                {(n.type === 'QUEUE' || n.type === 'AI') && <div className="truncate text-xs text-slate-500">{n.type === 'AI' ? 'Se precisar de humano → ' : '→ '}{queues.find((q) => q.id === n.queueId)?.name ?? 'Fila geral'}</div>}
              </div>
              <span className={`hidden rounded px-2 py-0.5 text-[11px] text-white sm:inline ${TYPES[n.type].color}`}>{TYPES[n.type].label}</span>
              {n.type === 'MENU' && <Button variant="ghost" size="sm" onClick={() => openNew(n.id)} title="Adicionar opção"><Plus size={14} /></Button>}
              <Button variant="ghost" size="sm" onClick={() => { setError(null); setEdit(n); }}><Pencil size={14} /></Button>
              <Button variant="ghost" size="sm" onClick={() => remove(n)}><Trash2 size={14} /></Button>
            </div>
            {n.type === 'MENU' && <Tree parentId={n.id} depth={depth + 1} />}
          </div>
        ))}
      </div>
    );
  }

  return (
    <PageShell>
      <PageHeader title="Chatbot / URA" subtitle="Menu automático enviado quando o cliente inicia uma conversa" actions={<Button onClick={() => openNew(null)}><Plus size={16} /> Opção no menu principal</Button>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="bg-slate-50 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-600"><Bot size={16} /> Menu principal</div>
          {nodes.length ? <Tree parentId={null} depth={0} /> : <p className="p-6 text-center text-sm text-slate-400">Sem opções: o chatbot fica desativado e todo contato cai direto na fila.</p>}
        </Card>
        <Card className="h-fit space-y-2 p-4 text-sm text-slate-600">
          <p className="font-semibold text-slate-800">Como funciona</p>
          <p>1. O cliente manda mensagem → recebe a saudação da conexão + este menu.</p>
          <p>2. Ele digita o número da opção. Submenus podem ter outras opções dentro.</p>
          <p>3. <b>0</b> volta ao menu principal e <b>#</b> chama um atendente (teclas reservadas).</p>
          <p>4. Opções de ERP pedem o CPF/CNPJ (só na primeira vez) e consultam o sistema do provedor.</p>
          <p>5. Após 3 respostas inválidas, o cliente é transferido para um atendente.</p>
          <p>6. <b>Assistente IA</b>: o cliente conversa com a inteligência artificial até resolver ou pedir um humano.</p>
        </Card>
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar opção' : 'Nova opção'} wide>
        {edit && (
          <div className="space-y-3">
            <div className="grid grid-cols-[90px_1fr] gap-3">
              <Field label="Tecla"><Input value={edit.key ?? ''} onChange={(e) => setEdit({ ...edit, key: e.target.value })} maxLength={3} /></Field>
              <Field label="Texto da opção"><Input value={edit.label ?? ''} onChange={(e) => setEdit({ ...edit, label: e.target.value })} placeholder="Ex.: Financeiro" autoFocus /></Field>
            </div>
            <Field label="Ação">
              <Select value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as NodeType })}>
                {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v.label} — {v.desc}</option>)}
              </Select>
            </Field>
            {edit.type === 'AI' && (
              <p className="rounded-lg bg-violet-50 p-3 text-sm text-violet-800">
                O cliente conversa livremente com a IA, que responde usando as <b>informações da empresa</b> cadastradas em Integrações › Inteligência artificial.
                Quando ele pedir um humano (ou a IA não souber), é transferido para o setor abaixo.
              </p>
            )}
            {(edit.type === 'QUEUE' || edit.type === 'AI') && (
              <Field label={edit.type === 'AI' ? 'Setor para transferir quando precisar de humano' : 'Setor'}>
                <Select value={edit.queueId ?? ''} onChange={(e) => setEdit({ ...edit, queueId: e.target.value || null })}>
                  <option value="">— Fila geral —</option>
                  {queues.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
                </Select>
              </Field>
            )}
            <Field
              label={edit.type === 'MENU' ? 'Título do submenu' : edit.type === 'MESSAGE' ? 'Mensagem' : edit.type?.startsWith('ERP') ? 'Mensagem pedindo CPF/CNPJ (opcional)' : edit.type === 'AI' ? 'Mensagem de boas-vindas do assistente (opcional)' : 'Mensagem ao transferir (opcional)'}
            >
              <Textarea rows={edit.type === 'MESSAGE' ? 6 : 3} value={edit.message ?? ''} onChange={(e) => setEdit({ ...edit, message: e.target.value })} />
            </Field>
            <Field label="Ordem"><Input type="number" value={edit.order ?? 0} onChange={(e) => setEdit({ ...edit, order: Number(e.target.value) })} /></Field>
            <ErrorText error={error} />
            <Button className="w-full" onClick={save}>Salvar</Button>
          </div>
        )}
      </Modal>
    </PageShell>
  );
}
