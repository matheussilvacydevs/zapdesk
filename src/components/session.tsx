'use client';
import { createContext, useContext } from 'react';

export type Me = {
  id: string;
  name: string;
  email: string;
  role: 'SUPERADMIN' | 'ADMIN' | 'SUPERVISOR' | 'AGENT';
  companyId: string;
  company: { name: string } | null;
  queueIds: string[];
};

const Ctx = createContext<Me | null>(null);
export const SessionProvider = ({ me, children }: { me: Me; children: React.ReactNode }) => <Ctx.Provider value={me}>{children}</Ctx.Provider>;
export function useMe() {
  const me = useContext(Ctx);
  if (!me) throw new Error('useMe fora do SessionProvider');
  return me;
}
export const isManagerRole = (r: Me['role']) => r !== 'AGENT';
export const isAdminRole = (r: Me['role']) => r === 'ADMIN' || r === 'SUPERADMIN';
