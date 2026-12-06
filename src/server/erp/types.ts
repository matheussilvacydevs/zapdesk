export type ErpContract = {
  id: string;
  plan?: string;
  statusLabel: string;
  blocked: boolean;
  address?: string;
};

export type ErpClient = { id: string; name: string; document: string; contracts: ErpContract[] };

export type ErpInvoice = {
  id: string;
  contractId?: string;
  dueDate: string; // YYYY-MM-DD
  amount: number;
  digitableLine?: string;
  pixCode?: string;
  url?: string;
};

export interface ErpProvider {
  findClient(document: string): Promise<ErpClient | null>;
  openInvoices(client: ErpClient): Promise<ErpInvoice[]>;
  /** PDF do boleto, quando o ERP fornece */
  invoicePdf?(invoice: ErpInvoice): Promise<Buffer | null>;
  trustUnlock(client: ErpClient, contract: ErpContract): Promise<{ ok: boolean; message: string }>;
}

export type ErpConfig = { type: 'IXC' | 'SGP' | 'DEMO'; baseUrl: string; token: string; extra: Record<string, unknown> };
