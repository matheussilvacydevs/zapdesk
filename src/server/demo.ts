import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { DEMO_COMPANY_ID as CID, DEMO_CONNECTION_ID, DEMO_EMAIL, startOfDayBR } from '../lib/demo';

const KEY = 'demo_refreshed';
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const q = (k: string) => `${CID}-q-${k}`;
const u = (k: string) => `${CID}-u-${k}`;
const tag = (k: string) => `${CID}-t-${k}`;

const QUEUES = [['fin', 'Financeiro', '#16a34a'], ['sup', 'Suporte Técnico', '#2563eb'], ['com', 'Comercial', '#f59e0b'], ['ret', 'Retenção', '#db2777']] as const;
const TAGS = [['vip', 'VIP', '#a855f7'], ['emp', 'Empresarial', '#0f766e'], ['ina', 'Inadimplente', '#ef4444'], ['vis', 'Visita agendada', '#0ea5e9'], ['lead', 'Novo lead', '#f59e0b']] as const;
const AGENTS = [
  ['carla', 'Carla Mendes', 'SUPERVISOR', true, ['fin', 'sup', 'com', 'ret']],
  ['rafael', 'Rafael Lima', 'AGENT', true, ['sup']],
  ['juliana', 'Juliana Castro', 'AGENT', true, ['fin']],
  ['diego', 'Diego Ramos', 'AGENT', true, ['sup']],
  ['patricia', 'Patrícia Alves', 'AGENT', true, ['com']],
  ['lucas', 'Lucas Ferreira', 'AGENT', false, ['com', 'ret']],
  ['marina', 'Marina Souza', 'AGENT', false, ['fin', 'ret']],
] as const;

const COMPANIES = ['Padaria Pão Dourado', 'Clínica Vida Plena', 'Mercadinho Bom Preço', 'Escola Pequeno Saber', 'Auto Peças Avenida', 'Farmácia Bem Cuidar', 'Pousada Rio Claro', 'Academia Corpo em Ação', 'Contábil Silveira & Reis', 'Restaurante Sabor da Terra', 'Ótica Visão Clara', 'Construtora Horizonte', 'Pet Shop Amigo Fiel', 'Hotel Porto Sereno', 'Advocacia Nunes Prado', 'Distribuidora Norte Sul'];
const PEOPLE = ['Mariana Oliveira', 'João Pedro Santos', 'Fernanda Rocha', 'Carlos Eduardo Pinto', 'Beatriz Nascimento', 'Antônio Barbosa', 'Larissa Gomes', 'Marcos Vinícius Dias', 'Camila Teixeira', 'Roberto Carvalho', 'Aline Moura', 'Gustavo Pereira', 'Simone Batista', 'Felipe Araújo', 'Vanessa Cardoso', 'Paulo Henrique Melo', 'Tatiane Freitas', 'Ricardo Monteiro', 'Débora Cunha', 'Leandro Martins', 'Priscila Farias', 'Eduardo Tavares', 'Cláudia Ribeiro', 'Thiago Nogueira', 'Renata Campos', 'Sérgio Azevedo', 'Isabela Correia', 'Wellington Duarte', 'Natália Pires', 'Francisco Lopes', 'Elaine Macedo', 'André Guimarães', 'Sandra Queiroz', 'Igor Vasconcelos', 'Luciana Brito', 'Matias Andrade', 'Raquel Siqueira', 'Otávio Bezerra', 'Jéssica Amaral', 'Daniel Fonseca', 'Rosana Peixoto', 'Vitor Hugo Sales', 'Adriana Leal', 'Caio Magalhães', 'Helena Torres', 'Murilo Antunes'];

