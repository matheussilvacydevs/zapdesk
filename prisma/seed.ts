import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient, type Prisma } from '@prisma/client';

import { normalizeDbEnv } from '../src/lib/db-env';
import { ensureDemo, refreshDemo } from '../src/server/demo';

normalizeDbEnv();

const prisma = new PrismaClient();
// senha da conta de demonstração (só o hash; a conta só enxerga dados fictícios)
const DEMO_HASH = '$2b$12$bN30Je3A/inXrgkEgq97guO6VHygaoBDD9WGOkiSPJx5DuPsGKNee';
const SEED_EMAILS = (superEmail: string) => [superEmail, 'admin@zapdesk.local', 'ana@zapdesk.local', 'bruno@zapdesk.local'];

async function main() {
  await base();
  // a demonstração nunca pode derrubar o deploy
  await ensureDemo(prisma, DEMO_HASH).then((created) => (created ? console.log('Empresa de demonstração criada.') : refreshDemo(prisma, true))).catch((e) => console.error('[demo]', e));
}

async function base() {
  const superEmail = process.env.SEED_SUPERADMIN_EMAIL ?? 'super@zapdesk.local';
  if (await prisma.user.findUnique({ where: { email: superEmail } })) {
    // Já existe: se SEED_PASSWORD estiver definida, redefine a senha das contas iniciais
    // (permite recuperar o acesso só trocando a variável e fazendo um novo deploy).
    if (process.env.SEED_PASSWORD) {
      const hash = await bcrypt.hash(process.env.SEED_PASSWORD, 10);
      const r = await prisma.user.updateMany({ where: { email: { in: SEED_EMAILS(superEmail) } }, data: { passwordHash: hash, active: true } });
      console.log(`Seed já aplicado. Senha de ${r.count} conta(s) inicial(is) redefinida para o valor de SEED_PASSWORD.`);
    } else {
      console.log('Seed já aplicado. (Defina SEED_PASSWORD para redefinir a senha das contas iniciais.)');
    }
    return;
  }
  // Em produção, sem SEED_PASSWORD definida, gera uma senha aleatória (mostrada uma única vez no log).
  const plain = process.env.SEED_PASSWORD || (process.env.NODE_ENV === 'production' ? randomBytes(9).toString('base64url') : '123456');
  const pass = await bcrypt.hash(plain, 10);

  const company = await prisma.company.create({ data: { name: 'Provedor Demo', document: '00000000000191' } });
  const [fin, sup, com] = await Promise.all(
    [['Financeiro', '#16a34a'], ['Suporte Técnico', '#2563eb'], ['Comercial', '#f59e0b']].map(([name, color]) =>
      prisma.queue.create({ data: { companyId: company.id, name, color } }),
    ),
  );

  await prisma.user.create({ data: { name: 'Super Admin', email: superEmail, passwordHash: pass, role: 'SUPERADMIN', companyId: company.id } });
  await prisma.user.create({ data: { name: 'Admin Provedor', email: 'admin@zapdesk.local', passwordHash: pass, role: 'ADMIN', companyId: company.id, queues: { create: [fin, sup, com].map((q) => ({ queueId: q.id })) } } });
  await prisma.user.create({ data: { name: 'Ana Suporte', email: 'ana@zapdesk.local', passwordHash: pass, role: 'AGENT', companyId: company.id, queues: { create: [{ queueId: sup.id }] } } });
  await prisma.user.create({ data: { name: 'Bruno Financeiro', email: 'bruno@zapdesk.local', passwordHash: pass, role: 'AGENT', companyId: company.id, queues: { create: [{ queueId: fin.id }] } } });

  await prisma.connection.create({ data: { companyId: company.id, name: 'WhatsApp Principal', isDefault: true } });
  await prisma.erpIntegration.create({ data: { companyId: company.id, type: 'DEMO' } });

  // URA padrão de provedor
  const node = (data: Omit<Prisma.BotNodeUncheckedCreateInput, 'companyId'>) => prisma.botNode.create({ data: { companyId: company.id, ...data } });
  const finMenu = await node({ key: '1', label: 'Financeiro', type: 'MENU', order: 1, message: '💰 *Financeiro* — escolha uma opção:' });
  await node({ parentId: finMenu.id, key: '1', label: '2ª via de boleto / PIX', type: 'ERP_INVOICE', order: 1 });
  await node({ parentId: finMenu.id, key: '2', label: 'Desbloqueio de confiança', type: 'ERP_UNLOCK', order: 2 });
  await node({ parentId: finMenu.id, key: '3', label: 'Falar com o financeiro', type: 'QUEUE', queueId: fin.id, order: 3 });
  const supMenu = await node({ key: '2', label: 'Suporte técnico', type: 'MENU', order: 2, message: '🛠️ *Suporte técnico* — escolha uma opção:' });
  await node({ parentId: supMenu.id, key: '1', label: 'Consultar situação da conexão', type: 'ERP_STATUS', order: 1 });
  await node({
    parentId: supMenu.id, key: '2', label: 'Internet lenta ou caindo', type: 'MESSAGE', order: 2,
    message: 'Antes de tudo, tente o seguinte:\n\n1️⃣ Desligue o roteador e a ONU da tomada por 30 segundos\n2️⃣ Ligue novamente e aguarde 3 minutos\n3️⃣ Teste a conexão via cabo, se possível\n\nSe o problema continuar, fale com nosso suporte.',
  });
  await node({ parentId: supMenu.id, key: '3', label: 'Falar com o suporte', type: 'QUEUE', queueId: sup.id, order: 3 });
  await node({ key: '3', label: 'Quero contratar / mudar de plano', type: 'QUEUE', queueId: com.id, order: 3, message: 'Ótimo! Um consultor comercial vai te atender em instantes. 🚀' });

  await prisma.quickReply.createMany({
    data: [
      { companyId: company.id, shortcut: 'ola', message: 'Olá! Meu nome é {{atendente}}, em que posso ajudar?' },
      { companyId: company.id, shortcut: 'reiniciar', message: 'Por gentileza, desligue o roteador da tomada por 30 segundos e ligue novamente. Aguarde 3 minutos e me diga se normalizou.' },
      { companyId: company.id, shortcut: 'visita', message: 'Vou agendar uma visita técnica. Qual o melhor período para você: manhã ou tarde?' },
    ],
  });
  await prisma.tag.createMany({
    data: [
      { companyId: company.id, name: 'VIP', color: '#a855f7' },
      { companyId: company.id, name: 'Inadimplente', color: '#ef4444' },
      { companyId: company.id, name: 'Visita agendada', color: '#0ea5e9' },
    ],
  });
  console.log(`Seed OK. Senha inicial: ${plain} — logins: super@zapdesk.local, admin@zapdesk.local, ana@zapdesk.local, bruno@zapdesk.local`);
}

main().finally(() => prisma.$disconnect());
