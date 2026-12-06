'use client';
import { Building2, Check, KeyRound, Settings2, LogIn, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { ALL_PLANS, planById } from '@/lib/plans';
import { PageShell } from '@/components/page';
import { useMe } from '@/components/session';
import { Button, Card, ErrorText, Field, Input, Modal, PageHeader, Select, Textarea, Toggle, cx } from '@/components/ui';
import { PlatformSettingsTab } from './settings';

type Company = {
  id: string; name: string; document: string | null; active: boolean; createdAt: string;
  maxUsers: number | null; maxConnections: number | null; notes: string;
  pending: boolean; plan: string | null; phone: string | null;
  billingStatus: string; trialEndsAt: string | null; paidUntil: string | null;
  _count: { users: number; connections: number; tickets: number };
};
type Admin = { id: string; name: string; email: string; active: boolean; lastLoginAt: string | null; createdAt: string };

const when = (d: string | null) => (d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca');
const ymd = (d: string | null) => (d ? new Date(d).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }) : '');
const BILL: Record<string, [string, string]> = { EXEMPT: ['Isenta', 'bg-slate-100 text-slate-600'], TRIAL: ['Teste', 'bg-sky-100 text-sky-700'], ACTIVE: ['Pagando', 'bg-emerald-100 text-emerald-700'], OVERDUE: ['Atrasada', 'bg-red-50 text-red-700'], CANCELED: ['Cancelada', 'bg-slate-200 text-slate-600'] };
const num = (v: string) => (v.trim() ? Math.max(1, Number(v) || 1) : null);

