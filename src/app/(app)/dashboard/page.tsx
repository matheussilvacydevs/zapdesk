'use client';
import { useEffect, useState } from 'react';
import { api, getSocket } from '@/lib/client';
import { PageShell } from '@/components/page';
import { Download } from 'lucide-react';
import { Button, Card, Field, Input, Modal, PageHeader } from '@/components/ui';

type Data = {
  counts: Partial<Record<'BOT' | 'PENDING' | 'OPEN', number>>;
  closedToday: number; newToday: number; avgWaitMin: number; avgHandleMin: number;
  byQueue: { name: string; color: string; count: number }[];
  agents: { id: string; name: string; online: boolean; open: number; rating: number | null; ratings: number }[];
  rating: { avg: number | null; count: number };
};

const stars = (v: number) => '★★★★★'.slice(0, Math.round(v)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(v));

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-3xl font-bold text-slate-800">{value}</div>
      {hint && <div className="text-xs text-slate-400">{hint}</div>}
    </Card>
  );
}

export default function DashboardPage() {
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => {
    const load = () => api<Data>('/api/dashboard').then(setD).catch(() => {});
    load();
    const s = getSocket();
    let t: ReturnType<typeof setTimeout> | undefined;
    const debounced = () => { clearTimeout(t); t = setTimeout(load, 1500); };
    s.on('ticket:update', debounced);
    return () => { s.off('ticket:update', debounced); clearTimeout(t); };
  }, []);
  if (!d) return <PageShell><PageHeader title="Painel" /></PageShell>;
  const maxQ = Math.max(1, ...d.byQueue.map((q) => q.count));
  return (
    <PageShell>
      <PageHeader title="Painel" subtitle="Visão em tempo real do atendimento de hoje" actions={<ExportButton />} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-7">
        <Stat label="Aguardando" value={d.counts.PENDING ?? 0} />
        <Stat label="Em atendimento" value={d.counts.OPEN ?? 0} />
        <Stat label="No chatbot" value={d.counts.BOT ?? 0} />
        <Stat label="Novos hoje" value={d.newToday} />
        <Stat label="Encerrados hoje" value={d.closedToday} />
        <Stat label="Espera média" value={`${d.avgWaitMin} min`} hint={`Duração média ${d.avgHandleMin} min`} />
        <Stat label="Satisfação" value={d.rating.avg ? d.rating.avg.toFixed(1).replace('.', ',') : '—'} hint={d.rating.count ? `${d.rating.count} nota(s) em 30 dias` : 'Ative em Configurações'} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Fila por setor</h3>
          {!d.byQueue.length && <p className="text-sm text-slate-400">Nenhum atendimento ativo.</p>}
          <div className="space-y-3">
            {d.byQueue.map((q) => (
              <div key={q.name}>
                <div className="mb-1 flex justify-between text-sm"><span>{q.name}</span><b>{q.count}</b></div>
                <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${(q.count / maxQ) * 100}%`, background: q.color }} /></div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Atendentes</h3>
          <div className="divide-y">
            {d.agents.map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2 text-sm">
                <span><span className={`mr-2 inline-block h-2 w-2 rounded-full ${a.online ? 'bg-emerald-500' : 'bg-slate-300'}`} />{a.name}</span>
                <span className="flex items-center gap-3 text-slate-500">
                  {a.rating !== null && <span className="text-amber-500" title={`${a.rating.toFixed(1)} em ${a.ratings} avaliação(ões)`}>{stars(a.rating)}</span>}
                  {a.open} em atendimento
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </PageShell>
  );
}

/** Baixa os atendimentos do período em CSV (abre no Excel). */
function ExportButton() {
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10));
  const [to, setTo] = useState(today);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}><Download size={16} /> Exportar</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Exportar atendimentos (Excel/CSV)">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="De"><Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field>
            <Field label="Até"><Input type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} /></Field>
          </div>
          <a href={`/api/reports/tickets?from=${from}&to=${to}`} onClick={() => setOpen(false)} className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
            <Download size={16} /> Baixar planilha
          </a>
        </div>
      </Modal>
    </>
  );
}
