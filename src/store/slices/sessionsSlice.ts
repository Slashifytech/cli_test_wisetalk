import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { ApiSession } from '../../interfaces/sessions.interface';

export interface SessionsState {
  upcomingSessions: ApiSession[];
  pastSessions: ApiSession[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  upcomingHasMore: boolean;
  pastHasMore: boolean;
  upcomingPage: number;
  pastPage: number;
}

const initialState: SessionsState = {
  upcomingSessions: [],
  pastSessions: [],
  loading: false,
  loadingMore: false,
  error: null,
  upcomingHasMore: true,
  pastHasMore: true,
  upcomingPage: 1,
  pastPage: 1,
};

// Helper function to deduplicate sessions by userSessionId
const deduplicateSessions = (existing: ApiSession[], newSessions: ApiSession[]): ApiSession[] => {
  const existingIds = new Set(existing.map(s => s.userSessionId));
  const uniqueNewSessions = newSessions.filter(s => !existingIds.has(s.userSessionId));
  return [...existing, ...uniqueNewSessions];
};

// Helper function to sort upcoming sessions (earliest first)
const sortUpcomingSessions = (sessions: ApiSession[]): ApiSession[] => {
  return [...sessions].sort((a, b) => {
    const dateA = new Date(a.scheduledStartsAt).getTime();
    const dateB = new Date(b.scheduledStartsAt).getTime();
    return dateA - dateB; // Ascending order (earliest first)
  });
};

// Helper function to sort past sessions (latest first)
const sortPastSessions = (sessions: ApiSession[]): ApiSession[] => {
  return [...sessions].sort((a, b) => {
    const dateA = new Date(a.scheduledStartsAt).getTime();
    const dateB = new Date(b.scheduledStartsAt).getTime();
    return dateB - dateA; // Descending order (latest first)
  });
};

const sessionsSlice = createSlice({
  name: 'sessions',
  initialState,
  reducers: {
    setUpcomingSessions: (state, action: PayloadAction<{ sessions: ApiSession[]; page: number; total: number; pageSize: number }>) => {
      if (action.payload.page === 1) {
        // First page - replace all sessions and sort
        state.upcomingSessions = sortUpcomingSessions(action.payload.sessions);
      } else {
        // Subsequent pages - deduplicate and append, then sort
        const combined = deduplicateSessions(state.upcomingSessions, action.payload.sessions);
        state.upcomingSessions = sortUpcomingSessions(combined);
      }
      state.upcomingPage = action.payload.page;
      state.upcomingHasMore = action.payload.page * action.payload.pageSize < action.payload.total;
      state.loading = false;
      state.loadingMore = false;
      state.error = null;
    },
    setPastSessions: (state, action: PayloadAction<{ sessions: ApiSession[]; page: number; total: number; pageSize: number }>) => {
      if (action.payload.page === 1) {
        // First page - replace all sessions and sort
        state.pastSessions = sortPastSessions(action.payload.sessions);
      } else {
        // Subsequent pages - deduplicate and append, then sort
        const combined = deduplicateSessions(state.pastSessions, action.payload.sessions);
        state.pastSessions = sortPastSessions(combined);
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
    clearSessions: (state) => {
      state.upcomingSessions = [];
      state.pastSessions = [];
      state.loading = false;
      state.error = null;
    },
  },
});

export const {
  setUpcomingSessions,
  setPastSessions,
  setLoading,
  setLoadingMore,
  setError,
  clearSessions,
} = sessionsSlice.actions;

export default sessionsSlice.reducer; 