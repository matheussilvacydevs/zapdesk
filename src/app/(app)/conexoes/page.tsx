'use client';
import { AlertTriangle, KeyRound, Loader2, Plus, QrCode, Smartphone, Trash2, Unplug } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, getSocket } from '@/lib/client';
import { formatPhone } from '@/lib/utils';
import { PageShell } from '@/components/page';
import { Button, Card, ErrorText, Field, Input, Modal, PageHeader, Textarea, Toggle, cx } from '@/components/ui';

type Conn = {
  id: string; name: string; status: 'DISCONNECTED' | 'QRCODE' | 'CONNECTING' | 'CONNECTED'; qrCode: string | null; pairingCode: string | null; phone: string | null;
  isDefault: boolean; botEnabled: boolean; greetingMessage: string; closingMessage: string;
};

const STATUS = {
  CONNECTED: { label: 'Conectado', cls: 'bg-emerald-100 text-emerald-700' },
  QRCODE: { label: 'Aguardando pareamento', cls: 'bg-amber-100 text-amber-700' },
  CONNECTING: { label: 'Conectando…', cls: 'bg-sky-100 text-sky-700' },
  DISCONNECTED: { label: 'Desconectado', cls: 'bg-slate-100 text-slate-600' },
};

export default function ConexoesPage() {
  const [list, setList] = useState<Conn[]>([]);
  const [qrFor, setQrFor] = useState<string | null>(null);
  const [edit, setEdit] = useState<Conn | null>(null);
  const [worker, setWorker] = useState<{ mode: string; online: boolean; error?: string } | null>(null);

  useEffect(() => {
    api<Conn[]>('/api/connections').then(setList);
    api('/api/connections/status').then(setWorker).catch(() => {});
    const s = getSocket();
    const on = (c: Conn) => {
      setList((prev) => prev.map((x) => (x.id === c.id ? c : x)));
      if (c.status === 'CONNECTED') setQrFor((q) => (q === c.id ? null : q));
    };
    s.on('connection:update', on);
    return () => { s.off('connection:update', on); };
  }, []);

  // Reserva: enquanto a janela de conexão estiver aberta, consulta o QR/código também por HTTP
  // (cobre o caso do tempo real cair ou ser bloqueado pela rede)
  useEffect(() => {
    if (!qrFor) return;
    const tick = () => api<Conn[]>('/api/connections').then((l) => {
      setList(l);
      if (l.find((c) => c.id === qrFor)?.status === 'CONNECTED') setQrFor(null);
    }).catch(() => {});
    const t = setInterval(tick, 3000);
    return () => clearInterval(t);
  }, [qrFor]);

  async function add() {
    const name = prompt('Nome da conexão (ex.: Suporte, Financeiro):');
    if (!name) return;
    const c = await api<Conn>('/api/connections', { body: { name } });
    setList((p) => [...p, c]);
  }
  function openConnect(id: string) {
    setQrFor(id);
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
      <PageHeader title="Conexões" subtitle="Números de WhatsApp conectados por QR code ou código de pareamento" actions={<Button onClick={add}><Plus size={16} /> Nova conexão</Button>} />
      {worker && !worker.online && (
        <div className="mb-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="shrink-0" size={20} />
          <div>
            <b>Servidor do WhatsApp (worker) {worker.mode === 'none' ? 'não configurado' : 'fora do ar'}.</b>{' '}
            {worker.mode === 'none'
              ? 'Na Vercel, as conexões dependem do worker. Suba o worker (Railway) e defina WORKER_URL, NEXT_PUBLIC_WORKER_URL e WORKER_SECRET no projeto.'
              : `O painel não conseguiu falar com o worker (${worker.error ?? 'sem resposta'}). Confira se ele está rodando e se WORKER_SECRET é igual nos dois lados.`}
          </div>
        </div>
      )}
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
                <Button size="sm" onClick={() => openConnect(c.id)}><Smartphone size={14} /> {c.status === 'DISCONNECTED' ? 'Conectar' : 'Ver pareamento'}</Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setEdit(c)}>Configurar</Button>
              <Button variant="ghost" size="sm" onClick={() => remove(c.id)}><Trash2 size={14} /></Button>
            </div>
          </Card>
        ))}
      </div>

      {qrConn && <ConnectModal conn={qrConn} onClose={() => setQrFor(null)} />}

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

