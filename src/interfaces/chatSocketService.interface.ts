export interface JoinChatSessionResponse {
  ok: boolean;
  data?: { sessionId: number };
  error?: string;
}

export interface ChatMessage {
  _id: string;
  sessionId: number;
  sender: number;
  message: string;
  createdAt: string;
  updatedAt: string;
  read: boolean;
  images?: { name: string; path: string; url: string }[] | null;
  documents?: { name: string; path: string; url: string }[] | null;
  voice?: { name: string; path: string; url: string } | null;
  receiver?: number;
  roomCode?: string;
}

export interface SessionMessagePayload {
  sessionId: number;
  message: string | null; // Always include message field, null for media-only messages
  images?: { name: string; path: string; url: string }[];
  documents?: { name: string; path: string; url: string }[];
  voice?: { name: string; path: string; url: string };
}

export interface SessionMessageResponse {
  ok: boolean;
  data?: ChatMessage;
  error?: string;
}

export interface UserJoinedData {
  sessionId: number;
  userId: string;
  userName: string;
}

export interface UserLeftData {
  sessionId: number;
  userId: string;
  userName: string;
}

export interface NotificationData {
  activity: string;
  chatMessage?: ChatMessage;
}

export interface ReadMessagePayload {
  _id: string;
}

export interface ReadMessageResponse {
  ok: boolean;
  data?: ChatMessage;
  error?: string;
}

export interface UpdateMessagePayload {
  _id: string;
  message: string;
}

export interface UpdateMessageResponse {
  ok: boolean;
  data?: ChatMessage;
  error?: string;
}

export interface DeleteMessagePayload {
  _id: string;
}

export interface DeleteMessageResponse {
  ok: boolean;
  data?: ChatMessage;
  error?: string;
} 