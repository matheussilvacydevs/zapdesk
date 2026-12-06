import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { HttpError, route } from '@/lib/api';

const select = { id: true, name: true, email: true, active: true, lastLoginAt: true, createdAt: true } as const;

/** Administradores globais (donos/equipe da plataforma). */
export const GET = route(async () => prisma.user.findMany({ where: { role: 'SUPERADMIN' }, select, orderBy: { createdAt: 'asc' } }), { roles: ['SUPERADMIN'] });

export const POST = route(async (req) => {
  const b = z.object({ name: z.string().min(1), email: z.string().email(), password: z.string().min(10, 'Senha do administrador global: mínimo 10 caracteres') }).parse(await req.json());
  if (await prisma.user.findUnique({ where: { email: b.email.toLowerCase() } })) throw new HttpError(409, 'E-mail já cadastrado');
  return prisma.user.create({
    data: { name: b.name, email: b.email.toLowerCase(), role: 'SUPERADMIN', companyId: null, passwordHash: await bcrypt.hash(b.password, 10) },
    select,
  });
}, { roles: ['SUPERADMIN'] });
