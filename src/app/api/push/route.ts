import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { route } from '@/lib/api';
import { getVapid } from '@/server/push';

export const GET = route(async () => ({ publicKey: (await getVapid()).publicKey }));

export const POST = route(async (req, s) => {
  const b = z.object({ endpoint: z.string().url().max(1000), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) }).parse(await req.json());
  await prisma.pushSubscription.upsert({
    where: { endpoint: b.endpoint },
    create: { userId: s.userId, endpoint: b.endpoint, p256dh: b.keys.p256dh, auth: b.keys.auth },
    update: { userId: s.userId, p256dh: b.keys.p256dh, auth: b.keys.auth },
  });
  return { ok: true };
});

export const DELETE = route(async (req, s) => {
  const b = z.object({ endpoint: z.string() }).parse(await req.json());
  await prisma.pushSubscription.deleteMany({ where: { endpoint: b.endpoint, userId: s.userId } });
  return { ok: true };
});
