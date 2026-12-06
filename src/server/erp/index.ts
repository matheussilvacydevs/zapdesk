import { prisma } from '@/lib/prisma';
import { DemoProvider } from './demo';
import { IxcProvider } from './ixc';
import { SgpProvider } from './sgp';
import type { ErpConfig, ErpProvider } from './types';

export function makeProvider(cfg: ErpConfig): ErpProvider {
  switch (cfg.type) {
    case 'IXC': return new IxcProvider(cfg);
    case 'SGP': return new SgpProvider(cfg);
    case 'DEMO': return new DemoProvider();
  }
}

export async function erpFor(companyId: string): Promise<ErpProvider | null> {
  const i = await prisma.erpIntegration.findUnique({ where: { companyId } });
  if (!i || !i.active) return null;
  return makeProvider({ type: i.type, baseUrl: i.baseUrl, token: i.token, extra: (i.extra ?? {}) as Record<string, unknown> });
}

export type * from './types';
