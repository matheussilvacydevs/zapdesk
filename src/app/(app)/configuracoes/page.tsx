'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { PageShell } from '@/components/page';
import { Button, Card, Field, Input, PageHeader, Textarea, Toggle } from '@/components/ui';

type Day = { active: boolean; open: string; close: string };
type Settings = { businessHours: { enabled: boolean; days: Record<string, Day> }; outOfHoursMessage: string; signMessages: boolean; timezone: string; ratingEnabled: boolean; ratingMessage: string; ratingThanks: string; autoAssign: boolean };
const DAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export default function ConfiguracoesPage() {
  const [name, setName] = useState('');
  const [s, setS] = useState<Settings | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => { api<{ name: string; settings: Settings }>('/api/settings').then((r) => { setName(r.name); setS(r.settings); }); }, []);
  if (!s) return null;
  const setDay = (d: string, patch: Partial<Day>) => setS({ ...s, businessHours: { ...s.businessHours, days: { ...s.businessHours.days, [d]: { ...s.businessHours.days[d], ...patch } } } });

  async function save() {
    await api('/api/settings', { method: 'PUT', body: { name, settings: s } });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <PageShell>
      <PageHeader title="Configurações" actions={<Button onClick={save}>{saved ? 'Salvo ✓' : 'Salvar'}</Button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <h3 className="font-semibold">Empresa</h3>
          <Field label="Nome exibido aos clientes"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Toggle checked={s.signMessages} onChange={(v) => setS({ ...s, signMessages: v })} label="Assinar mensagens com o nome do atendente" />
          <Field label="Fuso horário"><Input value={s.timezone} onChange={(e) => setS({ ...s, timezone: e.target.value })} /></Field>
        </Card>
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold">Distribuição automática</h3>
              <p className="text-xs text-slate-500">Novas conversas da fila vão direto para o atendente online do setor com menos atendimentos abertos. Se ninguém estiver online, ficam aguardando.</p>
            </div>
            <Toggle checked={s.autoAssign} onChange={(v) => setS({ ...s, autoAssign: v })} />
          </div>
        </Card>
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold">Pesquisa de satisfação</h3>
              <p className="text-xs text-slate-500">Ao encerrar um atendimento humano, o cliente recebe um pedido de nota de 1 a 5. As notas aparecem no Painel.</p>
            </div>
            <Toggle checked={s.ratingEnabled} onChange={(v) => setS({ ...s, ratingEnabled: v })} />
          </div>
          {s.ratingEnabled && (
            <>
              <Field label="Pergunta"><Textarea rows={2} value={s.ratingMessage} onChange={(e) => setS({ ...s, ratingMessage: e.target.value })} /></Field>
              <Field label="Agradecimento"><Input value={s.ratingThanks} onChange={(e) => setS({ ...s, ratingThanks: e.target.value })} /></Field>
            </>
          )}
        </Card>
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Horário de atendimento humano</h3>
            <Toggle checked={s.businessHours.enabled} onChange={(v) => setS({ ...s, businessHours: { ...s.businessHours, enabled: v } })} />
          </div>
          <div className="space-y-2">
            {DAYS.map((label, i) => {
              const d = s.businessHours.days[String(i)];
              return (
                <div key={i} className="flex items-center gap-3 text-sm">
                  <label className="flex w-28 items-center gap-2"><input type="checkbox" checked={d.active} onChange={(e) => setDay(String(i), { active: e.target.checked })} /> {label}</label>
                  <Input type="time" className="w-28" value={d.open} disabled={!d.active} onChange={(e) => setDay(String(i), { open: e.target.value })} />
                  <span>às</span>
                  <Input type="time" className="w-28" value={d.close} disabled={!d.active} onChange={(e) => setDay(String(i), { close: e.target.value })} />
                </div>
              );
            })}
          </div>
          <Field label="Mensagem fora do horário" hint="Enviada quando o chatbot transfere para um humano fora do expediente. O autoatendimento (2ª via etc.) funciona 24h.">
            <Textarea rows={3} value={s.outOfHoursMessage} onChange={(e) => setS({ ...s, outOfHoursMessage: e.target.value })} />
          </Field>
        </Card>
      </div>
    </PageShell>
  );
}