/** c = cliente, b = robô, a = atendente, n = nota interna */
type Line = ['c' | 'b' | 'a' | 'n', string];
const MENU = 'Olá! Bem-vindo(a) à NetFibra Telecom. Como podemos ajudar?\n\n*1* - Financeiro\n*2* - Suporte técnico\n*3* - Quero contratar / mudar de plano';
const TALKS: { queue: string; lines: Line[] }[] = [
  { queue: 'fin', lines: [['c', 'Bom dia, preciso da segunda via do boleto'], ['b', MENU], ['c', '1'], ['a', 'Olá! Já localizei seu cadastro. A fatura deste mês é de R$ 99,90. Prefere boleto ou Pix?'], ['c', 'Pix por favor'], ['a', 'Prontinho, acabei de enviar o código Pix para o seu e-mail cadastrado também. 😊'], ['c', 'Paguei agora, obrigado!'], ['a', 'Pagamento confirmado aqui. Qualquer coisa é só chamar!']] },
  { queue: 'fin', lines: [['c', 'Minha internet foi bloqueada mas eu já paguei'], ['b', MENU], ['c', '1'], ['a', 'Vou verificar para você. Pode me enviar a data do pagamento?'], ['c', 'Paguei ontem à noite pelo app do banco'], ['n', 'Pagamento compensa hoje. Liberar desbloqueio de confiança.'], ['a', 'Localizei! Já fiz o desbloqueio. Reinicie o roteador e aguarde 2 minutos.'], ['c', 'Voltou, muito obrigada']] },
  { queue: 'fin', lines: [['c', 'Oi, dá pra mudar o vencimento da fatura?'], ['b', MENU], ['c', '1'], ['a', 'Dá sim! Temos os dias 5, 10, 15 e 20. Qual fica melhor?'], ['c', 'Dia 10'], ['a', 'Alterado para o dia 10 a partir do próximo mês. ✅'], ['c', 'Perfeito']] },
  { queue: 'sup', lines: [['c', 'Boa tarde, a internet está muito lenta hoje'], ['b', MENU], ['c', '2'], ['a', 'Boa tarde! Vou testar sua conexão daqui. Está usando pelo Wi-Fi ou pelo cabo?'], ['c', 'Wi-Fi, no quarto'], ['a', 'O sinal que chega na sua casa está ótimo. Vou trocar o canal do seu Wi-Fi, um instante.'], ['n', 'Canal 2.4 GHz congestionado. Alterado do 6 para o 11.'], ['a', 'Feito! Pode testar novamente?'], ['c', 'Agora sim, melhorou muito 👏']] },
  { queue: 'sup', lines: [['c', 'Estou sem internet desde cedo, a luz vermelha tá piscando'], ['b', MENU], ['c', '2'], ['a', 'Essa luz indica falha no sinal da fibra. Pode conferir se o cabo fininho está bem encaixado?'], ['c', 'Está encaixado sim'], ['a', 'Certo, vou agendar uma visita técnica. Pode ser hoje à tarde?'], ['c', 'Pode, estarei em casa'], ['n', 'Visita agendada para hoje, 14h às 17h. Equipe 2.'], ['a', 'Agendado para hoje entre 14h e 17h. O técnico avisa quando estiver a caminho.']] },
  { queue: 'sup', lines: [['c', 'Como faço pra trocar a senha do wifi?'], ['b', MENU], ['c', '2'], ['a', 'Posso trocar daqui mesmo! Qual senha você quer? Mínimo de 8 caracteres.'], ['c', 'Pode colocar uma nova e me passar por ligação?'], ['a', 'Claro, te ligo em 2 minutos no número do cadastro.'], ['c', 'Deu certo, obrigado!']] },
  { queue: 'com', lines: [['c', 'Olá, vocês atendem no bairro Jardim das Flores?'], ['b', MENU], ['c', '3'], ['a', 'Oi! Atendemos sim. Temos 300 Mega por R$ 79,90, 500 Mega por R$ 99,90 e 800 Mega por R$ 129,90.'], ['c', 'O de 500 tem instalação grátis?'], ['a', 'Tem sim! Instalação e roteador Wi-Fi 6 inclusos. 🚀'], ['c', 'Quero esse. Quando conseguem instalar?'], ['a', 'Temos vaga amanhã de manhã. Posso reservar?'], ['c', 'Pode reservar!']] },
  { queue: 'com', lines: [['c', 'Preciso de internet para minha empresa, com IP fixo'], ['b', MENU], ['c', '3'], ['a', 'Temos o plano Empresarial de 1 Giga com IP fixo e atendimento prioritário. Quantos computadores vocês usam?'], ['c', 'Uns 20, mais as câmeras'], ['a', 'Então 1 Giga atende com folga. Vou preparar a proposta e envio ainda hoje.'], ['c', 'Fico no aguardo']] },
  { queue: 'com', lines: [['c', 'Quero aumentar a velocidade do meu plano'], ['b', MENU], ['c', '3'], ['a', 'Ótimo! Você está no de 300 Mega. Por mais R$ 20 por mês vai para 500 Mega.'], ['c', 'Precisa trocar o aparelho?'], ['a', 'Não precisa, a mudança é feita daqui em poucos minutos.'], ['c', 'Pode fazer então']] },
  { queue: 'ret', lines: [['c', 'Quero cancelar minha internet'], ['b', MENU], ['c', '3'], ['a', 'Poxa, sinto muito! Posso saber o que aconteceu?'], ['c', 'Recebi uma oferta mais barata'], ['n', 'Cliente há 3 anos, sem atraso. Autorizado desconto de fidelidade.'], ['a', 'Pelo seu tempo de casa, consigo 20% de desconto por 6 meses e ainda dobro a sua velocidade. O que acha?'], ['c', 'Aí sim, vou continuar com vocês']] },
];

