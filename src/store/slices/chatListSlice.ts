import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { ChatItem } from '../../interfaces/chat.interface';

export interface ChatListState {
  activeChats: ChatItem[];
  pastChats: ChatItem[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  activeHasMore: boolean;
  pastHasMore: boolean;
  activePage: number;
  pastPage: number;
}

const initialState: ChatListState = {
  activeChats: [],
  pastChats: [],
  loading: false,
  loadingMore: false,
  error: null,
  activeHasMore: true,
  pastHasMore: true,
  activePage: 1,
  pastPage: 1,
};

// Helper function to deduplicate chats by sessionId
const deduplicateChats = (existing: ChatItem[], newChats: ChatItem[]): ChatItem[] => {
  const existingIds = new Set(existing.map(c => c.sessionId));
  const uniqueNewChats = newChats.filter(c => !existingIds.has(c.sessionId));
  return [...existing, ...uniqueNewChats];
};

// Helper function to sort active chats (most recent first based on updatedAt)
const sortActiveChats = (chats: ChatItem[]): ChatItem[] => {
  return [...chats].sort((a, b) => {
    // Sort by updatedAt date (most recent first)
    if (a.updatedAt && b.updatedAt) {
      const dateA = new Date(a.updatedAt).getTime();
      const dateB = new Date(b.updatedAt).getTime();
      return dateB - dateA; // Descending order (most recent first)
    }
    // Fallback to sessionId if updatedAt is not available
    return b.sessionId - a.sessionId;
  });
};

// Helper function to sort past chats (most recent first)
const sortPastChats = (chats: ChatItem[]): ChatItem[] => {
  return [...chats].sort((a, b) => {
    // Sort by updatedAt date (most recent first)
    if (a.updatedAt && b.updatedAt) {
      const dateA = new Date(a.updatedAt).getTime();
      const dateB = new Date(b.updatedAt).getTime();
      return dateB - dateA; // Descending order (most recent first)
    }
    // Fallback to sessionId if updatedAt is not available
    return b.sessionId - a.sessionId;
  });
};

const chatListSlice = createSlice({
  name: 'chatList',
  initialState,
  reducers: {
    setActiveChats: (state, action: PayloadAction<{ chats: ChatItem[]; page: number; total: number; pageSize: number }>) => {
      if (action.payload.page === 1) {
        // First page - replace all chats and sort
        state.activeChats = sortActiveChats(action.payload.chats);
      } else {
        // Subsequent pages - deduplicate and append, then sort
        const combined = deduplicateChats(state.activeChats, action.payload.chats);
        state.activeChats = sortActiveChats(combined);
      }
      state.activePage = action.payload.page;
      state.activeHasMore = action.payload.page * action.payload.pageSize < action.payload.total;
      state.loading = false;
      state.loadingMore = false;
      state.error = null;
    },
    setPastChats: (state, action: PayloadAction<{ chats: ChatItem[]; page: number; total: number; pageSize: number }>) => {
      if (action.payload.page === 1) {
        // First page - replace all chats and sort
        state.pastChats = sortPastChats(action.payload.chats);
      } else {
        // Subsequent pages - deduplicate and append, then sort
        const combined = deduplicateChats(state.pastChats, action.payload.chats);
        state.pastChats = sortPastChats(combined);
      }
      state.pastPage = action.payload.page;
      state.pastHasMore = action.payload.page * action.payload.pageSize < action.payload.total;
      state.loading = false;
      state.loadingMore = false;
      state.error = null;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setLoadingMore: (state, action: PayloadAction<boolean>) => {
      state.loadingMore = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
      state.loading = false;
    },
    clearChatLists: (state) => {
      state.activeChats = [];
      state.pastChats = [];
      state.loading = false;
      state.error = null;
    },
  },
});

export const {
  setActiveChats,
  setPastChats,
  setLoading,
  setLoadingMore,
  setError,
  clearChatLists,
} = chatListSlice.actions;

export default chatListSlice.reducer; 