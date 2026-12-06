'use client';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { PageShell } from '@/components/page';
import { useMe } from '@/components/session';
import { Button, Card, ErrorText, Field, Input, Modal, PageHeader, Select, Toggle } from '@/components/ui';

type Role = 'SUPERADMIN' | 'ADMIN' | 'SUPERVISOR' | 'AGENT';
type User = { id: string; name: string; email: string; role: Role; active: boolean; online: boolean; queues: { queueId: string }[] };
type Queue = { id: string; name: string; color: string };
type Form = { id?: string; name: string; email: string; password: string; role: Role; active: boolean; queueIds: string[] };

const ROLE_LABEL: Record<Role, string> = { SUPERADMIN: 'Super admin', ADMIN: 'Administrador', SUPERVISOR: 'Supervisor', AGENT: 'Atendente' };

export default function UsuariosPage() {
  const me = useMe();
  const [list, setList] = useState<User[]>([]);
  const [queues, setQueues] = useState<Queue[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => api<User[]>('/api/users').then(setList);
  useEffect(() => { load(); api<Queue[]>('/api/queues').then(setQueues); }, []);

  async function save() {
    if (!form) return;
    setError(null);
    try {
      const body = { name: form.name, email: form.email, role: form.role === 'SUPERADMIN' ? undefined : form.role, active: form.active, queueIds: form.queueIds, password: form.password || undefined };
      if (form.id) await api(`/api/users/${form.id}`, { method: 'PATCH', body });
      else await api('/api/users', { body });
      setForm(null);
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function remove(u: User) {
    if (!confirm(`Excluir ${u.name}?`)) return;
    await api(`/api/users/${u.id}`, { method: 'DELETE' }).catch((e) => alert(e.message));
    load();
  }

  return (
    <PageShell>
      <PageHeader title="Usuários" subtitle="Atendentes, supervisores e administradores" actions={<Button onClick={() => { setError(null); setForm({ name: '', email: '', password: '', role: 'AGENT', active: true, queueIds: [] }); }}><Plus size={16} /> Novo usuário</Button>} />
      <Card>
        <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
          <thead className="border-b bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="px-5 py-3">Nome</th><th>Perfil</th><th>Setores</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id} className="border-b last:border-0">
                <td className="px-5 py-3">
                  <div className="font-medium">{u.online && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" />}{u.name}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </td>
                <td>{ROLE_LABEL[u.role]}</td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    {u.queues.map((q) => { const qq = queues.find((x) => x.id === q.queueId); return qq && <span key={qq.id} className="rounded px-1.5 text-[11px] text-white" style={{ background: qq.color }}>{qq.name}</span>; })}
                  </div>
                </td>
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
            <Field label={form.id ? 'Nova senha (deixe vazio para manter)' : 'Senha'}><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
            {form.role !== 'SUPERADMIN' && (
              <Field label="Perfil">
                <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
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
            <Toggle checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Ativo" />
            <ErrorText error={error} />
            <Button className="w-full" onClick={save}>Salvar</Button>
          </div>
        )}
      </Modal>
    </PageShell>
  );
}
