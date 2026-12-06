import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { SessionProvider, type Me } from '@/components/session';
import { AppShell } from '@/components/sidebar';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect('/login');
  const user = await prisma.user.findUnique({
    where: { id: s.userId },
    select: { id: true, name: true, email: true, role: true, companyId: true, active: true, company: { select: { name: true } }, queues: { select: { queueId: true } } },
  });
  if (!user || !user.active) redirect('/login');
  const me: Me = { ...user, companyId: user.companyId!, queueIds: user.queues.map((q) => q.queueId) };
  return (
    <SessionProvider me={me}>
      <AppShell>{children}</AppShell>
    </SessionProvider>
  );
}
