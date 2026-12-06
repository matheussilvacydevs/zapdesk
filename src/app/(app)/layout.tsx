import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { SessionProvider, type Me } from '@/components/session';
import { AppShell } from '@/components/sidebar';
import { billingState } from '@/server/billing/state';
import { getPlatform } from '@/server/platform';
import { isOwnerEmail } from '@/server/owner';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect('/login');
  const user = await prisma.user.findUnique({
    where: { id: s.userId },
    select: { id: true, name: true, email: true, role: true, queues: { select: { queueId: true } } },
  });
  if (!user) redirect('/login');
  const full = await prisma.company.findUnique({ where: { id: s.companyId }, select: { id: true, name: true, billingStatus: true, trialEndsAt: true, paidUntil: true, overdueSince: true } });
  const company = full && { id: full.id, name: full.name };
  const global = user.role === 'SUPERADMIN';
  const me: Me = {
    ...user,
    companyId: s.companyId,
    owner: global && isOwnerEmail(user.email),
    company,
    queueIds: user.queues.map((q) => q.queueId),
    // administrador global troca de empresa pelo menu
    billing: full ? await getPlatform().then((p) => billingState(full, p.billing.graceDays, !!p.asaas.apiKey)) : undefined,
    companies: global ? await prisma.company.findMany({ select: { id: true, name: true, active: true }, orderBy: { name: 'asc' } }) : undefined,
  };
  return (
    <SessionProvider me={me}>
      <AppShell>{children}</AppShell>
    </SessionProvider>
  );
}
