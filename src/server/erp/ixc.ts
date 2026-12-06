// IXC Soft — API webservice v1. Token no formato "id_usuario:hash" (Configurações > Usuários > Token).
import { formatDoc } from '@/lib/utils';
import type { ErpClient, ErpConfig, ErpContract, ErpInvoice, ErpProvider } from './types';

const INTERNET_STATUS: Record<string, string> = {
  A: 'Ativo', D: 'Desativado', CM: 'Bloqueio manual', CA: 'Bloqueio automático',
  FA: 'Financeiro em atraso', AA: 'Aguardando assinatura',
};

export class IxcProvider implements ErpProvider {
  constructor(private cfg: ErpConfig) {}

  private async call(table: string, body: unknown, list = false) {
    const url = `${this.cfg.baseUrl.replace(/\/$/, '')}/webservice/v1/${table}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(this.cfg.token).toString('base64')}`,
        'Content-Type': 'application/json',
        ...(list ? { ixcsoft: 'listar' } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`IXC ${table}: HTTP ${res.status} ${text.slice(0, 200)}`);
    try { return JSON.parse(text); } catch { return text; }
  }

  private async list(table: string, qtype: string, query: string, extra: Record<string, unknown> = {}) {
    const r = await this.call(table, { qtype, query, oper: '=', page: '1', rp: '50', sortname: `${table}.id`, sortorder: 'desc', ...extra }, true);
    return (r?.registros ?? []) as Record<string, string>[];
  }

  async findClient(document: string): Promise<ErpClient | null> {
    const [c] = await this.list('cliente', 'cliente.cnpj_cpf', formatDoc(document));
    if (!c) return null;
    const contracts = await this.list('cliente_contrato', 'cliente_contrato.id_cliente', c.id);
    return {
      id: c.id,
      name: c.razao || c.fantasia,
      document: c.cnpj_cpf,
      contracts: contracts
        .filter((k) => k.status !== 'I' && k.status !== 'C')
        .map<ErpContract>((k) => ({
          id: k.id,
          plan: k.contrato,
          statusLabel: INTERNET_STATUS[k.status_internet] ?? k.status_internet,
          blocked: ['CM', 'CA', 'FA'].includes(k.status_internet),
          address: [k.endereco, k.numero, k.bairro].filter(Boolean).join(', '),
        })),
    };
  }

  async openInvoices(client: ErpClient): Promise<ErpInvoice[]> {
    const rows = await this.list('fn_areceber', 'fn_areceber.id_cliente', client.id, {
      sortname: 'fn_areceber.data_vencimento',
      sortorder: 'asc',
      grid_param: JSON.stringify([{ TB: 'fn_areceber.status', OP: '=', P: 'A' }]),
    });
    const invoices: ErpInvoice[] = rows.map((r) => ({
      id: r.id,
      contractId: r.id_contrato,
      dueDate: r.data_vencimento,
      amount: Number(r.valor_aberto || r.valor),
      digitableLine: r.linha_digitavel || undefined,
    }));
    for (const inv of invoices.slice(0, 3)) {
      try {
        const pix = await this.call('get_pix', { id_areceber: inv.id });
        inv.pixCode = pix?.pix?.qrCode?.qrcode ?? pix?.qrcode ?? pix?.pix_copia_cola ?? undefined;
      } catch { /* PIX não habilitado */ }
    }
    return invoices;
  }

  async invoicePdf(invoice: ErpInvoice) {
    const r = await this.call('get_boleto', { boletos: invoice.id, juro: 'N', multa: 'N', atualiza_boleto: 'N', tipo_boleto: 'arquivo', base64: 'S' });
    const b64 = typeof r === 'string' ? r : r?.base64 ?? r?.arquivo;
    if (!b64 || typeof b64 !== 'string') return null;
    const buf = Buffer.from(b64, 'base64');
    return buf.subarray(0, 4).toString() === '%PDF' ? buf : null;
  }

  async trustUnlock(_client: ErpClient, contract: ErpContract) {
    const r = await this.call('desbloqueio_confianca', { id: contract.id });
    const ok = r?.tipo === 'sucesso';
    return { ok, message: r?.mensagem || (ok ? 'Desbloqueio realizado.' : 'Não foi possível desbloquear.') };
  }
}
