import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface MediaHandler {
    remoteStream : any;
    localStream : any;
    peerConnection: any;
}

const initialState: MediaHandler = {
    localStream : undefined,
    remoteStream : undefined,
    peerConnection : undefined
};

const mediaHandler = createSlice({
  name: 'media_handler',
  initialState,
  reducers: {
    setPeerConnection: (state, action: PayloadAction<any>) => {
      state.peerConnection = action.payload
    },
    setRemoteStream: (state, action: PayloadAction<any>) => {
      state.remoteStream = action.payload
    },
    setLocalStream: (state, action: PayloadAction<any>) => {
      state.localStream = action.payload
    },
    clearMediaStates: (state) => {
      return initialState;
    },
  },
});

export const { clearMediaStates, setRemoteStream, setLocalStream, setPeerConnection } = mediaHandler.actions;
export default mediaHandler.reducer;