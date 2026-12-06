import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { startOfDayBR } from '../lib/demo';
import { DEMOS, type BotNodeDef, type DemoProfile } from './demo-data';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const TX = { timeout: 90_000, maxWait: 10_000 };
const today = () => startOfDayBR().toISOString();
const connId = (p: DemoProfile, i: number) => `${p.id}-conn${i || ''}`;

/** Cria as empresas de demonstração que faltam e refaz os dados das que já existem (roda a cada deploy). */
export async function seedDemos(db: PrismaClient) {
  for (const p of DEMOS) {
    if (await db.company.findUnique({ where: { id: p.id }, select: { id: true } })) {
      await refreshDemo(db, p.id, true);
      continue;
    }
    await db.$transaction(async (tx) => { await create(tx, p); await fill(tx, p); }, TX);
    await db.systemSetting.upsert({ where: { key: p.settingKey }, create: { key: p.settingKey, value: today() }, update: { value: today() } });
    console.log(`Empresa de demonstração criada: ${p.name}`);
  }
}

/** No primeiro acesso do dia, refaz os dados para as datas ficarem atuais e apagar o que visitantes mexeram. */
export async function refreshDemo(db: PrismaClient, companyId: string, force = false) {
  const p = DEMOS.find((d) => d.id === companyId);
  if (!p) return;
  const old = await db.systemSetting.findUnique({ where: { key: p.settingKey } });
  if (!old || (!force && old.value === today())) return;
  // só um acesso simultâneo consegue trocar o valor e refazer
  const { count } = await db.systemSetting.updateMany({ where: { key: p.settingKey, value: old.value }, data: { value: today() } });
  if (!count) return;
  try {
    await db.$transaction((tx) => fill(tx, p), TX);
  } catch (e) {
    await db.systemSetting.updateMany({ where: { key: p.settingKey }, data: { value: old.value } });
    throw e;
  }
}

async function create(tx: Prisma.TransactionClient, p: DemoProfile) {
  const q = (k: string) => `${p.id}-q-${k}`;
  const u = (k: string) => `${p.id}-u-${k}`;
  await tx.company.create({ data: { id: p.id, name: p.name, plan: 'provedor', billingStatus: 'EXEMPT', maxUsers: 50, maxConnections: 4, notes: 'Empresa fictícia para apresentar o sistema. Os dados são refeitos todo dia.', settings: { ratingEnabled: true, autoAssign: false } } });
  await tx.queue.createMany({ data: p.queues.map(([k, name, color]) => ({ id: q(k), companyId: p.id, name, color })) });
  await tx.tag.createMany({ data: p.tags.map(([k, name, color]) => ({ id: `${p.id}-t-${k}`, companyId: p.id, name, color })) });
  await tx.user.createMany({
    data: [
      { id: u('preview'), companyId: p.id, name: 'Visitante', email: p.email, passwordHash: p.hash, role: 'ADMIN' as const },
      // hash inválido de propósito: ninguém entra com estes usuários
      ...p.agents.map(([k, name, role, online]) => ({ id: u(k), companyId: p.id, name, email: `${k}@${p.agentDomain}`, passwordHash: '!', role, online })),
    ],
  });
  await tx.userQueue.createMany({ data: [...p.queues.map(([k]) => ({ userId: u('preview'), queueId: q(k) })), ...p.agents.flatMap(([a, , , , ks]) => ks.map((k) => ({ userId: u(a), queueId: q(k) })))] });
  // META_CLOUD: o worker só mexe em conexões BAILEYS, então estas nunca são iniciadas nem desligadas
  await tx.connection.createMany({ data: p.connections.map((c, i) => ({ id: connId(p, i), companyId: p.id, name: c.name, provider: 'META_CLOUD' as const, status: 'CONNECTED' as const, phone: `550090000000${i}`, isDefault: i === 0 })) });
  if (p.erp) await tx.erpIntegration.create({ data: { companyId: p.id, type: 'DEMO' } });
  const nodes = async (list: BotNodeDef[], parentId: string | null) => {
    for (const [i, n] of list.entries()) {
      const r = await tx.botNode.create({ data: { companyId: p.id, parentId, key: String(i + 1), label: n.label, type: n.type, message: n.message, queueId: n.queue ? q(n.queue) : null, order: i + 1 } });
      if (n.children) await nodes(n.children, r.id);
    }
  };
  await nodes(p.bot, null);
}

