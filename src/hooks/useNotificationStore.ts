import { useCallback, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { NotificationItem } from '../interfaces/notification.interface';
import { getNotificationService } from '../services';
import {
  addNotification,
  appendNotifications,
  clearNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  markNotificationAsSeen,
  setError,
  setLoading,
  setLoadingMore,
  setNotifications,
} from '../store/slices/notificationSlice';
import { RootState } from '../store/store';
import logger from '../utils/logger';

export const useNotificationStore = () => {
  const dispatch = useDispatch();
  const notificationState = useSelector((state: RootState) => state.notification);
  const { accessToken } = useSelector((state: RootState) => state.auth);
  const notificationService = getNotificationService();
  
  // Add refs to prevent excessive fetching
  const lastFetchTime = useRef<number>(0);
  const isFetching = useRef<boolean>(false);
  const fetchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const fetchNotifications = useCallback(async (force: boolean = false, isLoadMore: boolean = false) => {
    const now = Date.now();
    const timeSinceLastFetch = now - lastFetchTime.current;
    const minFetchInterval = 10000; // 10 seconds minimum between fetches
    
    // Prevent excessive fetching (only for initial loads, not load more)
    if (!force && !isLoadMore && (isFetching.current || timeSinceLastFetch < minFetchInterval)) {
      logger.debug('Skipping notification fetch - too soon or already fetching', {
        component: 'hooks.useNotificationStore',
        action: 'fetchNotifications',
        timeSinceLastFetch,
        isFetching: isFetching.current
      });
      return;
    }
    
    if (!accessToken) {
      logger.warn('No access token available for fetching notifications - skipping fetch', {
        component: 'hooks.useNotificationStore',
        action: 'fetchNotifications'
      });
      return;
    }

    try {
      isFetching.current = true;
      if (isLoadMore) {
        dispatch(setLoadingMore(true));
      } else {
        dispatch(setLoading(true));
      }
      dispatch(setError(null));
      
      const currentPage = notificationState.page;
      const pageSize = notificationState.pageSize;
      const page = isLoadMore ? currentPage + 1 : 1;
      
      logger.log('Fetching notifications', {
        component: 'hooks.useNotificationStore',
        action: 'fetchNotifications',
        page,
        pageSize,
        isLoadMore
      });
      const response = await notificationService.getNotifications(accessToken, page, pageSize);
      
      if (isLoadMore) {
        dispatch(appendNotifications(response));
      } else {
        dispatch(setNotifications(response));
      }
      lastFetchTime.current = now;
      logger.log('Notifications fetched successfully', {
        component: 'hooks.useNotificationStore',
        action: 'fetchNotifications',
        notificationsCount: response.notifications.length,
        total: response.total,
        page: response.page
      });
    } catch (error) {
      logger.error('Error fetching notifications', {
        component: 'hooks.useNotificationStore',
        action: 'fetchNotifications',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch notifications';
      dispatch(setError(errorMessage));
    } finally {
      if (isLoadMore) {
        dispatch(setLoadingMore(false));
      } else {
        dispatch(setLoading(false));
      }
      isFetching.current = false;
    }
  }, [dispatch, notificationService, accessToken, notificationState.page, notificationState.pageSize]);

  const markAsRead = useCallback(async (notificationId: string) => {
    if (!accessToken) {
      logger.warn('No access token available for marking notification as read - skipping', {
        component: 'hooks.useNotificationStore',
        action: 'markAsRead',
        notificationId
      });
      return;
    }

    try {
      await notificationService.markNotificationAsRead(parseInt(notificationId), accessToken, false);
      dispatch(markNotificationAsRead(notificationId));
    } catch (error) {
      logger.error('Error marking notification as read', {
        component: 'hooks.useNotificationStore',
        action: 'markAsRead',
        notificationId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  }, [dispatch, accessToken, notificationService]);

  const markAsSeen = useCallback(async (notificationId: string) => {
    if (!accessToken) {
      logger.warn('No access token available for marking notification as seen - skipping', {
        component: 'hooks.useNotificationStore',
        action: 'markAsSeen',
        notificationId
      });
      return;
    }

    try {
      await notificationService.markNotificationAsSeen(parseInt(notificationId), accessToken);
      dispatch(markNotificationAsSeen(notificationId));
    } catch (error) {
      logger.error('Error marking notification as seen', {
        component: 'hooks.useNotificationStore',
        action: 'markAsSeen',
        notificationId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  }, [dispatch, accessToken, notificationService]);

  const markAllAsRead = useCallback(async () => {
    if (!accessToken) {
      logger.warn('No access token available for marking all notifications as read - skipping', {
        component: 'hooks.useNotificationStore',
        action: 'markAllAsRead'
      });
      return;
    }

    try {
      // Get the last notification ID (most recent notification)
      const lastNotification = notificationState.notifications[0]; // Assuming notifications are sorted by date, newest first
      if (!lastNotification) {
        logger.warn('No notifications available to mark as read', {
          component: 'hooks.useNotificationStore',
          action: 'markAllAsRead'
        });
        return;
      }

      logger.log('Marking all notifications as read', {
        component: 'hooks.useNotificationStore',
        action: 'markAllAsRead',
        notificationId: lastNotification.notificationId
      });
      
      // Call the API with markAllPastNotificationsAsRead = true
      await notificationService.markNotificationAsRead(parseInt(lastNotification.notificationId), accessToken, true);
      
      // Update the local state
      dispatch(markAllNotificationsAsRead());
      
      // Refresh the notifications to get updated data from server
      await fetchNotifications(true); // Force refresh
    } catch (error) {
      logger.error('Error marking all notifications as read', {
        component: 'hooks.useNotificationStore',
        action: 'markAllAsRead',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  }, [dispatch, accessToken, notificationService, notificationState.notifications, fetchNotifications]);

  const addNewNotification = useCallback((notification: NotificationItem) => {
    dispatch(addNotification(notification));
  }, [dispatch]);

  const clearAllNotifications = useCallback(() => {
    dispatch(clearNotifications());
  }, [dispatch]);

  // Calculate hasMore based on current state
  const hasMore = notificationState.page * notificationState.pageSize < notificationState.total;

  return {
    // State
    notifications: notificationState.notifications,
    unseenCount: notificationState.unseenCount,
    unreadCount: notificationState.unreadCount,
    total: notificationState.total,
    loading: notificationState.loading,
    loadingMore: notificationState.loadingMore,
    hasMore,
    error: notificationState.error,
    
    // Actions
    fetchNotifications,
    markAsRead,
    markAsSeen,
    markAllAsRead,
    addNewNotification,
    clearAllNotifications,
  };
}; 