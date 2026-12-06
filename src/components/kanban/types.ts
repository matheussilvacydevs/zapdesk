export type BoardColumn = { id: string; name: string; color: string };
export type BoardSummary = { id: string; name: string; columns: BoardColumn[] };
export type KCard = {
  id: string; boardId: string; columnId: string; title: string; value: number; dueDate: string | null; notes: string;
  position: number; updatedAt: string; contactId: string | null; assigneeId: string | null;
  contact: { id: string; name: string; number: string; avatarUrl: string | null; tickets: { id: string }[] } | null;
  assignee: { id: string; name: string } | null;
};
export type Board = BoardSummary & { cards: KCard[] };
export type UserLite = { id: string; name: string; active: boolean };

export const COLUMN_COLORS = ['#64748b', '#0ea5e9', '#2563eb', '#8b5cf6', '#db2777', '#dc2626', '#f59e0b', '#16a34a', '#0d9488'];
export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v % 1 ? 2 : 0 });
export const brlShort = (v: number) => (v >= 1e6 ? `R$ ${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : v >= 1e4 ? `R$ ${(v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : brl(v));
