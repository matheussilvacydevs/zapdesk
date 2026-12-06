'use client';
import { Loader2, Plus, QrCode, Smartphone, Trash2, Unplug } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, getSocket } from '@/lib/client';
import { formatPhone } from '@/lib/utils';
import { PageShell } from '@/components/page';
import { Button, Card, Field, Input, Modal, PageHeader, Textarea, Toggle } from '@/components/ui';

type Conn = {
  id: string; name: string; status: 'DISCONNECTED' | 'QRCODE' | 'CONNECTING' | 'CONNECTED'; qrCode: string | null; phone: string | null;
  isDefault: boolean; botEnabled: boolean; greetingMessage: string; closingMessage: string;
};

const STATUS = {
  CONNECTED: { label: 'Conectado', cls: 'bg-emerald-100 text-emerald-700' },
  QRCODE: { label: 'Aguardando leitura do QR', cls: 'bg-amber-100 text-amber-700' },
  CONNECTING: { label: 'Conectando…', cls: 'bg-sky-100 text-sky-700' },
  DISCONNECTED: { label: 'Desconectado', cls: 'bg-slate-100 text-slate-600' },
};

export default function ConexoesPage() {
  const [list, setList] = useState<Conn[]>([]);
  const [qrFor, setQrFor] = useState<string | null>(null);
  const [edit, setEdit] = useState<Conn | null>(null);

  useEffect(() => {
    api<Conn[]>('/api/connections').then(setList);
    const s = getSocket();
    const on = (c: Conn) => {
      setList((prev) => prev.map((x) => (x.id === c.id ? c : x)));
      if (c.status === 'CONNECTED') setQrFor((q) => (q === c.id ? null : q));
    };
    s.on('connection:update', on);
    return () => { s.off('connection:update', on); };
  }, []);

  async function add() {
    const name = prompt('Nome da conexão (ex.: Suporte, Financeiro):');
    if (!name) return;
    const c = await api<Conn>('/api/connections', { body: { name } });
    setList((p) => [...p, c]);
  }
  async function start(id: string) {
    setQrFor(id);
    await api(`/api/connections/${id}`, { body: { action: 'start' } }).catch((e) => alert(e.message));
  }
  async function logout(id: string) {
    if (!confirm('Desconectar este WhatsApp? Será preciso ler o QR novamente.')) return;
    await api(`/api/connections/${id}`, { body: { action: 'logout' } }).catch((e) => alert(e.message));
  }
  async function remove(id: string) {
    if (!confirm('Excluir esta conexão e TODOS os atendimentos dela?')) return;
    await api(`/api/connections/${id}`, { method: 'DELETE' });
    setList((p) => p.filter((x) => x.id !== id));
  }

  const qrConn = list.find((c) => c.id === qrFor);

  return (
    <PageShell>
      <PageHeader title="Conexões" subtitle="Números de WhatsApp conectados via QR code" actions={<Button onClick={add}><Plus size={16} /> Nova conexão</Button>} />
      <div className="grid gap-4 md:grid-cols-2">
        {list.map((c) => (
          <Card key={c.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600"><Smartphone /></div>
                <div>
                  <div className="font-semibold">{c.name} {c.isDefault && <span className="ml-1 rounded bg-slate-100 px-1.5 text-[10px] text-slate-500">PADRÃO</span>}</div>
                  <div className="text-sm text-slate-500">{c.phone ? formatPhone(c.phone) : 'Sem número'}</div>
                </div>
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[c.status].cls}`}>{STATUS[c.status].label}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {c.status === 'CONNECTED' ? (
                <Button variant="secondary" size="sm" onClick={() => logout(c.id)}><Unplug size={14} /> Desconectar</Button>
              ) : (
                <Button size="sm" onClick={() => start(c.id)}><QrCode size={14} /> {c.status === 'DISCONNECTED' ? 'Conectar (QR code)' : 'Ver QR code'}</Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setEdit(c)}>Configurar</Button>
              <Button variant="ghost" size="sm" onClick={() => remove(c.id)}><Trash2 size={14} /></Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={!!qrConn} onClose={() => setQrFor(null)} title={`Conectar ${qrConn?.name ?? ''}`}>
        <div className="flex flex-col items-center gap-4 text-center">
          {qrConn?.qrCode ? (
            <img src={qrConn.qrCode} alt="QR code" className="h-64 w-64" />
          ) : (
            <div className="flex h-64 w-64 items-center justify-center"><Loader2 className="animate-spin text-slate-400" size={40} /></div>
          )}
          <ol className="list-decimal space-y-1 pl-5 text-left text-sm text-slate-600">
            <li>Abra o WhatsApp no celular</li>
            <li>Toque em <b>Mais opções</b> ou <b>Configurações</b> → <b>Dispositivos conectados</b></li>
            <li>Toque em <b>Conectar um dispositivo</b> e aponte para este código</li>
          </ol>
          {qrConn?.status === 'DISCONNECTED' && <Button onClick={() => start(qrConn.id)}>Gerar novo QR code</Button>}
        </div>
      </Modal>

      {edit && <EditModal conn={edit} onClose={() => setEdit(null)} onSaved={(c) => { setList((p) => p.map((x) => (x.id === c.id ? c : c.isDefault ? { ...x, isDefault: false } : x))); setEdit(null); }} />}
    </PageShell>
  );
}

function EditModal({ conn, onClose, onSaved }: { conn: Conn; onClose: () => void; onSaved: (c: Conn) => void }) {
  const [f, setF] = useState(conn);
  async function save() {
    const c = await api<Conn>(`/api/connections/${conn.id}`, { method: 'PATCH', body: { name: f.name, isDefault: f.isDefault, botEnabled: f.botEnabled, greetingMessage: f.greetingMessage, closingMessage: f.closingMessage } });
    onSaved(c);
  }
  return (
    <Modal open onClose={onClose} title="Configurar conexão" wide>
      <div className="space-y-4">
        <Field label="Nome"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="flex gap-6">
          <Toggle checked={f.isDefault} onChange={(v) => setF({ ...f, isDefault: v })} label="Conexão padrão" />
          <Toggle checked={f.botEnabled} onChange={(v) => setF({ ...f, botEnabled: v })} label="Chatbot ativo" />
        </div>
        <Field label="Mensagem de boas-vindas" hint="Variáveis: {{nome}}, {{empresa}}, {{saudacao}} (Bom dia/Boa tarde), {{protocolo}}">
          <Textarea rows={3} value={f.greetingMessage} onChange={(e) => setF({ ...f, greetingMessage: e.target.value })} />
        </Field>
        <Field label="Mensagem de encerramento" hint="Variáveis: {{nome}}, {{protocolo}}, {{empresa}}, {{atendente}}. Deixe vazio para não enviar.">
          <Textarea rows={3} value={f.closingMessage} onChange={(e) => setF({ ...f, closingMessage: e.target.value })} />
        </Field>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={save}>Salvar</Button></div>
      </div>
    </Modal>
  );
}
