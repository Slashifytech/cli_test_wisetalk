import { SessionMetaData, SessionSliceData } from '../../interfaces/sessions.interface';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';

const initialState: SessionSliceData = {
    sessions : [],
    currentSession : undefined
};

const sessionSlice = createSlice({
  name: 'sessions',
  initialState,
  reducers: {
    setSessionData: (state, action: PayloadAction<SessionMetaData[]>) => {
      state.sessions = action.payload
    },
    setCurrentSession: (state, action: PayloadAction<SessionMetaData>) => {
      // Only update if the session is actually different to prevent unnecessary re-renders
      const newSession = action.payload;
      const currentSession = state.currentSession;
      
      // Compare by sessionId to avoid duplicate updates
      if (!currentSession || currentSession.sessionId !== newSession.sessionId) {
        state.currentSession = newSession;
      }
    },
    clearCurrentSession: (state) => {
      state.currentSession = undefined
    },
    clearSessionData: () => {
      return initialState;
    },
  },
});

export const { setSessionData, setCurrentSession, clearCurrentSession, clearSessionData } = sessionSlice.actions;
export default sessionSlice.reducer; 