/** Cria a empresa de demonstração (uma única vez) e preenche os dados. */
export async function ensureDemo(db: PrismaClient, passwordHash: string) {
  if (await db.company.findUnique({ where: { id: CID }, select: { id: true } })) return false;
  await db.$transaction(async (tx) => {
    await tx.company.create({ data: { id: CID, name: 'NetFibra Telecom (Demonstração)', plan: 'provedor', billingStatus: 'EXEMPT', maxUsers: 20, maxConnections: 4, notes: 'Empresa fictícia para apresentar o sistema. Os dados são refeitos todo dia.', settings: { ratingEnabled: true, autoAssign: false } } });
    await tx.queue.createMany({ data: QUEUES.map(([k, name, color]) => ({ id: q(k), companyId: CID, name, color })) });
    await tx.tag.createMany({ data: TAGS.map(([k, name, color]) => ({ id: tag(k), companyId: CID, name, color })) });
    await tx.user.create({ data: { id: u('preview'), companyId: CID, name: 'Visitante', email: DEMO_EMAIL, passwordHash, role: 'ADMIN', queues: { create: QUEUES.map(([k]) => ({ queueId: q(k) })) } } });
    for (const [k, name, role, online, queues] of AGENTS)
      // hash inválido de propósito: ninguém entra com estes usuários
      await tx.user.create({ data: { id: u(k), companyId: CID, name, email: `${k}@demo.zapdesk.local`, passwordHash: '!', role, online, queues: { create: queues.map((x) => ({ queueId: q(x) })) } } });
    // META_CLOUD: o worker só mexe em conexões BAILEYS, então esta nunca é iniciada nem desligada
    await tx.connection.create({ data: { id: DEMO_CONNECTION_ID, companyId: CID, name: 'WhatsApp Principal', provider: 'META_CLOUD', status: 'CONNECTED', phone: '5500900000000', isDefault: true } });
    await tx.erpIntegration.create({ data: { companyId: CID, type: 'DEMO' } });
    const node = (data: Omit<Prisma.BotNodeUncheckedCreateInput, 'companyId'>) => tx.botNode.create({ data: { companyId: CID, ...data } });
    const fin = await node({ key: '1', label: 'Financeiro', type: 'MENU', order: 1, message: '💰 *Financeiro*: escolha uma opção:' });
    await node({ parentId: fin.id, key: '1', label: '2ª via de boleto / PIX', type: 'ERP_INVOICE', order: 1 });
    await node({ parentId: fin.id, key: '2', label: 'Desbloqueio de confiança', type: 'ERP_UNLOCK', order: 2 });
    await node({ parentId: fin.id, key: '3', label: 'Falar com o financeiro', type: 'QUEUE', queueId: q('fin'), order: 3 });
    const sup = await node({ key: '2', label: 'Suporte técnico', type: 'MENU', order: 2, message: '🛠️ *Suporte técnico*: escolha uma opção:' });
    await node({ parentId: sup.id, key: '1', label: 'Consultar situação da conexão', type: 'ERP_STATUS', order: 1 });
    await node({ parentId: sup.id, key: '2', label: 'Falar com o suporte', type: 'QUEUE', queueId: q('sup'), order: 2 });
    await node({ key: '3', label: 'Quero contratar / mudar de plano', type: 'QUEUE', queueId: q('com'), order: 3 });
    await fill(tx);
  }, { timeout: 60_000, maxWait: 10_000 });
  await db.systemSetting.upsert({ where: { key: KEY }, create: { key: KEY, value: today() }, update: { value: today() } });
  return true;
}

const today = () => startOfDayBR().toISOString();

