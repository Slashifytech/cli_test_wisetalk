import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface ReconnectionHandler {
    isSocketReconnected : boolean;
    isMediaReconnected : boolean;
    hasConnectedOnce?: boolean;
    isCallActive?: boolean;
}

const initialState: ReconnectionHandler = {
    isMediaReconnected : false,
    isSocketReconnected : false,
    hasConnectedOnce: false,
    isCallActive: false
};

const reconnectionSlice = createSlice({
  name: 'reconnection_handler',
  initialState,
  reducers: {
    setReconnectionState: (state, action: PayloadAction<ReconnectionHandler>) => {
      return { ...state, ...action.payload };
    },
    setReconnectionStateForMedia: (state, action: PayloadAction<boolean>) => {
      state.isMediaReconnected = action.payload;
    },
    setReconnectionStateForSocket: (state, action: PayloadAction<boolean>) => {
      state.isSocketReconnected = action.payload
    },
    setCallState: (state, action: PayloadAction<boolean>) => {
      state.isCallActive = action.payload;
    },
    clearReconnectionState: (state) => {
      return initialState;
    },
  },
});

export const { setReconnectionState, clearReconnectionState, setReconnectionStateForMedia, setReconnectionStateForSocket, setCallState } = reconnectionSlice.actions;
export default reconnectionSlice.reducer; 