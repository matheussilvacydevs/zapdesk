/** Planos exibidos no site e usados no cadastro. Ajuste preços e limites aqui. */
export type Plan = {
  id: string;
  name: string;
  price: number; // R$ por mês
  tagline: string;
  maxUsers: number | null;
  maxConnections: number | null;
  features: string[];
  highlight?: boolean;
};

export const PLANS: Plan[] = [
  {
    id: 'essencial',
    name: 'Essencial',
    price: 149,
    tagline: 'Para começar a organizar o atendimento',
    maxUsers: 3,
    maxConnections: 1,
    features: ['1 número de WhatsApp', 'Até 3 atendentes', 'Chatbot com menu de opções', 'Setores e transferências', 'Respostas rápidas', 'Fotos, áudios e figurinhas'],
  },
  {
    id: 'profissional',
    name: 'Profissional',
    price: 249,
    tagline: 'Equipe maior, com IA respondendo junto',
    maxUsers: 8,
    maxConnections: 2,
    highlight: true,
    features: ['2 números de WhatsApp', 'Até 8 atendentes', 'Tudo do Essencial', 'Inteligência artificial no chatbot', 'IA para resumir e melhorar respostas', 'Painel com indicadores'],
  },
  {
    id: 'provedor',
    name: 'Provedor',
    price: 449,
    tagline: 'Feito para provedores de internet',
    maxUsers: 20,
    maxConnections: 4,
    features: ['4 números de WhatsApp', 'Até 20 atendentes', 'Tudo do Profissional', 'Integração com IXC e SGP', '2ª via de boleto e desbloqueio no bot', 'Suporte prioritário'],
  },
];

/** Plano escondido para testar a cobrança (R$ 5 é o mínimo do Asaas). Só o dono da plataforma atribui, em Plataforma → Empresas → Editar. */
export const TEST_PLAN: Plan = { id: 'teste', name: 'Teste de pagamento', price: 5, tagline: 'Só para testar a cobrança', maxUsers: null, maxConnections: null, features: ['Plano interno de teste'] };
export const ALL_PLANS = [...PLANS, TEST_PLAN];
export const planById = (id?: string | null) => ALL_PLANS.find((p) => p.id === id);
export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
