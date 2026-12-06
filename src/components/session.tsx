'use client';
import { createContext, useContext } from 'react';

export type Me = {
  id: string;
  name: string;
  email: string;
  role: 'SUPERADMIN' | 'ADMIN' | 'SUPERVISOR' | 'AGENT';
  companyId: string;
  company: { id?: string; name: string } | null;
  queueIds: string[];
  /** só para administradores globais */
  companies?: { id: string; name: string; active: boolean }[];
  /** dono da plataforma (vê pagamentos) */
  owner?: boolean;
  /** situação da assinatura da empresa */
  billing?: { status: string; blocked: boolean; warning: string | null; daysLeft: number | null };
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
export const isGlobalRole = (r: Me['role']) => r === 'SUPERADMIN';

export const ROLE_LABEL: Record<Me['role'], string> = { SUPERADMIN: 'Administrador global', ADMIN: 'Administrador', SUPERVISOR: 'Supervisor', AGENT: 'Atendente' };
