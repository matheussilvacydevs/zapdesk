import type { Metadata } from 'next';
import { LegalPage, legalParty } from '@/components/site/legal';
import { getPlatform } from '@/server/platform';

export const metadata: Metadata = { title: 'Termos de Uso', robots: { index: true, follow: true } };
export const dynamic = 'force-dynamic';

export default async function TermosPage() {
  const p = await legalParty();
  const { billing } = await getPlatform();
  return (
    <LegalPage title="Termos de Uso" updated="06/12/2026">
      <p>Estes Termos regulam o uso do <b>ZapDesk</b>, plataforma de atendimento via WhatsApp oferecida por {p.who} (&quot;ZapDesk&quot;, &quot;nós&quot;). Ao criar uma conta ou usar a plataforma, a empresa contratante (&quot;Cliente&quot;) e seus usuários concordam com estes Termos e com a <a href="/privacidade" className="text-emerald-700 underline">Política de Privacidade</a>.</p>

      <h2>1. O serviço</h2>
      <p>O ZapDesk permite que o Cliente conecte números de WhatsApp e atenda seus próprios clientes (&quot;Contatos&quot;) com vários atendentes, chatbot, inteligência artificial, integrações com sistemas de gestão e quadros Kanban, conforme o plano contratado.</p>

      <h2>2. Conta e usuários</h2>
      <ul>
        <li>O Cliente deve fornecer dados verdadeiros e mantê-los atualizados.</li>
        <li>O Cliente é responsável pelos usuários que cadastra, pelas permissões que concede e pela guarda das senhas.</li>
        <li>Podemos recusar ou encerrar cadastros com dados falsos ou uso indevido.</li>
      </ul>

      <h2>3. Planos, pagamento e cancelamento</h2>
      <ul>
        <li>Os planos são mensais e cobrados de forma recorrente por meio do Asaas (Pix, boleto ou cartão). Os valores vigentes estão no site.</li>
        {billing.trialDays > 0 && <li>Novas contas podem ter {billing.trialDays} dias de teste grátis. Ao fim do teste, o uso continua mediante pagamento.</li>}
        <li>Em caso de atraso, o acesso pode ser suspenso após {billing.graceDays} dia(s) do vencimento e é liberado automaticamente após a confirmação do pagamento. Os dados ficam preservados durante a suspensão.</li>
        <li>O Cliente pode cancelar a qualquer momento pelo painel. O acesso permanece até o fim do período já pago. Não há reembolso de períodos parciais, salvo quando exigido por lei.</li>
        <li>Podemos reajustar preços mediante aviso prévio de 30 dias.</li>
      </ul>

      <h2>4. Uso do WhatsApp</h2>
      <ul>
        <li>O ZapDesk conecta-se ao WhatsApp pelo mesmo mecanismo do WhatsApp Web. <b>O ZapDesk não é afiliado, patrocinado ou endossado pelo WhatsApp ou pela Meta.</b></li>
        <li>O Cliente deve cumprir os Termos de Serviço e as políticas do WhatsApp. É proibido enviar spam, mensagens em massa não solicitadas ou conteúdo ilegal.</li>
        <li>O WhatsApp pode restringir ou banir números a seu critério. Não nos responsabilizamos por bloqueios decorrentes do uso feito pelo Cliente. Recomendamos usar um número dedicado ao atendimento.</li>
      </ul>

      <h2>5. Uso aceitável</h2>
      <p>É proibido usar o ZapDesk para atividades ilegais, fraudes, golpes, assédio, discriminação, envio de malware, violação de direitos de terceiros ou para tentar acessar dados de outros clientes ou comprometer a segurança da plataforma.</p>

      <h2>6. Dados e conteúdo</h2>
      <ul>
        <li>As conversas, contatos e demais dados inseridos pertencem ao Cliente. Em relação aos dados pessoais dos Contatos, o Cliente é o <b>controlador</b> e o ZapDesk atua como <b>operador</b>, tratando-os apenas para prestar o serviço, nos termos da LGPD (Lei 13.709/2018).</li>
        <li>O Cliente declara ter base legal para tratar os dados dos seus Contatos e para atendê-los pelo WhatsApp.</li>
        <li>Recursos de inteligência artificial, quando ativados pelo Cliente, enviam trechos das conversas a provedores de IA para gerar respostas.</li>
        <li>Após o encerramento da conta, os dados podem ser excluídos depois de 90 dias. O Cliente pode exportar relatórios antes disso.</li>
      </ul>

      <h2>7. Disponibilidade e suporte</h2>
      <p>Empregamos esforços razoáveis para manter a plataforma disponível, mas não garantimos funcionamento ininterrupto. Manutenções, falhas de terceiros (hospedagem, WhatsApp, provedores de internet, Asaas) e casos fortuitos podem causar indisponibilidade.</p>

      <h2>8. Limitação de responsabilidade</h2>
      <p>Na máxima extensão permitida em lei, o ZapDesk não responde por lucros cessantes, perda de negócios ou danos indiretos. A responsabilidade total fica limitada ao valor pago pelo Cliente nos 3 meses anteriores ao evento.</p>

      <h2>9. Alterações</h2>
      <p>Podemos atualizar estes Termos. Mudanças relevantes serão avisadas pelo painel ou por e-mail. O uso continuado após o aviso significa concordância.</p>

      <h2>10. Contato e foro</h2>
      <p>Dúvidas: {p.contact}. Fica eleito o foro do domicílio do Cliente quando consumidor; nos demais casos, o foro da sede do ZapDesk.</p>
    </LegalPage>
  );
}
