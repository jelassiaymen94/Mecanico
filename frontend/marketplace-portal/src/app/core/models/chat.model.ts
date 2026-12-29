export interface Conversation {
  id: number;
  listingId: number;
  listingTitle: string;
  sellerId: string;
  buyerId: string;
  lastMessage: string | null;
  lastMessageAt: string;
  createdAt: string;
}

export interface ChatMessage {
  id: number;
  conversationId: number;
  senderId: string;
  content: string;
  sentAt: string;
}

export interface ChatMessagePage {
  content: ChatMessage[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export type ChatSocketStatus = 'connecting' | 'open' | 'closed';

/** JSON frame accepted by the server on the raw WebSocket (/ws/chat). */
export interface ChatOutboundFrame {
  conversationId: number;
  senderId: string;
  content: string;
}

/** JSON error frame sent back by ChatWebSocketHandler on invalid frames. */
export interface ChatErrorFrame {
  type: 'error';
  message: string;
}
