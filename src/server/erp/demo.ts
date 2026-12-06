// ERP fictício para testar o chatbot sem integração real.
import type { ErpClient, ErpInvoice, ErpProvider } from './types';

export class DemoProvider implements ErpProvider {
  async findClient(document: string): Promise<ErpClient | null> {
    if (document.endsWith('00')) return null; // simula "cliente não encontrado"
    return {
      id: '1001',
      name: 'Cliente Demonstração',
      document,
      contracts: [{ id: '501', plan: 'Fibra 500 Mega', statusLabel: 'Financeiro em atraso', blocked: true, address: 'Rua das Flores, 123 - Centro' }],
    };
  }
  async openInvoices(): Promise<ErpInvoice[]> {
    const d = new Date();
    d.setDate(d.getDate() - 5);
    return [{
      id: '90001', contractId: '501', dueDate: d.toISOString().slice(0, 10), amount: 99.9,
      digitableLine: '34191.79001 01043.510047 91020.150008 1 96610000009990',
      pixCode: '00020126580014br.gov.bcb.pix0136demo-chave-pix-zapdesk5204000053039865406099.905802BR5913ZAPDESK DEMO6009SAO PAULO62070503***6304ABCD',
    }];
  }
  async trustUnlock() {
    return { ok: true, message: 'Desbloqueio de confiança liberado por 3 dias.' };
  }
}
