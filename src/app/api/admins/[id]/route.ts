import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { HttpError, route } from '@/lib/api';

export const PATCH = route<{ id: string }>(async (req, s, { id }) => {
  const b = z.object({ name: z.string().min(1).optional(), active: z.boolean().optional(), password: z.string().min(10).optional() }).parse(await req.json());
  const u = await prisma.user.findFirst({ where: { id, role: 'SUPERADMIN' } });
  if (!u) throw new HttpError(404, 'Administrador não encontrado');
  if (b.active === false) {
    if (id === s.userId) throw new HttpError(400, 'Você não pode desativar a si mesmo');
    const others = await prisma.user.count({ where: { role: 'SUPERADMIN', active: true, id: { not: id } } });
    if (!others) throw new HttpError(400, 'Precisa existir pelo menos um administrador global ativo');
  }
  const bump = b.active === false || !!b.password;
  return prisma.user.update({
    where: { id },
    data: { name: b.name, active: b.active, ...(b.password ? { passwordHash: await bcrypt.hash(b.password, 10) } : {}), ...(bump ? { sessionVersion: { increment: 1 } } : {}) },
    select: { id: true, name: true, email: true, active: true, lastLoginAt: true, createdAt: true },
  });
}, { roles: ['SUPERADMIN'] });
