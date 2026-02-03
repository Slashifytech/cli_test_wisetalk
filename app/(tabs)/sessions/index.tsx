import { setCurrentSession } from '../../../src/store/slices/sessionSlice';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import { jwtDecode } from 'jwt-decode';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, FlatList, Platform, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { SessionCard } from '../../../src/components/ui/cards/SessionCard';
import BookSessionModal from '../../../src/components/ui/modal/BookSessionModal';
import { SessionCardSkeleton } from '../../../src/components/ui/skeleton';
import { COLORS } from '../../../src/constants/Colors';
import { useSessions } from '../../../src/hooks/useSessions';
import { useToken } from '../../../src/hooks/useToken';
import { ApiSession, SessionMetaData } from '../../../src/interfaces/sessions.interface';
import { getProfileService } from '../../../src/services';
import { setSelectedExpert, setSessionType } from '../../../src/store/slices/bookingSlice';
import logger from '../../../src/utils/logger';

// Use the common SessionMetaData interface from sessions.interface.ts


const SessionsPage = () => {
  const route = useRoute();
  const navigation = useNavigation();
  // Get tab param from route params if available
  const tabParam = (route.params as any)?.tab;
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');
  const [decodedTokenData, setDecodedTokenData] = useState<any>();
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [expertRates, setExpertRates] = useState<{ videoRate?: number; chatRate?: number }>({});
  const [currentExpertData, setCurrentExpertData] = useState<any>(null);
  const [hasAttemptedFetch, setHasAttemptedFetch] = useState<{ upcoming: boolean; past: boolean }>({ upcoming: false, past: false });
  const [initialDataLoaded, setInitialDataLoaded] = useState(false);
  const [lastReloadTime, setLastReloadTime] = useState(0);
  const [isReloading, setIsReloading] = useState(false);
  const [isFirstFocus, setIsFirstFocus] = useState(true);
  const [hasUserScrolled, setHasUserScrolled] = useState(false);
  const clearingTabParamRef = useRef(false);

  // Use centralized token management
  const { accessToken, validateAccessToken, isLoading: tokenLoading } = useToken();
  const dispatch = useDispatch();

  const profileService = getProfileService();

  const {
    upcomingSessions,
    pastSessions,
    loading: sessionsLoading,
    loadingMore,
    error,
    upcomingHasMore,
    pastHasMore,
    fetchUpcomingSessions,
    fetchPastSessions
  } = useSessions();

  // Set active tab based on query parameter, always default to 'upcoming' if no param
  // Also clear tab param from URL if it's not explicitly 'past' to ensure clean state
  useEffect(() => {
    if (tabParam === 'past') {
      setActiveTab('past');
      clearingTabParamRef.current = false; // Reset flag when explicitly on 'past'
    } else {
      // Always default to 'upcoming' when no param or invalid value
      setActiveTab('upcoming');
      
      // Clear tab param from URL if it exists but is not 'past' (e.g., 'upcoming' or invalid)
      // This ensures clean URL state when navigating without explicit tab param
      // Use ref to prevent infinite loops
      if (tabParam !== undefined && tabParam !== 'past' && !clearingTabParamRef.current) {
        clearingTabParamRef.current = true;
        // Use replace to clear the param without adding to navigation history
        // Tab param cleared - no navigation needed in React Navigation
        // Reset flag after a short delay
        setTimeout(() => {
          clearingTabParamRef.current = false;
        }, 100);
      }
    }
  }, [tabParam]);

  // Function to fetch user details and rates for booking modal
  const fetchUserDetailsForBooking = async (sessionData: SessionMetaData) => {
    if (!accessToken || !decodedTokenData?.id) {
      logger.error('No access token or user ID found', {
        component: 'Sessions.index',
        action: 'fetchUserDetailsForBooking',
        hasAccessToken: !!accessToken,
        hasUserId: !!decodedTokenData?.id,
        sessionId: sessionData.sessionId
      });
      return;
    }

    setLoading(true);
    try {
      const currentUserId = decodedTokenData.id;

      // Determine which user to fetch details for (the one who is NOT the current user)
      let targetUserId: number;
      let isCurrentUserClient: boolean;

      if (currentUserId === sessionData.clientId) {
        // Current user is the client, so fetch expert details
        targetUserId = sessionData.expertId;
        isCurrentUserClient = true;
        logger.log('Current user is CLIENT, fetching EXPERT details', {
          component: 'Sessions.index',
          action: 'fetchUserDetailsForBooking',
          currentUserId,
          targetUserId,
          isCurrentUserClient: true
        });
      } else if (currentUserId === sessionData.expertId) {
        // Current user is the expert, so fetch client details
        targetUserId = sessionData.clientId;
        isCurrentUserClient = false;
        logger.log('Current user is EXPERT, fetching CLIENT details', {
          component: 'Sessions.index',
          action: 'fetchUserDetailsForBooking',
          currentUserId,
          targetUserId,
          isCurrentUserClient: false
        });
      } else {
        logger.error('Current user ID does not match either client or expert ID', {
          component: 'Sessions.index',
          action: 'fetchUserDetailsForBooking',
          currentUserId,
          clientId: sessionData.clientId,
          expertId: sessionData.expertId,
          sessionId: sessionData.sessionId
        });
        return;
      }

      const userDetails = await profileService.getUserDetails(targetUserId, accessToken);

      if (userDetails?.getUserDetails) {
        const details = userDetails.getUserDetails;
        const rates = {
          videoRate: details.videoRate || 300,
          chatRate: details.chatRate || 300
        };

        logger.log('User rates fetched', {
          component: 'Sessions.index',
          action: 'fetchUserDetailsForBooking',
          targetUserId,
          rates
        });
        setExpertRates(rates);

        // Store complete user data for Redux store
        const userData = {
          id: String(targetUserId),
          name: `${details.firstName} ${details.lastName}`.trim(),
          avatar: details.profilePicture?.url || sessionData.avatar,
          rating: details.totalReviews || sessionData.rating,
          designation: details.designation || 'Expert',
          location: `${details.city || ''}${details.state ? ', ' + details.state : ''}` || 'India',
          expertise: details.expertise || [],
          wisetalkVerified: !!details.wisetalkVerified,
          videoRate: rates.videoRate,
          chatRate: rates.chatRate,
        };

        logger.debug('Storing user data for modal', {
          component: 'Sessions.index',
          action: 'fetchUserDetailsForBooking',
          targetUserId,
          userName: userData.name
        });
        setCurrentExpertData(userData);

        // Open the modal with the fetched rates
        setModalVisible(true);
      } else {
        logger.error('Failed to fetch user details', {
          component: 'Sessions.index',
          action: 'fetchUserDetailsForBooking',
          targetUserId,
          sessionId: sessionData.sessionId
        });
        // Fallback to default rates with session data
        setExpertRates({ videoRate: 300, chatRate: 300 });
        const fallbackData = {
          id: String(targetUserId),
          name: sessionData.name,
          avatar: sessionData.avatar,
          rating: sessionData.rating,
          designation: 'Expert',
          location: 'India',
          expertise: [],
          wisetalkVerified: true,
          videoRate: 300,
          chatRate: 300,
        };
        setCurrentExpertData(fallbackData);
        setModalVisible(true);
      }
    } catch (error) {
      logger.error('Error fetching user details', {
        component: 'Sessions.index',
        action: 'fetchUserDetailsForBooking',
        sessionId: sessionData.sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      // Fallback to default rates
      setExpertRates({ videoRate: 300, chatRate: 300 });
      setModalVisible(true);
    } finally {
      setLoading(false);
    }
  };

  const joinCall = (session: any) => {
    dispatch(setCurrentSession(session));
  }

  const formatChatDateRange = (startTime: string, endTime: string): string => {
    const start = new Date(startTime);
    const end = new Date(endTime);

    const formatDateOnly = (date: Date): string => {
      return date.toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    };

    return `${formatDateOnly(start)} - ${formatDateOnly(end)}`;
  };
  const STATIC_AVATAR = 'https://randomuser.me/api/portraits/men/1.jpg';

  const createFullSessionObject = (apiSession: ApiSession) => {
    const isUpcoming = apiSession.status.toLowerCase() === 'upcoming';
    const isChatSession = apiSession.sessionType.toLowerCase() === 'text';

    return {
      id: apiSession.userSessionId.toString(),
      name: `${apiSession.firstName} ${apiSession.lastName}`,
      avatar: apiSession.avatar?.url || STATIC_AVATAR,
      date: isChatSession
        ? formatChatDateRange(apiSession.scheduledStartsAt, apiSession.scheduledEndsAt)
        : formatDate(apiSession.scheduledStartsAt),
      time: isChatSession
        ? 'Chat session (3 days)'
        : formatTime(apiSession.scheduledStartsAt, apiSession.scheduledEndsAt),
      type: 'Video Call',
      sessionId: apiSession.userSessionId.toString(),
      rating: 4.8,
      status: isUpcoming ? 'upcoming' : 'past',
      myId: apiSession.clientId,
      otherUserId: apiSession.expertId,
      clientId: apiSession.clientId,
      expertId: apiSession.expertId,
    };
  };

  // Modal handlers for video and chat booking
  const handleVideoBooking = () => {
    if (!currentExpertData) return;

    // Store expert data in Redux store for downstream pages
    dispatch(setSelectedExpert(currentExpertData));
    dispatch(setSessionType('video'));
    setModalVisible(false);
    navigation.navigate('BookSlot');
  };

  const handleChatBooking = () => {
    if (!currentExpertData) return;

    // Store expert data in Redux store for downstream pages
    dispatch(setSelectedExpert(currentExpertData));
    dispatch(setSessionType('chat'));
    setModalVisible(false);
    navigation.navigate('BookSessionChat');
  };

  const handleCloseModal = () => {
    setModalVisible(false);
    setCurrentExpertData(null);
    setExpertRates({});
  };

  // Get sessions based on active tab
  const sessions = activeTab === 'upcoming' ? upcomingSessions : pastSessions;
  const hasMore = activeTab === 'upcoming' ? upcomingHasMore : pastHasMore;

  // Initialize data only when token is loaded
  useEffect(() => {
    const initializeData = async () => {
      // Skip if token is still loading
      if (tokenLoading) {
        logger.debug('Token still loading, skipping initialization', {
          component: 'Sessions.index',
          action: 'initializeData',
          tokenLoading: true
        });
        return;
      }

      // Skip if no access token
      if (!accessToken) {
        logger.debug('No access token available, skipping initialization', {
          component: 'Sessions.index',
          action: 'initializeData',
          hasAccessToken: false
        });
        return;
      }

      try {
        logger.log('Initializing sessions data', {
          component: 'Sessions.index',
          action: 'initializeData',
          hasAccessToken: true
        });
        const decoded: { exp: number; email?: string; id?: number } = jwtDecode(accessToken);
        setDecodedTokenData(decoded);
        logger.log('Sessions data initialized successfully', {
          component: 'Sessions.index',
          action: 'initializeData',
          userId: decoded.id
        });
      } catch (err) {
        logger.error('Error initializing data', {
          component: 'Sessions.index',
          action: 'initializeData',
          error: err instanceof Error ? err.message : String(err),
          errorStack: err instanceof Error ? err.stack : undefined
        });
      }
    };

    initializeData();
  }, [tokenLoading, accessToken]);

  useEffect(() => {
    // Skip if token is still loading
    if (tokenLoading) {
      logger.debug('Token still loading, skipping session fetch', {
        component: 'Sessions.index',
        action: 'fetchSessions',
        tokenLoading: true
      });
      return;
    }

    // Skip if no access token
    if (!accessToken) {
      logger.debug('No access token available, skipping session fetch', {
        component: 'Sessions.index',
        action: 'fetchSessions',
        hasAccessToken: false
      });
      return;
    }

    // Fetch sessions based on active tab
    const currentTabAttempted = activeTab === 'upcoming' ? hasAttemptedFetch.upcoming : hasAttemptedFetch.past;
    const currentTabHasData = activeTab === 'upcoming' ? upcomingSessions.length > 0 : pastSessions.length > 0;
    
    // Fetch if:
    // 1. We haven't attempted fetch for this tab yet, OR
    // 2. Tab changed and no data exists (even if attempted before - handles navigation back to page)
    // AND not currently loading
    const shouldFetch = (!currentTabAttempted || !currentTabHasData) && !sessionsLoading;
    
    if (shouldFetch) {
      const fetchData = async () => {
        logger.log('Starting fetch for sessions', {
          component: 'Sessions.index',
          action: 'fetchSessions',
          activeTab,
          isFirstLoad: !initialDataLoaded,
          currentTabAttempted,
          currentTabHasData,
          reason: !currentTabAttempted ? 'not_attempted' : 'no_data'
        });
        
        try {
          if (activeTab === 'upcoming') {
            logger.log('Fetching upcoming sessions', {
              component: 'Sessions.index',
              action: 'fetchSessions',
              activeTab: 'upcoming'
            });
            await fetchUpcomingSessions(false, false); // Explicit: not loadMore, not silent (show loading)
            // Set hasAttemptedFetch AFTER fetch completes to prevent duplicate fetches
            setHasAttemptedFetch(prev => ({ ...prev, upcoming: true }));
          } else if (activeTab === 'past') {
            logger.log('Fetching past sessions', {
              component: 'Sessions.index',
              action: 'fetchSessions',
              activeTab: 'past'
            });
            await fetchPastSessions(false, false); // Explicit: not loadMore, not silent (show loading)
            // Set hasAttemptedFetch AFTER fetch completes to prevent duplicate fetches
            setHasAttemptedFetch(prev => ({ ...prev, past: true }));
          }
          
          // Mark initial data as loaded after first successful fetch completes
          // This ensures background refresh won't run until initial load is done
          // Only set this once, after the very first fetch (regardless of which tab)
          if (!initialDataLoaded) {
            logger.log('Initial data load completed, enabling background refresh for future visits', {
              component: 'Sessions.index',
              action: 'fetchSessions',
              activeTab
            });
            setInitialDataLoaded(true);
          }
        } catch (error) {
          logger.error('Error during fetch', {
            component: 'Sessions.index',
            action: 'fetchSessions',
            error: error instanceof Error ? error.message : String(error)
          });
        }
      };
      
      // Execute fetch immediately
      fetchData();
    } else {
      logger.debug('Skipping fetch - already attempted and has data or currently loading', {
        component: 'Sessions.index',
        action: 'fetchSessions',
        currentTabAttempted,
        currentTabHasData,
        sessionsLoading,
        activeTab
      });
    }
  }, [tokenLoading, accessToken, activeTab, upcomingSessions.length, pastSessions.length, sessionsLoading, fetchUpcomingSessions, fetchPastSessions, hasAttemptedFetch, initialDataLoaded]);

  // Background refresh when page comes into focus (only if initial data was already loaded)
  // This should NOT run on the very first focus - only on subsequent visits
  // Always refreshes when navigating back to ensure fresh data (e.g., after booking a new session)
  useFocusEffect(
    useCallback(() => {
      // On first app open/first focus, don't do background refresh - let initial load handle it
      // Also skip if we're still loading initial data
      if (isFirstFocus || !initialDataLoaded || sessionsLoading || tokenLoading) {
        logger.debug('Skipping background refresh - first focus, initial data not loaded, or still loading', {
          component: 'Sessions.index',
          action: 'useFocusEffect',
          isFirstFocus,
          initialDataLoaded,
          sessionsLoading,
          tokenLoading
        });
        // Mark that first focus is done, but don't refresh yet
        if (isFirstFocus) {
          setIsFirstFocus(false);
        }
        return;
      }

      // Skip if token is still loading or not available
      if (tokenLoading || !accessToken) {
        logger.debug('Skipping background refresh - token not ready', {
          component: 'Sessions.index',
          action: 'useFocusEffect',
          tokenLoading,
          hasAccessToken: !!accessToken
        });
        return;
      }

      const now = Date.now();
      const timeSinceLastReload = now - lastReloadTime;
      const minReloadInterval = 5000; // 5 seconds minimum between reloads (reduced from 30s for better UX)
      
      // Prevent excessive reloading, but allow refresh when navigating back
      if (isReloading || timeSinceLastReload < minReloadInterval) {
        logger.debug('Skipping background reload - too soon or already reloading', {
          component: 'Sessions.index',
          action: 'useFocusEffect',
          isReloading,
          timeSinceLastReload
        });
        return;
      }
      
      logger.log('Sessions page focused - background refresh (keeping UI stable, fetching fresh data)', {
        component: 'Sessions.index',
        action: 'useFocusEffect',
        initialDataLoaded,
        activeTab
      });
      
      const backgroundReload = async () => {
        setIsReloading(true);
        setLastReloadTime(now);
        
        try {
          // Background refresh: fetch data without showing loading states
          // This keeps the UI stable with existing data while fetching fresh data
          logger.log('Starting background refresh - fetching data silently', {
            component: 'Sessions.index',
            action: 'backgroundReload',
            activeTab
          });

          // Fetch sessions for the active tab in background (silent refresh)
          // This ensures newly booked sessions appear when navigating back
          if (activeTab === 'upcoming') {
            await fetchUpcomingSessions(false, true); // Silent refresh
          } else {
            await fetchPastSessions(false, true); // Silent refresh
          }

          logger.log('Sessions refreshed in background', {
            component: 'Sessions.index',
            action: 'backgroundReload',
            activeTab
          });

        } catch (error) {
          logger.error('Error in background reload', {
            component: 'Sessions.index',
            action: 'backgroundReload',
            error: error instanceof Error ? error.message : String(error),
            errorStack: error instanceof Error ? error.stack : undefined
          });
        } finally {
          setIsReloading(false);
        }
      };

      // Execute background reload when page comes into focus (always refresh to get latest data)
      backgroundReload();
    }, [isFirstFocus, initialDataLoaded, lastReloadTime, isReloading, accessToken, tokenLoading, activeTab, fetchUpcomingSessions, fetchPastSessions])
  );

  // Helper function to format date
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const options: Intl.DateTimeFormatOptions = {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      weekday: 'short',
    };
    const formatted = date.toLocaleDateString('en-US', options);

    // Convert to the desired format: "10th June 2025 ( Wed )"
    const parts = formatted.split(', ');
    const weekday = parts[0];
    const monthDay = parts[1];
    const year = parts[2];

    return `${monthDay} ${year} ( ${weekday} )`;
  };

  // Helper function to format time
  const formatTime = (startTime: string, endTime: string): string => {
    const start = new Date(startTime);
    const end = new Date(endTime);

    const formatTimeOnly = (date: Date): string => {
      return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    };

    return `${formatTimeOnly(start)} - ${formatTimeOnly(end)}`;
  };



  // Transform API data to match component interface - only for video sessions
  const transformSession = (apiSession: ApiSession): SessionMetaData => {
    const isUpcoming = apiSession.status.toLowerCase() === 'upcoming';

    return {
      id: apiSession.userSessionId.toString(),
      name: `${apiSession.firstName} ${apiSession.lastName}`,
      avatar: apiSession.avatar?.url || '',
      date: formatDate(apiSession.scheduledStartsAt),
      time: formatTime(apiSession.scheduledStartsAt, apiSession.scheduledEndsAt),
      type: apiSession.sessionType === 'Text' ? 'Chat' : 'Video Call',
      sessionId: apiSession.userSessionId.toString(),
      rating: 4.8, // Static rating for now
      status: isUpcoming ? 'upcoming' : 'past',
      sessionStatus: apiSession.status, // The actual session status from API
      myId: decodedTokenData?.id || 0,
      otherUserId: decodedTokenData?.id === apiSession.clientId ? apiSession.expertId : apiSession.clientId,
      clientId: apiSession.clientId,
      expertId: apiSession.expertId
    };
  };

  // Transform sessions - only show video sessions (same logic as homepage)
  // Remove duplicates based on userSessionId before transforming
  const uniqueSessions = sessions.filter((session, index, self) =>
    index === self.findIndex((s) => s.userSessionId === session.userSessionId)
  );
  
  // Sort by date (earliest first for upcoming, latest first for past) - same as homepage
  const sortedSessions = [...uniqueSessions].sort((a, b) => {
    const dateA = new Date(a.scheduledStartsAt).getTime();
    const dateB = new Date(b.scheduledStartsAt).getTime();
    if (activeTab === 'upcoming') {
      return dateA - dateB; // Ascending order (earliest first)
    } else {
      return dateB - dateA; // Descending order (latest first)
    }
  });
  
  logger.log('Sessions transformation - before filtering', {
    component: 'Sessions.index',
    action: 'transformSessions',
    activeTab,
    totalSessions: sessions.length,
    uniqueSessions: uniqueSessions.length,
    sortedSessions: sortedSessions.length,
    sessionTypes: sortedSessions.map(s => s.sessionType?.toLowerCase() || 'unknown')
  });
  
  // Filter for video sessions only (same as homepage)
  const videoSessions = sortedSessions.filter((session: ApiSession) => {
    const sessionType = session.sessionType?.toLowerCase() || '';
    const isVideo = sessionType === 'video';
    return isVideo;
  });
  
  logger.log('Sessions transformation - after video filter', {
    component: 'Sessions.index',
    action: 'transformSessions',
    activeTab,
    videoSessionsCount: videoSessions.length,
    allSessionTypes: sortedSessions.map(s => ({ id: s.userSessionId, type: s.sessionType?.toLowerCase() || 'unknown' }))
  });
  
  const transformedSessions = videoSessions.map((session: ApiSession) => {
    try {
      const transformed = transformSession(session);
      return transformed;
    } catch (error) {
      logger.error('Error transforming session', {
        component: 'Sessions.index',
        action: 'transformSessions',
        sessionId: session.userSessionId,
        error: error instanceof Error ? error.message : String(error)
      });
      return null;
    }
  }).filter((item): item is SessionMetaData => item !== null);
  
  logger.log('Sessions transformation - final result', {
    component: 'Sessions.index',
    action: 'transformSessions',
    activeTab,
    transformedSessionsCount: transformedSessions.length,
    sessionIds: transformedSessions.map(s => s.sessionId)
  });

  // Determine if we should show skeleton: loading OR haven't fetched this tab yet
  const currentTabAttempted = activeTab === 'upcoming' ? hasAttemptedFetch.upcoming : hasAttemptedFetch.past;
  const shouldShowSkeleton = sessionsLoading || (!currentTabAttempted && transformedSessions.length === 0 && accessToken && !tokenLoading);

  // Load more handler - triggered when user scrolls to bottom (onEndReached)
  const handleLoadMore = useCallback(() => {
    // Only load more if there's more data and not currently loading
    if (!loadingMore && hasMore && !sessionsLoading) {
      logger.log('Loading more sessions (scrolled to bottom)', {
        component: 'Sessions.index',
        action: 'handleLoadMore',
        activeTab,
        hasMore,
        loadingMore: false
      });
      if (activeTab === 'upcoming') {
        fetchUpcomingSessions(true);
      } else {
        fetchPastSessions(true);
      }
    } else {
      logger.debug('Skipping load more', {
        component: 'Sessions.index',
        action: 'handleLoadMore',
        activeTab,
        loadingMore,
        hasMore,
        sessionsLoading
      });
    }
  }, [loadingMore, hasMore, sessionsLoading, activeTab, fetchUpcomingSessions, fetchPastSessions]);

  // Track user scroll to prevent auto-load on initial render
  const handleScroll = useCallback((event: any) => {
    const { contentOffset } = event.nativeEvent;
    // Mark that user has scrolled if they've scrolled more than 50 pixels
    if (contentOffset.y > 50 && !hasUserScrolled) {
      logger.debug('User has scrolled, enabling load more', {
        component: 'Sessions.index',
        action: 'handleScroll',
        scrollY: contentOffset.y
      });
      setHasUserScrolled(true);
    }
  }, [hasUserScrolled]);

  // Reset scroll tracking when tab changes
  useEffect(() => {
    setHasUserScrolled(false);
  }, [activeTab]);

  // Handle Android hardware back button - simple back navigation
  useEffect(() => {
    if (Platform.OS === 'android') {
      const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
        navigation.goBack();
        clearingTabParamRef.current = false
        return true; // Prevent default behavior
      });
      return () => backHandler.remove();
    }
  }, [navigation]);

  // Pull to refresh handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (activeTab === 'upcoming') {
        await fetchUpcomingSessions();
      } else {
        await fetchPastSessions();
      }
    } finally {
      setRefreshing(false);
    }
  }, [activeTab, fetchUpcomingSessions, fetchPastSessions]);

  // Helper function to check if current time is within session duration
  // Button is enabled if: current time is >= (start time - 1 minute) AND <= end time
  const canJoinSession = (sessionId: string) => {
    const originalApiSession = sessions.find((apiSession: ApiSession) =>
      apiSession.userSessionId.toString() === sessionId
    );
    if (!originalApiSession?.scheduledStartsAt || !originalApiSession?.scheduledEndsAt) return false;
    const sessionStartTime = new Date(originalApiSession.scheduledStartsAt);
    const sessionEndTime = new Date(originalApiSession.scheduledEndsAt);
    const currentTime = new Date();
    // Enable if current time is >= (start time - 1 minute) AND <= end time
    const oneMinuteBeforeStart = new Date(sessionStartTime.getTime() - 60 * 1000); // 1 minute = 60 * 1000 ms
    return currentTime >= oneMinuteBeforeStart && currentTime <= sessionEndTime;
  };

  const renderSessionCard = ({ item, index }: { item: SessionMetaData; index: number }) => {
    // Log when rendering each card
    if (index === 0 || index === transformedSessions.length - 1) {
      logger.log('Rendering session card', {
        component: 'Sessions.index',
        action: 'renderSessionCard',
        index,
        totalCards: transformedSessions.length,
        sessionId: item.sessionId,
        sessionName: item.name,
        activeTab
      });
    }
    
    return (
      <SessionCard
        session={item}
        canJoinCall={item.status === 'upcoming' ? canJoinSession(item.sessionId) : true}
        onJoinCall={() => {
          if (item.status === 'past') {
            // Book Again logic - fetch correct user details and show modal
            fetchUserDetailsForBooking(item);
          } else {
            // Join Call logic for upcoming sessions
            // Find the original API session data to create full session object
            const originalApiSession = sessions.find((apiSession: ApiSession) =>
              apiSession.userSessionId.toString() === item.sessionId
            );
            logger.log('Joining call for session', {
              component: 'Sessions.index',
              action: 'onJoinCall',
              sessionId: item.sessionId,
              hasOriginalSession: !!originalApiSession
            });
            if (originalApiSession) {
              const fullSessionObject = createFullSessionObject(originalApiSession);
              joinCall(fullSessionObject);
              navigation.navigate('Call');
            }
          }
        }}
        onViewDetails={() => navigation.navigate('SessionDetail', { id: item.sessionId })}
        style={styles.sessionCardContainer}
        gap={56}
      />
    );
  };

  const renderFooter = () => {
    // Show loading skeleton when loading more, otherwise return null (no chip needed)
    if (loadingMore && transformedSessions.length > 0) {
      return <SessionCardSkeleton count={3} />;
    }
    return null;
  };

  // Show loading state if token is still loading
  if (tokenLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (sessionsLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, styles.activeTab]}
            disabled
          >
            <Text style={[styles.tabText, styles.activeTabText]}>
              Upcoming
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.tab}
            disabled
          >
            <Text style={styles.tabText}>
              Past
            </Text>
          </TouchableOpacity>
        </View>
        <View style={styles.listContainer}>
          <SessionCardSkeleton count={5} />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Error loading video sessions</Text>
          <Text style={styles.errorSubtext}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'upcoming' && styles.activeTab]}
          onPress={() => setActiveTab('upcoming')}
        >
          <Text style={[styles.tabText, activeTab === 'upcoming' && styles.activeTabText]}>
            Upcoming
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'past' && styles.activeTab]}
          onPress={() => setActiveTab('past')}
        >
          <Text style={[styles.tabText, activeTab === 'past' && styles.activeTabText]}>
            Past
          </Text>
        </TouchableOpacity>
      </View>

      {/* Sessions List */}
      {shouldShowSkeleton ? (
        <View style={styles.listContainer}>
          <SessionCardSkeleton count={5} />
        </View>
      ) : (
        (() => {
          // Log before rendering FlatList
          logger.log('Rendering FlatList with sessions', {
            component: 'Sessions.index',
            action: 'renderFlatList',
            activeTab,
            transformedSessionsCount: transformedSessions.length,
            sessionIds: transformedSessions.map(s => s.sessionId),
            hasMore,
            hasUserScrolled
          });
          
          return (
            <FlatList
              data={transformedSessions}
              renderItem={renderSessionCard}
              keyExtractor={(item, index) => `${item?.sessionId || item?.id || index}-${activeTab}-${index}`}
              contentContainerStyle={[
                styles.listContainer,
                {
                  flexGrow: transformedSessions.length === 0 ? 1 : undefined,
                  paddingBottom: 100
                }
              ]}
              showsVerticalScrollIndicator={false}
              ListFooterComponent={renderFooter}
              onEndReached={handleLoadMore}
              onEndReachedThreshold={0.2}
              onScroll={handleScroll}
              scrollEventThrottle={400}
              removeClippedSubviews={true}
              maxToRenderPerBatch={10}
              windowSize={10}
              initialNumToRender={10}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={COLORS.textValue}
                  colors={[COLORS.textValue]}
                  progressBackgroundColor={COLORS.background}
                />
              }
              ListEmptyComponent={
                (!sessionsLoading && currentTabAttempted) ? (
                  <View style={styles.emptyContainer}>
                    <Text style={styles.emptyText}>
                      No {activeTab} video sessions found
                    </Text>
                  </View>
                ) : null
              }
            />
          );
        })()
      )}

      {/* Book Session Modal */}
      <BookSessionModal
        visible={modalVisible}
        onClose={handleCloseModal}
        onVideoBooking={handleVideoBooking}
        onChatBooking={handleChatBooking}
        videoRate={expertRates.videoRate}
        chatRate={expertRates.chatRate}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: 24,
    marginTop: 20,
    marginBottom: 16,
    marginRight: 24,
    backgroundColor: '#231C3F',
    borderRadius: 8,
    padding: 6,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  activeTab: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 8,
  },
  tabText: {
    color: COLORS.supportText,
    fontSize: 16,
    fontWeight: '400',
  },
  activeTabText: {
    color: COLORS.textWhite,
  },
  listContainer: {
    paddingLeft: 20,
    paddingRight: 10,
    paddingBottom: 20,
  },
  sessionCardContainer: {
    marginBottom: 16,
    width: 'auto',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  errorText: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '500',
    marginBottom: 8,
  },
  errorSubtext: {
    color: COLORS.supportText,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    color: COLORS.supportText,
    fontSize: 16,
    fontWeight: '400',
  },
});

export default SessionsPage; 