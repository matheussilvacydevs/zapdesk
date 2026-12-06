'use client';
import { useEffect, useState } from 'react';
import { api, getSocket } from '@/lib/client';
import { PageShell } from '@/components/page';
import { Card, PageHeader } from '@/components/ui';

type Data = {
  counts: Partial<Record<'BOT' | 'PENDING' | 'OPEN', number>>;
  closedToday: number; newToday: number; avgWaitMin: number; avgHandleMin: number;
  byQueue: { name: string; color: string; count: number }[];
  agents: { id: string; name: string; online: boolean; open: number }[];
};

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
      <PageHeader title="Painel" subtitle="Visão em tempo real do atendimento de hoje" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <Stat label="Aguardando" value={d.counts.PENDING ?? 0} />
        <Stat label="Em atendimento" value={d.counts.OPEN ?? 0} />
        <Stat label="No chatbot" value={d.counts.BOT ?? 0} />
        <Stat label="Novos hoje" value={d.newToday} />
        <Stat label="Encerrados hoje" value={d.closedToday} />
        <Stat label="Espera média" value={`${d.avgWaitMin} min`} hint={`Duração média ${d.avgHandleMin} min`} />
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
                <span className="text-slate-500">{a.open} em atendimento</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </PageShell>
  );
}
