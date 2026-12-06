// SGP — API de URA (/api/ura/*). Requer token e nome do app cadastrados no SGP.
import { onlyDigits } from '@/lib/utils';
import type { ErpClient, ErpConfig, ErpContract, ErpInvoice, ErpProvider } from './types';

export class SgpProvider implements ErpProvider {
  constructor(private cfg: ErpConfig) {}

  private async call(endpoint: string, fields: Record<string, string>) {
    const body = new URLSearchParams({ token: this.cfg.token, app: String(this.cfg.extra.app ?? 'zapdesk'), ...fields });
    const res = await fetch(`${this.cfg.baseUrl.replace(/\/$/, '')}/api/ura/${endpoint}/`, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`SGP ${endpoint}: HTTP ${res.status}`);
    return res.json();
  }

  async findClient(document: string): Promise<ErpClient | null> {
    const r = await this.call('consultacliente', { cpfcnpj: onlyDigits(document) });
    const contratos = (r?.contratos ?? []) as Record<string, any>[];
    if (!contratos.length) return null;
    return {
      id: String(contratos[0].clienteId ?? contratos[0].contratoId),
      name: contratos[0].razaoSocial ?? contratos[0].clienteNome ?? '',
      document,
      contracts: contratos.map<ErpContract>((c) => ({
        id: String(c.contratoId),
        plan: c.planointernet ?? c.servicos?.[0]?.plano,
        statusLabel: c.contratoStatusDisplay ?? String(c.contratoStatus),
        blocked: /suspens|bloque/i.test(String(c.contratoStatusDisplay ?? '')),
        address: c.endereco_logradouro ? `${c.endereco_logradouro}, ${c.endereco_numero ?? ''}` : undefined,
      })),
    };
  }

  async openInvoices(client: ErpClient): Promise<ErpInvoice[]> {
    const all: ErpInvoice[] = [];
    for (const c of client.contracts) {
      const r = await this.call('fatura2via', { contrato: c.id });
      for (const f of (r?.links ?? []) as Record<string, any>[]) {
        all.push({
          id: String(f.fatura),
          contractId: c.id,
          dueDate: String(f.vencimento_atualizado ?? f.vencimento).slice(0, 10),
          amount: Number(f.valor_atualizado ?? f.valor),
          digitableLine: f.linhadigitavel,
          pixCode: f.codigopix,
          url: f.link,
        });
      }
    }
    return all.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  async trustUnlock(_client: ErpClient, contract: ErpContract) {
    const r = await this.call('liberacaopromessa', { contrato: contract.id });
    const ok = Number(r?.status) === 1;
    return { ok, message: r?.msg || (ok ? 'Liberação realizada.' : 'Não foi possível liberar.') };
  }
}
