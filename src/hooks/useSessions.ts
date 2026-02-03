import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getSessionsService } from '../services';
import { setError, setLoading, setLoadingMore, setPastSessions, setUpcomingSessions } from '../store/slices/sessionsSlice';
import { RootState } from '../store/store';
import logger from '../utils/logger';

export const useSessions = () => {
  const dispatch = useDispatch();
  const sessionsState = useSelector((state: RootState) => state.sessions);
  const { accessToken } = useSelector((state: RootState) => state.auth);
  const sessionsService = getSessionsService();
  // Use larger pageSize for initial load to get more video sessions (same as homepage)
  // This ensures we get enough video sessions even if most sessions are text/chat
  const pageSize = 20;

  const fetchUpcomingSessions = useCallback(async (isLoadMore = false, silent = false) => {
    if (!accessToken) {
      logger.warn('No access token available for fetching upcoming sessions - skipping fetch', {
        component: 'hooks.useSessions',
        action: 'fetchUpcomingSessions'
      });
      return;
    }

    try {
      if (!silent) {
        if (isLoadMore) {
          logger.log('Loading more upcoming sessions', {
            component: 'hooks.useSessions',
            action: 'fetchUpcomingSessions',
            isLoadMore: true
          });
          dispatch(setLoadingMore(true));
        } else {
          logger.log('Loading upcoming sessions', {
            component: 'hooks.useSessions',
            action: 'fetchUpcomingSessions',
            isLoadMore: false
          });
          dispatch(setLoading(true));
        }
      } else {
        logger.log('Silently refreshing upcoming sessions', {
          component: 'hooks.useSessions',
          action: 'fetchUpcomingSessions',
          silent: true
        });
      }
      dispatch(setError(null));
      
      const page = isLoadMore ? sessionsState.upcomingPage + 1 : 1;
      logger.debug('Fetching upcoming sessions page', {
        component: 'hooks.useSessions',
        action: 'fetchUpcomingSessions',
        page
      });
      
      const response = await sessionsService.getAllUserSessions(accessToken, true, page, pageSize);
      logger.log('Received upcoming sessions', {
        component: 'hooks.useSessions',
        action: 'fetchUpcomingSessions',
        sessionsCount: response.getAllUserSessions.sessions.length,
        page,
        total: response.getAllUserSessions.total
      });
      
      dispatch(setUpcomingSessions({
        sessions: response.getAllUserSessions.sessions,
        page: response.getAllUserSessions.page,
        total: response.getAllUserSessions.total,
        pageSize: response.getAllUserSessions.pageSize
      }));
    } catch (error) {
      logger.error('Error fetching upcoming sessions', {
        component: 'hooks.useSessions',
        action: 'fetchUpcomingSessions',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch upcoming sessions';
      dispatch(setError(errorMessage));
    } finally {
      dispatch(setLoading(false));
      dispatch(setLoadingMore(false));
    }
  }, [dispatch, accessToken, sessionsService, sessionsState.upcomingPage]);

  const fetchPastSessions = useCallback(async (isLoadMore = false, silent = false) => {
    if (!accessToken) {
      logger.warn('No access token available for fetching past sessions - skipping fetch', {
        component: 'hooks.useSessions',
        action: 'fetchPastSessions'
      });
      return;
    }

    try {
      if (!silent) {
        if (isLoadMore) {
          logger.log('Loading more past sessions', {
            component: 'hooks.useSessions',
            action: 'fetchPastSessions',
            isLoadMore: true
          });
          dispatch(setLoadingMore(true));
        } else {
          logger.log('Loading past sessions', {
            component: 'hooks.useSessions',
            action: 'fetchPastSessions',
            isLoadMore: false
          });
          dispatch(setLoading(true));
        }
      } else {
        logger.log('Silently refreshing past sessions', {
          component: 'hooks.useSessions',
          action: 'fetchPastSessions',
          silent: true
        });
      }
      dispatch(setError(null));
      
      const page = isLoadMore ? sessionsState.pastPage + 1 : 1;
      logger.debug('Fetching past sessions page', {
        component: 'hooks.useSessions',
        action: 'fetchPastSessions',
        page
      });
      
      const response = await sessionsService.getAllUserSessions(accessToken, false, page, pageSize);
      logger.log('Received past sessions', {
        component: 'hooks.useSessions',
        action: 'fetchPastSessions',
        sessionsCount: response.getAllUserSessions.sessions.length,
        page,
        total: response.getAllUserSessions.total
      });
      
      dispatch(setPastSessions({
        sessions: response.getAllUserSessions.sessions,
        page: response.getAllUserSessions.page,
        total: response.getAllUserSessions.total,
        pageSize: response.getAllUserSessions.pageSize
      }));
    } catch (error) {
      logger.error('Error fetching past sessions', {
        component: 'hooks.useSessions',
        action: 'fetchPastSessions',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch past sessions';
      dispatch(setError(errorMessage));
    } finally {
      dispatch(setLoading(false));
      dispatch(setLoadingMore(false));
    }
  }, [dispatch, accessToken, sessionsService, sessionsState.pastPage]);

  return {
    // State
    upcomingSessions: sessionsState.upcomingSessions,
    pastSessions: sessionsState.pastSessions,
    loading: sessionsState.loading,
    loadingMore: sessionsState.loadingMore,
    error: sessionsState.error,
    upcomingHasMore: sessionsState.upcomingHasMore,
    pastHasMore: sessionsState.pastHasMore,
    
    // Actions
    fetchUpcomingSessions,
    fetchPastSessions,
  };
}; 