function ConnectModal({ conn, onClose }: { conn: Conn; onClose: () => void }) {
  const [method, setMethod] = useState<'qr' | 'code'>(conn.pairingCode ? 'code' : 'qr');
  const [phone, setPhone] = useState('55');
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [codeRequested, setCodeRequested] = useState(false);
  useEffect(() => { if (conn.status === 'DISCONNECTED' || conn.status === 'CONNECTED') setCodeRequested(false); }, [conn.status]);

  async function start(m: 'qr' | 'code') {
    setError(null);
    setStarting(true);
    try {
      await api(`/api/connections/${conn.id}`, { body: { action: 'start', method: m, phone: m === 'code' ? phone : undefined } });
      setCodeRequested(m === 'code');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStarting(false);
    }
  }

  // QR: inicia sozinho ao abrir, se ainda não estiver pareando
  useEffect(() => {
    if (method === 'qr' && conn.status === 'DISCONNECTED') start('qr');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method]);

  const showQr = method === 'qr' && conn.qrCode && !conn.pairingCode;
  const showCode = method === 'code' && conn.pairingCode;

  return (
    <Modal open onClose={onClose} title={`Conectar ${conn.name}`}>
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
        {([['qr', 'QR code', QrCode], ['code', 'Código pelo número', KeyRound]] as const).map(([k, label, Icon]) => (
          <button key={k} onClick={() => { setMethod(k); setError(null); }} className={cx('flex items-center justify-center gap-1.5 rounded-md py-2 text-sm font-medium', method === k ? 'bg-surface shadow text-emerald-700' : 'text-slate-600')}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {method === 'qr' && (
        <div className="flex flex-col items-center gap-4 text-center">
          {showQr ? (
            <img src={conn.qrCode!} alt="QR code" className="h-64 w-64" />
          ) : (
            <div className="flex h-64 w-64 items-center justify-center"><Loader2 className="animate-spin text-slate-400" size={40} /></div>
          )}
          <ol className="list-decimal space-y-1 pl-5 text-left text-sm text-slate-600">
            <li>Abra o WhatsApp no celular</li>
            <li>Toque em <b>Mais opções</b> ou <b>Configurações</b> → <b>Dispositivos conectados</b></li>
            <li>Toque em <b>Conectar um dispositivo</b> e aponte para este código</li>
          </ol>
          {conn.status === 'DISCONNECTED' && !starting && <Button onClick={() => start('qr')}>Gerar novo QR code</Button>}
        </div>
      )}

      {method === 'code' && (
        <div className="space-y-4">
          {showCode ? (
            <div className="text-center">
              <p className="mb-2 text-sm text-slate-500">Digite este código no celular:</p>
              <div className="select-all rounded-xl bg-zinc-900 py-4 font-mono text-4xl font-bold tracking-[0.25em] text-white">{conn.pairingCode}</div>
            </div>
          ) : (
            <>
              <Field label="Número do WhatsApp que vai ser conectado" hint="Com DDI e DDD, só números. Ex.: 5511999998888">
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" />
              </Field>
              <Button className="w-full" onClick={() => start('code')} disabled={starting || phone.replace(/\D/g, '').length < 12}>
                {starting || codeRequested ? <><Loader2 size={16} className="animate-spin" /> Gerando código…</> : 'Gerar código'}
              </Button>
            </>
          )}
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
            <li>No celular desse número, abra o WhatsApp → <b>Dispositivos conectados</b></li>
            <li>Toque em <b>Conectar um dispositivo</b></li>
            <li>Toque em <b>Conectar com número de telefone</b> (embaixo da câmera)</li>
            <li>Digite o código de 8 caracteres mostrado aqui</li>
          </ol>
          {showCode && <p className="text-center text-xs text-slate-400">O código expira em alguns minutos. Se expirar, gere outro.</p>}
          {showCode && conn.status === 'DISCONNECTED' && <Button variant="secondary" className="w-full" onClick={() => start('code')}>Gerar novo código</Button>}
        </div>
      )}
      <div className="mt-3"><ErrorText error={error} /></div>
    </Modal>
  );
}
