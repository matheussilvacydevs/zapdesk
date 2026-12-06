import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ADMINS, HttpError, route } from '@/lib/api';
import { userSelect } from '@/server/schemas';

export const GET = route(async (_req, s) =>
  prisma.user.findMany({ where: { companyId: s.companyId }, select: userSelect, orderBy: { name: 'asc' } }),
);

export const POST = route(async (req, s) => {
  const b = z.object({
    name: z.string().min(1),
    email: z.string().email(),
    password: z.string().min(6),
    role: z.enum(['ADMIN', 'SUPERVISOR', 'AGENT']),
    queueIds: z.array(z.string()).default([]),
  }).parse(await req.json());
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
