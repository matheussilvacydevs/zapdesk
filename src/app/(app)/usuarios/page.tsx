'use client';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { PageShell } from '@/components/page';
import { useMe } from '@/components/session';
import { Button, Card, ErrorText, Field, Input, Modal, PageHeader, Select, Toggle } from '@/components/ui';

type Role = 'SUPERADMIN' | 'ADMIN' | 'SUPERVISOR' | 'AGENT';
type User = { id: string; name: string; email: string; role: Role; active: boolean; online: boolean; lastLoginAt: string | null; queues: { queueId: string }[] };
type Plan = { maxUsers: number | null; activeUsers: number };
type Queue = { id: string; name: string; color: string };
type Form = { id?: string; name: string; email: string; password: string; role: Role; active: boolean; queueIds: string[] };

const ROLE_LABEL: Record<Role, string> = { SUPERADMIN: 'Administrador global', ADMIN: 'Administrador', SUPERVISOR: 'Supervisor', AGENT: 'Atendente' };
const ROLE_COLOR: Record<Role, string> = { SUPERADMIN: 'bg-zinc-800 text-white', ADMIN: 'bg-emerald-100 text-emerald-700', SUPERVISOR: 'bg-sky-100 text-sky-700', AGENT: 'bg-slate-100 text-slate-600' };

const PERMS: { label: string; roles: Role[] }[] = [
  { label: 'Atender os setores em que está', roles: ['AGENT', 'SUPERVISOR', 'ADMIN'] },
  { label: 'Ver todos os atendimentos e o painel', roles: ['SUPERVISOR', 'ADMIN'] },
  { label: 'Transferir e encerrar atendimentos de outros', roles: ['SUPERVISOR', 'ADMIN'] },
  { label: 'Conexões, chatbot, IA e integrações', roles: ['ADMIN'] },
  { label: 'Criar e editar usuários e setores', roles: ['ADMIN'] },
];

export default function UsuariosPage() {
  const me = useMe();
  const [list, setList] = useState<User[]>([]);
  const [queues, setQueues] = useState<Queue[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const load = () => { api<User[]>('/api/users').then(setList); api<{ plan: Plan }>('/api/settings').then((r) => setPlan(r.plan)).catch(() => {}); };
  useEffect(() => { load(); api<Queue[]>('/api/queues').then(setQueues); }, []);

  async function save() {
    if (!form) return;
    setError(null);
    try {
      const self = form.id === me.id;
      const body = { name: form.name, email: form.email, role: form.role === 'SUPERADMIN' || self ? undefined : form.role, active: self ? undefined : form.active, queueIds: form.queueIds, password: form.password || undefined };
      if (form.id) await api(`/api/users/${form.id}`, { method: 'PATCH', body });
      else await api('/api/users', { body });
      setForm(null);
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function remove(u: User) {
    if (!confirm(`Excluir ${u.name}? Se já fez atendimentos, ele será apenas desativado para manter o histórico.`)) return;
    const r = await api<{ deactivated?: boolean }>(`/api/users/${u.id}`, { method: 'DELETE' }).catch((e) => { alert(e.message); return null; });
    if (r?.deactivated) alert(`${u.name} tem atendimentos no histórico, então foi desativado em vez de excluído.`);
    load();
  }

  return (
    <PageShell>
      <PageHeader title="Usuários" subtitle={plan?.maxUsers ? `${plan.activeUsers} de ${plan.maxUsers} usuários ativos no plano` : 'Atendentes, supervisores e administradores'} actions={<Button onClick={() => { setError(null); setForm({ name: '', email: '', password: '', role: 'AGENT', active: true, queueIds: [] }); }}><Plus size={16} /> Novo usuário</Button>} />
      <Card className="mb-4 overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="border-b bg-slate-50 text-xs text-slate-500">
            <tr><th className="px-4 py-2.5 text-left font-semibold uppercase">O que cada perfil pode fazer</th>{(['AGENT', 'SUPERVISOR', 'ADMIN'] as Role[]).map((r) => <th key={r} className="px-3 py-2.5 font-semibold">{ROLE_LABEL[r]}</th>)}</tr>
          </thead>
          <tbody>
            {PERMS.map((p) => (
              <tr key={p.label} className="border-b last:border-0">
                <td className="px-4 py-2 text-slate-600">{p.label}</td>
                {(['AGENT', 'SUPERVISOR', 'ADMIN'] as Role[]).map((r) => <td key={r} className="text-center">{p.roles.includes(r) ? <span className="text-emerald-600">✓</span> : <span className="text-slate-300">—</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card>
        <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
          <thead className="border-b bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="px-5 py-3">Nome</th><th>Perfil</th><th>Setores</th><th>Último acesso</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id} className="border-b last:border-0">
                <td className="px-5 py-3">
                  <div className="font-medium">{u.online && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" />}{u.name}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </td>
                <td><span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${ROLE_COLOR[u.role]}`}>{ROLE_LABEL[u.role]}</span></td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    {u.queues.map((q) => { const qq = queues.find((x) => x.id === q.queueId); return qq && <span key={qq.id} className="rounded px-1.5 text-[11px] text-white" style={{ background: qq.color }}>{qq.name}</span>; })}
                  </div>
                </td>
                <td className="text-xs text-slate-500">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca'}</td>
                <td>{u.active ? <span className="text-emerald-600">Ativo</span> : <span className="text-slate-400">Inativo</span>}</td>
                <td className="pr-3 text-right">
                  <Button variant="ghost" size="sm" onClick={() => { setError(null); setForm({ id: u.id, name: u.name, email: u.email, password: '', role: u.role, active: u.active, queueIds: u.queues.map((q) => q.queueId) }); }}><Pencil size={14} /></Button>
                  {u.id !== me.id && <Button variant="ghost" size="sm" onClick={() => remove(u)}><Trash2 size={14} /></Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Card>
      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Editar usuário' : 'Novo usuário'}>
        {form && (
          <div className="space-y-3">
            <Field label="Nome"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="E-mail"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label={form.id ? 'Nova senha (deixe vazio para manter)' : 'Senha'} hint="mínimo 8 caracteres · trocar a senha desconecta a pessoa"><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
            {form.role !== 'SUPERADMIN' && (
              <Field label="Perfil" hint={form.id === me.id ? 'Você não pode mudar o seu próprio perfil' : undefined}>
                <Select disabled={form.id === me.id} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                  <option value="AGENT">Atendente — vê só os setores dele</option>
                  <option value="SUPERVISOR">Supervisor — vê todos os atendimentos</option>
                  <option value="ADMIN">Administrador — acesso total</option>
                </Select>
              </Field>
            )}
            <Field label="Setores">
              <div className="flex flex-wrap gap-2">
                {queues.map((q) => (
                  <label key={q.id} className="flex items-center gap-1.5 text-sm">
                    <input type="checkbox" checked={form.queueIds.includes(q.id)} onChange={(e) => setForm({ ...form, queueIds: e.target.checked ? [...form.queueIds, q.id] : form.queueIds.filter((x) => x !== q.id) })} />
                    {q.name}
                  </label>
                ))}
              </div>
            </Field>
            {form.id !== me.id && <Toggle checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label={form.active ? 'Ativo' : 'Inativo (não consegue entrar)'} />}
            <ErrorText error={error} />
            <Button className="w-full" onClick={save}>Salvar</Button>
          </div>
        )}
      </Modal>
    </PageShell>
  );
}
