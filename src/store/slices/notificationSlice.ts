import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { NotificationItem, NotificationState } from '../../interfaces/notification.interface';

const initialState: NotificationState = {
  notifications: [],
  unseenCount: 0,
  unreadCount: 0,
  total: 0,
  page: 1,
  pageSize: 10,
  loading: false,
  loadingMore: false,
  error: null,
};

const notificationSlice = createSlice({
  name: 'notification',
  initialState,
  reducers: {
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setLoadingMore: (state, action: PayloadAction<boolean>) => {
      state.loadingMore = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    setNotifications: (state, action: PayloadAction<{
      notifications: NotificationItem[];
      unseenCount: number;
      unreadCount: number;
      total: number;
      page: number;
      pageSize: number;
    }>) => {
      state.notifications = action.payload.notifications;
      state.unseenCount = action.payload.unseenCount;
      state.unreadCount = action.payload.unreadCount;
      state.total = action.payload.total;
      state.page = action.payload.page;
      state.pageSize = action.payload.pageSize;
      state.loading = false;
      state.loadingMore = false;
      state.error = null;
    },
    appendNotifications: (state, action: PayloadAction<{
      notifications: NotificationItem[];
      unseenCount: number;
      unreadCount: number;
      total: number;
      page: number;
      pageSize: number;
    }>) => {
      // Filter out duplicates by checking existing notificationIds
      const existingIds = new Set(state.notifications.map(n => n.notificationId));
      const newNotifications = action.payload.notifications.filter(
        n => !existingIds.has(n.notificationId)
      );
      state.notifications = [...state.notifications, ...newNotifications];
      state.unseenCount = action.payload.unseenCount;
      state.unreadCount = action.payload.unreadCount;
      state.total = action.payload.total;
      state.page = action.payload.page;
      state.pageSize = action.payload.pageSize;
      state.loadingMore = false;
      state.error = null;
    },
    markNotificationAsRead: (state, action: PayloadAction<string>) => {
      const notification = state.notifications.find(n => n.notificationId === action.payload);
      if (notification && !notification.read) {
        notification.read = true;
        state.unreadCount = Math.max(0, state.unreadCount - 1);
      }
    },
    markNotificationAsSeen: (state, action: PayloadAction<string>) => {
      const notification = state.notifications.find(n => n.notificationId === action.payload);
      if (notification && !notification.seen) {
        notification.seen = true;
        state.unseenCount = Math.max(0, state.unseenCount - 1);
      }
    },
    markAllNotificationsAsRead: (state) => {
      state.notifications = state.notifications.map(notification => ({
        ...notification,
        read: true,
        seen: true
      }));
      state.unreadCount = 0;
      state.unseenCount = 0;
    },
    addNotification: (state, action: PayloadAction<NotificationItem>) => {
      state.notifications.unshift(action.payload);
      state.total += 1;
      if (!action.payload.read) {
        state.unreadCount += 1;
      }
      if (!action.payload.seen) {
        state.unseenCount += 1;
      }
    },
    clearNotifications: (state) => {
      state.notifications = [];
      state.unseenCount = 0;
      state.unreadCount = 0;
      state.total = 0;
      state.page = 1;
      state.loading = false;
      state.error = null;
    },
  },
});

export const {
  setLoading,
  setLoadingMore,
  setError,
  setNotifications,
  appendNotifications,
  markNotificationAsRead,
  markNotificationAsSeen,
  markAllNotificationsAsRead,
  addNotification,
  clearNotifications,
} = notificationSlice.actions;

export default notificationSlice.reducer; 