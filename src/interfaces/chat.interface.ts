export interface ChatMessage {
  _id: string;
  isExpert: boolean;
  firstName: string;
  lastName: string;
  message: string;
  read: boolean;
  receiver: string;
  roomCode: string;
  sender: string;
  sessionId: string;
  totalUnread: number;
  updatedAt: string;
  isOnline: boolean;
  wisetalkVerified?: boolean;
  avatar?: {
    url: string;
    path: string;
  };
  documents?: { name: string; path: string; url: string }[];
  images?: { name: string; path: string; url: string }[];
  voice?: { name: string; path: string; url: string };
}

export interface GetChatListResponse {
  getChatList: {
    page: number;
    pageSize: number;
    total: number;
    messages: ChatMessage[];
  };
}

export interface ChatItem {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  timestamp: string;
  updatedAt?: string; // Store the raw updatedAt date for sorting
  unreadCount?: number;
  isOnline?: boolean;
  isVerified?: boolean;
  isRead?: boolean;
  roomCode: string;
  sessionId: number;
  messageType?: 'text' | 'image' | 'voice' | 'document';
  mediaInfo?: {
    name: string;
    type: 'image' | 'voice' | 'document';
  };
  sender?: string; // Add sender to determine if message is from current user
  receiver?: string; // Add receiver to determine message ownership
  clientId?: number; // Client user ID in the session
  expertId?: number; // Expert user ID in the session
  otherUserId?: number; // The other user's ID (not the current user)
}

export interface ChatMessageFromSession {
  _id: string;
  message: string;
  read: boolean;
  receiver: number;
  roomCode: string;
  sender: number;
  sessionId: number;
  updatedAt: string;
  images?: { name: string; path: string; url: string }[];
  documents?: { name: string; path: string; url: string }[];
  voice?: { name: string; path: string; url: string };
}

export interface GetChatsFromSessionResponse {
  getChatsFromSession: {
    messages: ChatMessageFromSession[];
  };
}

export interface GetChatsFromSessionVariables {
  sessionId: number;
  lastMessageId?: string;
}

export interface ChatState {
  selectedChat: ChatItem | null;
  chatMessages: ChatMessageFromSession[];
  loading: boolean;
  error: string | null;
}

export interface IChatService {
  getChatList: (accessToken: string, active?: boolean, page?: number, pageSize?: number) => Promise<GetChatListResponse>;
  getChatsFromSession: (sessionId: number, accessToken: string, lastMessageId?: string) => Promise<GetChatsFromSessionResponse>;
}

const defaultExport = {
  name: 'chatInterface'
};

export default defaultExport; 