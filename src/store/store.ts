import { configureStore } from '@reduxjs/toolkit';
import { tokenManager } from '../services/tokenManager.service';
import authReducer from './slices/authSlice';
import availabilityReducer from './slices/availabilitySlice';
import bookingReducer from './slices/bookingSlice';
import chatListReducer from './slices/chatListSlice';
import chatReducer from './slices/chatSlice';
import notificationReducer from './slices/notificationSlice';
import reconnectionReducer from './slices/reconnectionSlice';
import sessionReducer from './slices/sessionSlice';
import sessionsReducer from './slices/sessionsSlice';
import userReducer from './slices/userSlice';
import withdrawalReducer from './slices/withdrawalSlice';

const store = configureStore({
  reducer: {
    auth: authReducer,
    user: userReducer,
    availability: availabilityReducer,
    booking: bookingReducer,
    chat: chatReducer,
    chatList: chatListReducer,
    reconnectionHandler : reconnectionReducer,
    notification: notificationReducer,
    sessions: sessionsReducer,
    session: sessionReducer,
    withdrawal: withdrawalReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Initialize token manager with Redux store
tokenManager.setReduxStore(store);

export default store; 