async function fill(tx: Prisma.TransactionClient, p: DemoProfile) {
  const q = (k: string) => `${p.id}-q-${k}`;
  const u = (k: string) => `${p.id}-u-${k}`;
  await tx.board.deleteMany({ where: { companyId: p.id } });
  await tx.contact.deleteMany({ where: { companyId: p.id } }); // leva junto atendimentos e mensagens
  await tx.quickReply.deleteMany({ where: { companyId: p.id } });

  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const pick = <T,>(xs: readonly T[]) => xs[int(0, xs.length - 1)];
  const now = Date.now();
  const midnight = +startOfDayBR();

  const contacts = [...p.companies, ...p.people].map((name, i) => ({
    id: randomUUID(), companyId: p.id, name, jid: `demo-${i}@demo`, number: `55009000${String(10000 + i)}`,
    email: `contato${i + 1}@exemplo.com.br`, notes: pick(i < p.companies.length ? p.bizNotes : p.peopleNotes), createdAt: new Date(now - int(31, 400) * DAY),
  }));
  const biz = contacts.slice(0, p.companies.length);
  const people = contacts.slice(p.companies.length);
  const isBiz = new Set<string>(biz.map((c) => c.id));
  await tx.contact.createMany({ data: contacts });
  await tx.contactTag.createMany({
    data: contacts.flatMap((c, i) => {
      const ks = isBiz.has(c.id) ? [p.bizTag, ...(i % 4 === 0 ? ['vip'] : [])] : i % 3 === 0 ? [pick(p.peopleTags)] : [];
      return ks.map((k) => ({ contactId: c.id, tagId: `${p.id}-t-${k}` }));
    }),
  });

  const tickets: Prisma.TicketCreateManyInput[] = [];
  const messages: Prisma.MessageCreateManyInput[] = [];
  const hasBizTalks = p.talks.some((t) => t.biz);
  let n = 0;
  function add(contactId: string, status: 'BOT' | 'PENDING' | 'OPEN' | 'CLOSED', start: number, end: number, mine = false) {
    const human = status === 'OPEN' || status === 'CLOSED';
    const talk = pick(hasBizTalks ? p.talks.filter((t) => !!t.biz === isBiz.has(contactId)) : p.talks);
    const product = pick(p.products);
    const [agent, agentName] = mine ? ['preview', 'Visitante'] : pick(p.agents.filter((a) => a[4].includes(talk.queue)));
    const count = status === 'BOT' ? 2 : status === 'PENDING' ? 3 : status === 'OPEN' ? Math.min(int(4, 7), talk.lines.length) : talk.lines.length;
    const lines = talk.lines.slice(0, count);
    const id = randomUUID();
    const step = (end - start) / lines.length;
    const at = (i: number) => new Date(start + step * (i + 1));
    const text = (i: number) => lines[i][1].replaceAll('{jogo}', product);
    lines.forEach(([who], i) => messages.push({
      companyId: p.id, ticketId: id, contactId, fromMe: who !== 'c', fromBot: who === 'b', internal: who === 'n',
      userId: who === 'a' || who === 'n' ? u(agent) : null, body: who === 'a' ? `*${agentName}:*\n${text(i)}` : text(i), ack: who === 'c' ? 3 : 4, createdAt: at(i),
    }));
    let last = lines.length - 1;
    while (lines[last][0] === 'n') last--;
    const day = new Date(start - 3 * 3600_000).toISOString().replace(/\D/g, '').slice(0, 12);
    const rated = status === 'CLOSED' && rnd() < 0.65;
    const own = p.connections.findIndex((c) => c.queues?.includes(talk.queue));
    tickets.push({
      id, companyId: p.id, contactId, connectionId: connId(p, Math.max(own, 0)), protocol: `${day}${String(++n).padStart(4, '0')}`, status,
      queueId: status === 'BOT' ? null : q(talk.queue), userId: human ? u(agent) : null,
      unreadCount: status === 'PENDING' ? int(1, 3) : status === 'OPEN' && lines[last][0] === 'c' ? 1 : 0,
      lastMessage: text(last).slice(0, 200), lastMessageAt: at(last), createdAt: new Date(start),
      acceptedAt: human ? at(2) : null, closedAt: status === 'CLOSED' ? new Date(end) : null,
      rating: rated ? pick([5, 5, 5, 5, 4, 4, 4, 3]) : null, ratingAskedAt: rated ? new Date(end) : null,
    });
  }

  // histórico dos últimos 30 dias
  for (let d = 30; d >= 1; d--)
    for (let i = int(...p.volume.perDay); i > 0; i--) {
      const start = midnight - d * DAY + int(8 * 60, 18 * 60) * MIN;
      add(pick(contacts).id, 'CLOSED', start, start + int(12, 45) * MIN);
    }
  // encerrados hoje
  const span = Math.min(now - midnight, 10 * 60 * MIN);
  for (let i = 0; i < p.volume.today; i++) {
    const end = now - span * 0.9 * rnd();
    add(pick(contacts).id, 'CLOSED', Math.max(midnight, end - int(12, 40) * MIN), end);
  }
  // em andamento: no máximo um por contato, misturando empresas e pessoas
  const queue = contacts.map((c) => ({ id: c.id, r: rnd() })).sort((a, b) => a.r - b.r);
  const next = () => queue.pop()!.id;
  const v = p.volume;
  for (let i = 0; i < v.open; i++) { const end = now - int(1, 40) * MIN; add(next(), 'OPEN', end - int(15, 60) * MIN, end, i < v.mine); }
  for (let i = 0; i < v.pending; i++) { const end = now - int(1, 12) * MIN; add(next(), 'PENDING', end - int(2, 8) * MIN, end); }
  for (let i = 0; i < v.bot; i++) add(next(), 'BOT', now - int(2, 6) * MIN, now - MIN);
  await tx.ticket.createMany({ data: tickets });
  for (let i = 0; i < messages.length; i += 2000) await tx.message.createMany({ data: messages.slice(i, i + 2000) });

  for (const [position, b] of p.boards.entries()) {
    const boardId = randomUUID();
    await tx.board.create({ data: { id: boardId, companyId: p.id, name: b.name, position } });
    const columns = b.columns.map(([name, color], i) => ({ id: randomUUID(), boardId, name, color, position: i }));
    await tx.boardColumn.createMany({ data: columns });
    const pool = b.contacts === 'biz' ? biz : b.contacts === 'people' ? people : b.contacts === 'all' ? contacts : null;
    let t = 0;
    await tx.card.createMany({
      data: b.columns.flatMap(([, , count], ci) => Array.from({ length: count }, (_, i) => {
        const c = pool && pick(pool);
        const title = c ? `${pick(b.titles)} · ${c.name}` : b.titles[t++ % b.titles.length];
        const value = b.value ? Math.round(int(b.value[0], b.value[1]) / 10) * 10 : 0;
        return { companyId: p.id, boardId, columnId: columns[ci].id, contactId: c?.id ?? null, assigneeId: u(pick(b.assignees)), title, value, dueDate: new Date(now + int(0, 20) * DAY), position: i + 1 };
      })),
    });
  }
  await tx.quickReply.createMany({ data: p.quick.map(([shortcut, message]) => ({ companyId: p.id, shortcut, message })) });
}
