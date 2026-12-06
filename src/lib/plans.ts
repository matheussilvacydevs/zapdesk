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

export const planById = (id?: string | null) => PLANS.find((p) => p.id === id);
export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
