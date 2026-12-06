export type Tag = { id: string; name: string; color: string };
export type Contact = {
  id: string; name: string; number: string; jid: string; avatarUrl: string | null; email: string | null;
  document: string | null; notes: string | null; erpClientId: string | null; tags: { tag: Tag }[];
};
export type Ticket = {
  id: string; protocol: string; status: 'BOT' | 'PENDING' | 'OPEN' | 'CLOSED'; unreadCount: number;
  lastMessage: string | null; lastMessageAt: string; createdAt: string; userId: string | null; queueId: string | null;
  contactId: string; connectionId: string;
  contact: Contact; queue: { id: string; name: string; color: string } | null; user: { id: string; name: string } | null;
  connection: { id: string; name: string; status: string };
};
export type Message = {
  id: string; ticketId: string; contactId: string; fromMe: boolean; fromBot: boolean; internal: boolean;
  type: string; body: string; mediaPath: string | null; mediaMime: string | null; fileName: string | null;
  ack: number; createdAt: string; user: { id: string; name: string } | null; ticket?: { protocol: string };
};
export type Queue = { id: string; name: string; color: string };
export type User = { id: string; name: string; online: boolean; active: boolean; queues: { queueId: string }[] };
