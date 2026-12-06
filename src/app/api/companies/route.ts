import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { HttpError, route } from '@/lib/api';

export const GET = route(async () =>
  prisma.company.findMany({
    orderBy: { createdAt: 'asc' },
    include: { _count: { select: { users: true, connections: true, tickets: true } } },
  }), { roles: ['SUPERADMIN'] });

// Cria empresa (provedor) + usuário administrador
export const POST = route(async (req) => {
  const b = z.object({
    name: z.string().min(1),
    document: z.string().optional(),
    adminName: z.string().min(1),
    adminEmail: z.string().email(),
    adminPassword: z.string().min(6),
  }).parse(await req.json());
  if (await prisma.user.findUnique({ where: { email: b.adminEmail.toLowerCase() } })) throw new HttpError(409, 'E-mail do admin já cadastrado');
  return prisma.company.create({
    data: {
      name: b.name,
      document: b.document,
      users: { create: { name: b.adminName, email: b.adminEmail.toLowerCase(), role: 'ADMIN', passwordHash: await bcrypt.hash(b.adminPassword, 10) } },
      queues: { create: [{ name: 'Financeiro', color: '#16a34a' }, { name: 'Suporte Técnico', color: '#2563eb' }, { name: 'Comercial', color: '#f59e0b' }] },
    },
  });
}, { roles: ['SUPERADMIN'] });
