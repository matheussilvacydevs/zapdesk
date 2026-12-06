import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';
import { userSelect } from '@/server/schemas';

/** Usuários da empresa (os administradores globais não aparecem aqui). */
export const GET = route(async (_req, s) =>
  prisma.user.findMany({ where: { companyId: s.companyId, role: { not: 'SUPERADMIN' } }, select: userSelect, orderBy: [{ active: 'desc' }, { name: 'asc' }] }),
);

export const POST = route(async (req, s) => {
  const b = z.object({
    name: z.string().min(1),
    email: z.string().email(),
    password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres'),
    role: z.enum(['ADMIN', 'SUPERVISOR', 'AGENT']),
    queueIds: z.array(z.string()).default([]),
  }).parse(await req.json());
  const company = await prisma.company.findUniqueOrThrow({ where: { id: s.companyId } });
  if (company.maxUsers) {
    const count = await prisma.user.count({ where: { companyId: s.companyId, active: true, role: { not: 'SUPERADMIN' } } });
    if (count >= company.maxUsers) throw new HttpError(403, `Limite do plano atingido (${company.maxUsers} usuários ativos). Desative alguém ou fale com o suporte.`);
  }
  if (await prisma.user.findUnique({ where: { email: b.email.toLowerCase() } })) throw new HttpError(409, 'E-mail já cadastrado');
  const queues = await prisma.queue.findMany({ where: { id: { in: b.queueIds }, companyId: s.companyId } });
  return prisma.user.create({
    data: {
      companyId: s.companyId, name: b.name, email: b.email.toLowerCase(), role: b.role,
      passwordHash: await bcrypt.hash(b.password, 10),
      queues: { create: queues.map((q) => ({ queueId: q.id })) },
    },
    select: userSelect,
  });
}, { roles: ADMINS });