export default function PlataformaPage() {
  const me = useMe();
  const [tab, setTab] = useState<'companies' | 'admins' | 'settings'>('companies');
  return (
    <PageShell>
      <PageHeader title="Plataforma" subtitle="Empresas clientes e administradores globais do ZapDesk" />
      <div className="mb-5 inline-flex max-w-full gap-1 overflow-x-auto rounded-lg bg-slate-200/60 p-1">
        {(([['companies', 'Empresas', Building2], ['admins', 'Administradores', ShieldCheck], ['settings', 'Pagamentos e site', Settings2]] as const).filter(([k]) => k !== 'settings' || me.owner)).map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={cx('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium', tab === k ? 'bg-surface text-emerald-700 shadow' : 'text-slate-600')}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>
      {tab === 'companies' ? <Companies /> : tab === 'admins' ? <Admins /> : <PlatformSettingsTab />}
    </PageShell>
  );
}

/* ---------------- Empresas ---------------- */

function Companies() {
  const me = useMe();
  const [list, setList] = useState<Company[]>([]);
  const [create, setCreate] = useState<Record<string, string> | null>(null);
  const [edit, setEdit] = useState<(Omit<Company, 'maxUsers' | 'maxConnections' | 'trialEndsAt' | 'paidUntil'> & { maxUsers: string; maxConnections: string; trialEndsAt: string; paidUntil: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => api<Company[]>('/api/companies').then(setList);
  useEffect(() => { load(); }, []);

  async function submitCreate() {
    if (!create) return;
    setError(null);
    try {
      await api('/api/companies', { body: { ...create, maxUsers: num(create.maxUsers), maxConnections: num(create.maxConnections) } });
      setCreate(null);
      load();
    } catch (e) { setError((e as Error).message); }
  }
  async function submitEdit() {
    if (!edit) return;
    setError(null);
    try {
      await api(`/api/companies/${edit.id}`, { method: 'PATCH', body: { name: edit.name, document: edit.document ?? '', active: edit.active, notes: edit.notes, maxUsers: num(edit.maxUsers), maxConnections: num(edit.maxConnections), plan: edit.plan || null, billingStatus: edit.billingStatus, trialEndsAt: edit.trialEndsAt || null, paidUntil: edit.paidUntil || null } });
      setEdit(null);
      load();
    } catch (e) { setError((e as Error).message); }
  }
  async function enter(c: Company) {
    try {
      await api(`/api/companies/${c.id}/enter`, { method: 'POST' });
      window.location.href = '/atendimentos';
    } catch (e) { alert((e as Error).message); }
  }
  async function approve(c: Company) {
    if (!confirm(`Liberar o acesso de "${c.name}"?`)) return;
    try {
      await api(`/api/companies/${c.id}`, { method: 'PATCH', body: { active: true } });
      load();
    } catch (e) { alert((e as Error).message); }
  }
  async function remove(c: Company) {
    const typed = prompt(`Isso apaga a empresa e TODOS os dados dela (atendimentos, contatos, usuários).\n\nDigite o nome exato para confirmar:\n${c.name}`);
    if (typed === null) return;
    try {
      await api(`/api/companies/${c.id}`, { method: 'DELETE', body: { confirm: typed } });
      load();
    } catch (e) { alert((e as Error).message); }
  }

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => { setError(null); setCreate({ name: '', document: '', adminName: '', adminEmail: '', adminPassword: '', maxUsers: '', maxConnections: '' }); }}><Plus size={16} /> Nova empresa</Button>
      </div>
      {list.some((c) => c.pending) && (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <b>{list.filter((c) => c.pending).length}</b> cadastro(s) feito(s) pelo site aguardando aprovação. Confira os dados, fale com o cliente pelo WhatsApp e clique em <b>Aprovar</b>.
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[...list].sort((a, b) => Number(b.pending) - Number(a.pending)).map((c) => (
          <Card key={c.id} className={cx('p-4', !c.active && !c.pending && 'opacity-70', c.pending && 'ring-2 ring-amber-400')}>
            <div className="mb-3 flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 font-bold text-emerald-700">{c.name.slice(0, 1).toUpperCase()}</div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{c.name}</div>
                <div className="text-xs text-slate-500">{c.document || 'sem CNPJ'} · desde {new Date(c.createdAt).toLocaleDateString('pt-BR')}</div>
              </div>
              <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium', c.pending ? 'bg-amber-100 text-amber-800' : c.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-50 text-red-700')}>{c.pending ? 'Aguardando' : c.active ? 'Ativa' : 'Suspensa'}</span>
            </div>
            {(c.plan || c.phone || c.billingStatus !== 'EXEMPT') && (
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                {c.plan && <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium">Plano {planById(c.plan)?.name ?? c.plan}</span>}
                <span className={cx('rounded px-1.5 py-0.5 font-medium', BILL[c.billingStatus]?.[1])}>{BILL[c.billingStatus]?.[0]}{c.billingStatus === 'TRIAL' && c.trialEndsAt ? ` até ${new Date(c.trialEndsAt).toLocaleDateString('pt-BR')}` : ''}{c.billingStatus === 'ACTIVE' && c.paidUntil ? ` até ${new Date(c.paidUntil).toLocaleDateString('pt-BR')}` : ''}</span>
                {c.phone && <a href={`https://wa.me/${c.phone.length <= 11 ? '55' + c.phone : c.phone}`} target="_blank" rel="noreferrer" className="text-emerald-700 hover:underline">WhatsApp {c.phone}</a>}
              </div>
            )}
            <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs">
              <Stat label="Usuários" value={c._count.users} max={c.maxUsers} />
              <Stat label="Conexões" value={c._count.connections} max={c.maxConnections} />
              <Stat label="Atendimentos" value={c._count.tickets} />
            </div>
            {c.notes && <p className="mb-3 line-clamp-2 rounded bg-slate-50 p-2 text-xs text-slate-600">{c.notes}</p>}
            <div className="flex flex-wrap gap-2">
              {c.pending && <Button size="sm" onClick={() => approve(c)} ><Check size={14} /> Aprovar</Button>}
              <Button size="sm" variant={c.pending ? 'secondary' : 'primary'} onClick={() => enter(c)} disabled={c.id === me.companyId}><LogIn size={14} /> {c.id === me.companyId ? 'Você está aqui' : 'Acessar'}</Button>
              <Button size="sm" variant="secondary" onClick={() => { setError(null); setEdit({ ...c, maxUsers: c.maxUsers ? String(c.maxUsers) : '', maxConnections: c.maxConnections ? String(c.maxConnections) : '', trialEndsAt: ymd(c.trialEndsAt), paidUntil: ymd(c.paidUntil) }); }}><Pencil size={14} /> Editar</Button>
              <Button size="sm" variant="ghost" className="ml-auto text-red-600" onClick={() => remove(c)} title="Excluir"><Trash2 size={14} /></Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={!!create} onClose={() => setCreate(null)} title="Nova empresa">
        {create && (
          <div className="space-y-3">
            <Field label="Nome da empresa / provedor"><Input value={create.name} onChange={(e) => setCreate({ ...create, name: e.target.value })} /></Field>
            <Field label="CNPJ (opcional)"><Input value={create.document} onChange={(e) => setCreate({ ...create, document: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Máx. usuários" hint="vazio = ilimitado"><Input type="number" min={1} value={create.maxUsers} onChange={(e) => setCreate({ ...create, maxUsers: e.target.value })} /></Field>
              <Field label="Máx. conexões" hint="vazio = ilimitado"><Input type="number" min={1} value={create.maxConnections} onChange={(e) => setCreate({ ...create, maxConnections: e.target.value })} /></Field>
            </div>
            <p className="pt-2 text-xs font-semibold uppercase text-slate-500">Primeiro administrador da empresa</p>
            <Field label="Nome"><Input value={create.adminName} onChange={(e) => setCreate({ ...create, adminName: e.target.value })} /></Field>
            <Field label="E-mail"><Input type="email" value={create.adminEmail} onChange={(e) => setCreate({ ...create, adminEmail: e.target.value })} /></Field>
            <Field label="Senha" hint="mínimo 8 caracteres"><Input type="password" value={create.adminPassword} onChange={(e) => setCreate({ ...create, adminPassword: e.target.value })} autoComplete="new-password" /></Field>
            <ErrorText error={error} />
            <Button className="w-full" onClick={submitCreate}>Criar empresa</Button>
          </div>
        )}
      </Modal>

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Editar empresa">
        {edit && (
          <div className="space-y-3">
            <Field label="Nome"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="CNPJ"><Input value={edit.document ?? ''} onChange={(e) => setEdit({ ...edit, document: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Máx. usuários" hint="vazio = ilimitado"><Input type="number" min={1} value={edit.maxUsers} onChange={(e) => setEdit({ ...edit, maxUsers: e.target.value })} /></Field>
              <Field label="Máx. conexões" hint="vazio = ilimitado"><Input type="number" min={1} value={edit.maxConnections} onChange={(e) => setEdit({ ...edit, maxConnections: e.target.value })} /></Field>
            </div>
            <Field label="Anotações internas" hint="Só os administradores globais veem (plano, contato, cobrança...)"><Textarea rows={3} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
            <Field label="Plano" hint="“Teste de pagamento” cobra R$ 5 — use para testar o Asaas">
              <Select value={edit.plan ?? ''} onChange={(e) => setEdit({ ...edit, plan: e.target.value || null })}>
                <option value="">Nenhum</option>
                {ALL_PLANS.map((p) => <option key={p.id} value={p.id}>{p.name} — R$ {p.price}/mês</option>)}
              </Select>
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Cobrança">
                <Select value={edit.billingStatus} onChange={(e) => setEdit({ ...edit, billingStatus: e.target.value })}>
                  {Object.entries(BILL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
                </Select>
              </Field>
              <Field label="Teste até"><Input type="date" value={edit.trialEndsAt} onChange={(e) => setEdit({ ...edit, trialEndsAt: e.target.value })} /></Field>
              <Field label="Pago até"><Input type="date" value={edit.paidUntil} onChange={(e) => setEdit({ ...edit, paidUntil: e.target.value })} /></Field>
            </div>
            <p className="-mt-1 text-xs text-slate-500">"Isenta" nunca é cobrada nem bloqueada (clientes antigos, parceiros). As demais seguem o Asaas automaticamente.</p>
            <Toggle checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label={edit.active ? 'Empresa ativa' : 'Empresa suspensa (ninguém dela consegue entrar)'} />
            <ErrorText error={error} />
            <Button className="w-full" onClick={submitEdit}>Salvar</Button>
          </div>
        )}
      </Modal>
    </>
  );
}

function Stat({ label, value, max }: { label: string; value: number; max?: number | null }) {
  const full = !!max && value >= max;
  return (
    <div className="rounded-lg bg-slate-50 py-2">
      <div className={cx('text-base font-bold', full ? 'text-red-600' : 'text-slate-800')}>{value}{max ? <span className="text-xs font-normal text-slate-400">/{max}</span> : null}</div>
      <div className="text-[11px] text-slate-500">{label}</div>
    </div>
  );
}

/* ---------------- Administradores globais ---------------- */

function Admins() {
  const me = useMe();
  const [list, setList] = useState<Admin[]>([]);
  const [form, setForm] = useState<{ name: string; email: string; password: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => api<Admin[]>('/api/admins').then(setList);
  useEffect(() => { load(); }, []);

  async function create() {
    if (!form) return;
    setError(null);
    try {
      await api('/api/admins', { body: form });
      setForm(null);
      load();
    } catch (e) { setError((e as Error).message); }
  }
  async function patch(a: Admin, body: Record<string, unknown>) {
    try {
      await api(`/api/admins/${a.id}`, { method: 'PATCH', body });
      if (a.id === me.id && body.password) return (window.location.href = '/login');
      load();
    } catch (e) { alert((e as Error).message); }
  }

  return (
    <>
      <Card className="mb-4 p-4 text-sm text-slate-600">
        Administradores globais são os donos da plataforma: veem todas as empresas, criam e suspendem clientes e entram em qualquer empresa para dar suporte.
        Mantenha <b>poucos</b> (o recomendado é 2) e com senhas fortes.
      </Card>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => { setError(null); setForm({ name: '', email: '', password: '' }); }}><Plus size={16} /> Novo administrador global</Button>
      </div>
      <Card>
        <div className="divide-y">
          {list.map((a) => (
            <div key={a.id} className={cx('flex flex-wrap items-center gap-3 p-4', !a.active && 'opacity-60')}>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><ShieldCheck size={17} /></div>
              <div className="min-w-0 flex-1">
                <div className="font-medium">{a.name}{a.id === me.id && <span className="ml-2 rounded bg-slate-100 px-1.5 text-[11px] text-slate-500">você</span>}</div>
                <div className="truncate text-xs text-slate-500">{a.email} · último acesso: {when(a.lastLoginAt)}</div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => { const p = prompt('Nova senha (mínimo 10 caracteres):'); if (p) patch(a, { password: p }); }}><KeyRound size={14} /> Trocar senha</Button>
              {a.id !== me.id && <Toggle checked={a.active} onChange={(v) => patch(a, { active: v })} label={a.active ? 'Ativo' : 'Inativo'} />}
            </div>
          ))}
        </div>
      </Card>
      <Modal open={!!form} onClose={() => setForm(null)} title="Novo administrador global">
        {form && (
          <div className="space-y-3">
            <Field label="Nome"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="E-mail"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Senha" hint="mínimo 10 caracteres"><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" /></Field>
            <ErrorText error={error} />
            <Button className="w-full" onClick={create}>Criar administrador global</Button>
          </div>
        )}
      </Modal>
    </>
  );
}