/** No primeiro acesso do dia, refaz os dados para as datas ficarem atuais e apagar o que visitantes mexeram. */
export async function refreshDemo(db: PrismaClient, force = false) {
  const old = await db.systemSetting.findUnique({ where: { key: KEY } });
  if (!old || (!force && old.value === today())) return;
  // só um acesso simultâneo consegue trocar o valor e refazer
  const { count } = await db.systemSetting.updateMany({ where: { key: KEY, value: old.value }, data: { value: today() } });
  if (!count) return;
  try {
    await db.$transaction((tx) => fill(tx), { timeout: 60_000, maxWait: 10_000 });
  } catch (e) {
    await db.systemSetting.updateMany({ where: { key: KEY }, data: { value: old.value } });
    throw e;
  }
}

async function fill(tx: Prisma.TransactionClient) {
  await tx.board.deleteMany({ where: { companyId: CID } });
  await tx.contact.deleteMany({ where: { companyId: CID } }); // leva junto atendimentos e mensagens
  await tx.quickReply.deleteMany({ where: { companyId: CID } });

  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const pick = <T,>(xs: readonly T[]) => xs[int(0, xs.length - 1)];
  const now = Date.now();
  const midnight = +startOfDayBR();

  const contacts = [...COMPANIES, ...PEOPLE].map((name, i) => ({
    id: randomUUID(), companyId: CID, name, jid: `demo-${i}@demo`, number: `55009000${String(10000 + i)}`,
    email: `contato${i + 1}@exemplo.com.br`, notes: i < COMPANIES.length ? 'Plano Empresarial 1 Giga com IP fixo' : pick(['Fibra 300 Mega', 'Fibra 500 Mega', 'Fibra 800 Mega']),
    createdAt: new Date(now - int(31, 400) * DAY),
  }));
  await tx.contact.createMany({ data: contacts });
  await tx.contactTag.createMany({
    data: contacts.flatMap((c, i) => {
      const ks = i < COMPANIES.length ? ['emp', ...(i % 4 === 0 ? ['vip'] : [])] : i % 3 === 0 ? [pick(['vip', 'ina', 'vis', 'lead'])] : [];
      return ks.map((k) => ({ contactId: c.id, tagId: tag(k) }));
    }),
  });

  const tickets: Prisma.TicketCreateManyInput[] = [];
  const messages: Prisma.MessageCreateManyInput[] = [];
  const nameOf = (k: string) => (k === 'preview' ? 'Visitante' : AGENTS.find((a) => a[0] === k)![1]);
  let n = 0;
  function add(contactId: string, status: 'BOT' | 'PENDING' | 'OPEN' | 'CLOSED', start: number, end: number, opts: { agent?: string; cut?: number } = {}) {
    const human = status === 'OPEN' || status === 'CLOSED';
    const talk = pick(opts.agent && opts.agent !== 'preview' ? TALKS.filter((t) => (AGENTS.find((a) => a[0] === opts.agent)![4] as readonly string[]).includes(t.queue)) : TALKS);
    const agent = opts.agent ?? pick(AGENTS.filter((a) => (a[4] as readonly string[]).includes(talk.queue)))[0];
    const lines = status === 'BOT' ? talk.lines.slice(0, 2) : status === 'PENDING' ? talk.lines.slice(0, 3) : talk.lines.slice(0, opts.cut ?? talk.lines.length);
    const id = randomUUID();
    const step = (end - start) / lines.length;
    const at = (i: number) => new Date(start + step * i);
    const firstHuman = lines.findIndex(([w]) => w === 'a');
    lines.forEach(([who, body], i) => messages.push({
      companyId: CID, ticketId: id, contactId, fromMe: who !== 'c', fromBot: who === 'b', internal: who === 'n',
      userId: who === 'a' || who === 'n' ? u(agent) : null, body: who === 'a' ? `*${nameOf(agent)}:*\n${body}` : body, ack: who === 'c' ? 3 : 4, createdAt: at(i),
    }));
    let last = lines.length - 1;
    while (lines[last][0] === 'n') last--;
    const day = new Date(start - 3 * 3600_000).toISOString().replace(/\D/g, '').slice(0, 12);
    const rated = status === 'CLOSED' && rnd() < 0.65;
    tickets.push({
      id, companyId: CID, contactId, connectionId: DEMO_CONNECTION_ID, protocol: `${day}${String(++n).padStart(4, '0')}`, status,
      queueId: status === 'BOT' ? null : q(talk.queue), userId: human ? u(agent) : null,
      unreadCount: status === 'PENDING' ? int(1, 3) : status === 'OPEN' && lines[last][0] === 'c' ? 1 : 0,
      lastMessage: lines[last][1].slice(0, 200), lastMessageAt: at(last), createdAt: new Date(start),
      acceptedAt: human ? at(Math.max(firstHuman, 1)) : null, closedAt: status === 'CLOSED' ? new Date(end) : null,
      rating: rated ? pick([5, 5, 5, 5, 4, 4, 4, 3]) : null, ratingAskedAt: rated ? new Date(end) : null,
    });
  }

  // histórico dos últimos 30 dias
  for (let d = 30; d >= 1; d--)
    for (let i = int(8, 14); i > 0; i--) {
      const start = midnight - d * DAY + int(8 * 60, 18 * 60) * MIN;
      add(pick(contacts).id, 'CLOSED', start, start + int(12, 45) * MIN);
    }
  // encerrados hoje
  const span = Math.min(now - midnight, 10 * 60 * MIN);
  for (let i = 0; i < 26; i++) {
    const end = now - span * 0.9 * rnd();
    add(contacts[30 + (i % 30)].id, 'CLOSED', Math.max(midnight, end - int(12, 40) * MIN), end);
  }
  // em andamento: um por contato
  const open = ['preview', 'rafael', 'juliana', 'preview', 'patricia', 'diego', 'carla', 'preview', 'rafael', 'patricia', 'juliana', 'preview', 'diego', 'preview'];
  let k = 0;
  open.forEach((agent, i) => add(contacts[k++].id, 'OPEN', now - int(25, 70) * MIN, now - (i + 1) * MIN, { agent, cut: pick([5, 6, 7]) }));
  for (let i = 0; i < 8; i++) add(contacts[k++].id, 'PENDING', now - int(8, 20) * MIN, now - int(1, 6) * MIN);
  for (let i = 0; i < 5; i++) add(contacts[k++].id, 'BOT', now - int(3, 6) * MIN, now - MIN);
  await tx.ticket.createMany({ data: tickets });
  for (let i = 0; i < messages.length; i += 1000) await tx.message.createMany({ data: messages.slice(i, i + 1000) });

  const boards: [string, [string, string, number][], string[], [number, number]][] = [
    ['Comercial', [['Novo lead', '#64748b', 6], ['Viabilidade', '#0ea5e9', 4], ['Proposta enviada', '#f59e0b', 5], ['Instalação agendada', '#8b5cf6', 4], ['Cliente ativo', '#16a34a', 6]], ['Fibra 500 Mega', 'Fibra 800 Mega', 'Empresarial 1 Giga', 'Link dedicado', 'Fibra 300 Mega'], [80, 900]],
    ['Visitas técnicas', [['Solicitada', '#64748b', 4], ['Agendada', '#0ea5e9', 5], ['Em atendimento', '#f59e0b', 2], ['Concluída', '#16a34a', 5]], ['Sem sinal', 'Troca de roteador', 'Mudança de endereço', 'Instalação nova', 'Ponto adicional'], [0, 0]],
  ];
  for (const [p, [name, cols, titles, [min, max]]] of boards.entries()) {
    const boardId = randomUUID();
    await tx.board.create({ data: { id: boardId, companyId: CID, name, position: p } });
    const columns = cols.map(([cn, color], i) => ({ id: randomUUID(), boardId, name: cn, color, position: i }));
    await tx.boardColumn.createMany({ data: columns });
    await tx.card.createMany({
      data: cols.flatMap(([, , count], ci) => Array.from({ length: count }, (_, i) => {
        const c = pick(contacts);
        return { companyId: CID, boardId, columnId: columns[ci].id, contactId: c.id, assigneeId: u(pick(['patricia', 'lucas', 'rafael', 'diego', 'preview'])), title: `${pick(titles)} · ${c.name}`, value: max ? int(min / 10, max / 10) * 10 - 0.1 : 0, dueDate: new Date(now + int(0, 12) * DAY), position: i + 1 };
      })),
    });
  }
  await tx.quickReply.createMany({
    data: [['ola', 'Olá! Meu nome é {{atendente}}, em que posso ajudar?'], ['reiniciar', 'Desligue o roteador da tomada por 30 segundos, ligue novamente e aguarde 3 minutos.'], ['visita', 'Vou agendar uma visita técnica. Qual o melhor período: manhã ou tarde?'], ['planos', 'Temos 300 Mega por R$ 79,90, 500 Mega por R$ 99,90 e 800 Mega por R$ 129,90.'], ['pix', 'Assim que o Pix for pago, a liberação é automática em poucos minutos.']]
      .map(([shortcut, message]) => ({ companyId: CID, shortcut, message })),
  });
}
