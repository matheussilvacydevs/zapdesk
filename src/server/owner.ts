import { prisma } from '@/lib/prisma';
import { HttpError } from '@/lib/api';
import type { Session } from '@/lib/token';

/**
 * Dono da plataforma: único login que vê e altera chaves de pagamento e e-mail.
 * Padrão: super@zapdesk.local. Para trocar, defina PLATFORM_OWNERS (e-mails separados por vírgula).
 */
export const OWNER_EMAILS = (process.env.PLATFORM_OWNERS || process.env.SEED_SUPERADMIN_EMAIL || 'super@zapdesk.local')
  .split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);

export const isOwnerEmail = (email: string) => OWNER_EMAILS.includes(email.toLowerCase());

export async function isOwner(s: Pick<Session, 'userId' | 'role'>) {
  if (s.role !== 'SUPERADMIN') return false;
  const u = await prisma.user.findUnique({ where: { id: s.userId }, select: { email: true } });
  return !!u && isOwnerEmail(u.email);
}

export async function requireOwner(s: Session) {
  if (!(await isOwner(s))) throw new HttpError(403, 'Só o dono da plataforma pode ver as configurações de pagamento');
}
