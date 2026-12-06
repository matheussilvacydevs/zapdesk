import { prisma } from './prisma';
import type { Session } from './token';

/**
 * Confere no banco se a sessão ainda vale: usuário ativo, senha não trocada (sessionVersion),
 * empresa ativa (exceto para o administrador global). O papel vem do banco, então
 * promoções/rebaixamentos valem na hora.
 */
export async function validateSession(s: Session | null, opts: { allowSocket?: boolean } = {}): Promise<Session | null> {
  if (!s || (!opts.allowSocket && (s as { typ?: string }).typ === 'socket')) return null;
  const u = await prisma.user.findUnique({ where: { id: s.userId }, select: { active: true, role: true, name: true, sessionVersion: true, companyId: true, company: { select: { active: true } } } });
  if (!u || !u.active || (s.sv ?? 0) !== u.sessionVersion) return null;
  if (u.role === 'SUPERADMIN') {
    const c = await prisma.company.findUnique({ where: { id: s.companyId }, select: { id: true } });
    if (!c) return null;
  } else {
    if (u.companyId !== s.companyId || !u.company?.active) return null;
  }
  return { ...s, role: u.role, name: u.name };
}

