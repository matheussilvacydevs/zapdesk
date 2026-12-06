import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';
import { userSelect } from '@/server/schemas';

type P = { id: string };

/** Usuário da empresa atual. Administradores globais não são editáveis por aqui. */
const own = async (companyId: string, id: string) => {
  const u = await prisma.user.findFirst({ where: { id, companyId, role: { not: 'SUPERADMIN' } } });
  if (!u) throw new HttpError(404, 'Usuário não encontrado');
  return u;
};

/** Impede a empresa de ficar sem nenhum administrador ativo. */
async function assertKeepsAnAdmin(companyId: string, userId: string) {
  const others = await prisma.user.count({ where: { companyId, role: 'ADMIN', active: true, id: { not: userId } } });
  if (!others) throw new HttpError(400, 'A empresa precisa ter pelo menos um administrador ativo');
}

export const PATCH = route<P>(async (req, s, { id }) => {
  const u = await own(s.companyId, id);
  const b = z.object({
    name: z.string().min(1).optional(),
    email: z.string().email().optional(),
    password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres').optional().or(z.literal('')),
    role: z.enum(['ADMIN', 'SUPERVISOR', 'AGENT']).optional(),
    active: z.boolean().optional(),
    queueIds: z.array(z.string()).optional(),
  }).parse(await req.json());

  if (id === s.userId && (b.active === false || (b.role && b.role !== u.role))) throw new HttpError(400, 'Você não pode desativar nem mudar o seu próprio papel');
  if (u.role === 'ADMIN' && u.active && (b.active === false || (b.role && b.role !== 'ADMIN'))) await assertKeepsAnAdmin(s.companyId, id);
  if (b.active === true && !u.active) {
    const company = await prisma.company.findUniqueOrThrow({ where: { id: s.companyId } });
    const count = await prisma.user.count({ where: { companyId: s.companyId, active: true, role: { not: 'SUPERADMIN' } } });
    if (company.maxUsers && count >= company.maxUsers) throw new HttpError(403, `Limite do plano atingido (${company.maxUsers} usuários ativos)`);
  }
  if (b.email && b.email.toLowerCase() !== u.email && (await prisma.user.findUnique({ where: { email: b.email.toLowerCase() } }))) throw new HttpError(409, 'E-mail já cadastrado');

  if (b.queueIds) {
    const queues = await prisma.queue.findMany({ where: { id: { in: b.queueIds }, companyId: s.companyId } });
    await prisma.userQueue.deleteMany({ where: { userId: id } });
    await prisma.userQueue.createMany({ data: queues.map((q) => ({ userId: id, queueId: q.id })) });
  }
  // senha nova ou desativação derrubam as sessões abertas dessa pessoa
  const bump = !!b.password || b.active === false;
  return prisma.user.update({
    where: { id },
    data: {
      name: b.name, email: b.email?.toLowerCase(), role: b.role, active: b.active,
      ...(b.password ? { passwordHash: await bcrypt.hash(b.password, 10) } : {}),
      ...(bump ? { sessionVersion: { increment: 1 } } : {}),
    },
    select: userSelect,
  });
}, { roles: ADMINS });

export const DELETE = route<P>(async (_req, s, { id }) => {
  const u = await own(s.companyId, id);
  if (u.id === s.userId) throw new HttpError(400, 'Você não pode excluir a si mesmo');
  if (u.role === 'ADMIN' && u.active) await assertKeepsAnAdmin(s.companyId, id);
  // quem já atendeu fica no histórico: desativa em vez de apagar
  const history = await prisma.ticket.count({ where: { userId: id } });
  if (history) {
    await prisma.user.update({ where: { id }, data: { active: false, sessionVersion: { increment: 1 } } });
    return { ok: true, deactivated: true };
  }
  await prisma.user.delete({ where: { id } });
  return { ok: true };
}, { roles: ADMINS });
