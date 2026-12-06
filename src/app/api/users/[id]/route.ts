import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';
import { userSelect } from '@/server/schemas';

type P = { id: string };
const own = async (companyId: string, id: string) => {
  const u = await prisma.user.findFirst({ where: { id, companyId } });
  if (!u) throw new HttpError(404, 'Usuário não encontrado');
  return u;
};

export const PATCH = route<P>(async (req, s, { id }) => {
  const u = await own(s.companyId, id);
  const b = z.object({
    name: z.string().min(1).optional(),
    email: z.string().email().optional(),
    password: z.string().min(6).optional().or(z.literal('')),
    role: z.enum(['ADMIN', 'SUPERVISOR', 'AGENT']).optional(),
    active: z.boolean().optional(),
    queueIds: z.array(z.string()).optional(),
  }).parse(await req.json());
  if (u.role === 'SUPERADMIN' && b.role) delete b.role;
  if (b.queueIds) {
    const queues = await prisma.queue.findMany({ where: { id: { in: b.queueIds }, companyId: s.companyId } });
    await prisma.userQueue.deleteMany({ where: { userId: id } });
    await prisma.userQueue.createMany({ data: queues.map((q) => ({ userId: id, queueId: q.id })) });
  }
  return prisma.user.update({
    where: { id },
    data: {
      name: b.name, email: b.email?.toLowerCase(), role: b.role, active: b.active,
      ...(b.password ? { passwordHash: await bcrypt.hash(b.password, 10) } : {}),
    },
    select: userSelect,
  });
}, { roles: ADMINS });

export const DELETE = route<P>(async (_req, s, { id }) => {
  const u = await own(s.companyId, id);
  if (u.id === s.userId) throw new HttpError(400, 'Você não pode excluir a si mesmo');
  await prisma.user.delete({ where: { id } });
  return { ok: true };
}, { roles: ADMINS });
