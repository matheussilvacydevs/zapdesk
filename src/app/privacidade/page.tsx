import type { Metadata } from 'next';
import { LegalPage, legalParty } from '@/components/site/legal';

export const metadata: Metadata = { title: 'Política de Privacidade', robots: { index: true, follow: true } };
export const dynamic = 'force-dynamic';

export default async function PrivacidadePage() {
  const p = await legalParty();
  return (
    <LegalPage title="Política de Privacidade" updated="06/12/2026">
      <p>Esta Política explica como o <b>ZapDesk</b>, operado por {p.who}, trata dados pessoais, em conformidade com a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).</p>

      <h2>1. Papéis</h2>
      <ul>
        <li><b>Dados de cadastro e uso da conta</b> (empresas clientes e seus usuários): o ZapDesk é o <b>controlador</b>.</li>
        <li><b>Dados dos contatos atendidos</b> pelas empresas clientes (mensagens, nome, telefone, CPF/CNPJ etc.): a empresa cliente é a <b>controladora</b> e o ZapDesk é o <b>operador</b>, tratando-os somente conforme as instruções do cliente e para prestar o serviço.</li>
      </ul>

      <h2>2. Dados que coletamos</h2>
      <ul>
        <li>Cadastro: nome da empresa, CPF/CNPJ, nome, e-mail e WhatsApp do responsável, senha (guardada de forma criptografada).</li>
        <li>Uso: registros de acesso, data do último login, endereço IP e dados técnicos do navegador.</li>
        <li>Pagamento: dados necessários para a cobrança, processados pelo Asaas. Não armazenamos dados de cartão.</li>
        <li>Conteúdo do atendimento: mensagens, áudios, imagens, documentos e dados de contatos que passam pelo WhatsApp conectado.</li>
      </ul>

      <h2>3. Para que usamos</h2>
      <ul>
        <li>Prestar o serviço contratado (execução de contrato).</li>
        <li>Cobrar as assinaturas e emitir comprovantes (execução de contrato e obrigação legal).</li>
        <li>Segurança, prevenção a fraudes e registros de acesso exigidos pelo Marco Civil da Internet (obrigação legal e legítimo interesse).</li>
        <li>Comunicações sobre a conta, como recuperação de senha e alertas de desconexão.</li>
        <li>Medir visitas ao site, quando ferramentas de análise estiverem ativas (consentimento/legítimo interesse).</li>
      </ul>

      <h2>4. Com quem compartilhamos</h2>
      <p>Apenas com fornecedores necessários para operar a plataforma, sob contrato e na medida do necessário:</p>
      <ul>
        <li>Hospedagem e banco de dados (Vercel e Prisma), que podem armazenar dados fora do Brasil, com salvaguardas adequadas.</li>
        <li>Asaas, para pagamentos.</li>
        <li>Resend, para envio de e-mails.</li>
        <li>Provedores de inteligência artificial, somente quando o cliente ativa os recursos de IA.</li>
        <li>WhatsApp/Meta, como meio de envio e recebimento das mensagens.</li>
        <li>Google Analytics e Meta, quando ativados no site, para medir visitas.</li>
        <li>Autoridades, quando exigido por lei ou ordem judicial.</li>
      </ul>
      <p>Não vendemos dados pessoais.</p>

      <h2>5. Segurança e retenção</h2>
      <p>Usamos conexão criptografada (HTTPS), senhas com hash, controle de acesso por perfil e separação dos dados por empresa. Mantemos os dados enquanto a conta estiver ativa. Após o encerramento, os dados podem ser excluídos em até 90 dias, exceto o que a lei obriga a guardar (como registros de acesso por 6 meses e dados fiscais).</p>

      <h2>6. Seus direitos</h2>
      <p>Você pode pedir confirmação de tratamento, acesso, correção, anonimização, portabilidade, eliminação, informação sobre compartilhamento e revogação de consentimento (art. 18 da LGPD). Se você é contato de uma empresa cliente, faça o pedido diretamente a ela. Nós a apoiaremos no atendimento.</p>

      <h2>7. Cookies</h2>
      <p>Usamos um cookie essencial para manter você conectado ao painel e guardamos no navegador as preferências de tema. Ferramentas de análise, quando ativas, podem usar cookies próprios.</p>

      <h2>8. Contato</h2>
      <p>Encarregado de dados (DPO) e pedidos de privacidade: {p.contact}.</p>

      <h2>9. Alterações</h2>
      <p>Esta Política pode ser atualizada. A versão vigente estará sempre nesta página.</p>
    </LegalPage>
  );
}
