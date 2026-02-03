import { setCurrentSession } from '../../../store/slices/sessionSlice';
import Icon from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch } from 'react-redux';
import { BadgeImage, StarImage } from '../../../assets/icons';
import { COLORS } from '../../../constants/Colors';
import { ApiSession, SessionMetaData } from '../../../interfaces/sessions.interface';
import { getSessionsService } from '../../../services';
import logger from '../../../utils/logger';
import SmFilledButton from '../buttons/SmFilledButton';
import { SessionCardHorizontalSkeleton } from '../skeleton';

// Helper function to get session status style
const getSessionStatusStyle = (status: string) => {
  const statusLower = status.toLowerCase();
  if (statusLower.includes('completed') || statusLower.includes('finished')) {
    return styles.statusContainer;
  } else if (statusLower.includes('cancelled') || statusLower.includes('cancelled')) {
    return styles.failedStatusContainer;
  } else if (statusLower.includes('ongoing') || statusLower.includes('active')) {
    return styles.ongoingStatusContainer;
  } else {
    return styles.statusContainer; // Default to completed style
  }
};

interface SessionCardProps {
  session: SessionMetaData;
  onJoinCall: () => void;
  onViewDetails: () => void;
  style?: any;
  gap?: number;
  canJoinCall?: boolean; // Whether Join Call button should be enabled
}

// Single Session Card Component
export const SessionCard: React.FC<SessionCardProps> = ({ 
  session, 
  onJoinCall, 
  onViewDetails,
  style,
  gap,
  canJoinCall = true // Default to enabled if not specified
}) => {
  // Click guards to prevent rapid clicks
  const isJoiningRef = useRef(false);
  const isNavigatingRef = useRef(false);

  const handleJoinCall = () => {
    if (isJoiningRef.current) {
      logger.debug('Join call already in progress, skipping', {
        component: 'components.ui.cards.SessionCard',
        action: 'handleJoinCall',
        sessionId: session.sessionId
      });
      return;
    }
    
    isJoiningRef.current = true;
    onJoinCall();
    
    setTimeout(() => {
      isJoiningRef.current = false;
    }, 2000);
  };

  const handleViewDetails = () => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping view details', {
        component: 'components.ui.cards.SessionCard',
        action: 'handleViewDetails',
        sessionId: session.sessionId
      });
      return;
    }
    
    isNavigatingRef.current = true;
    onViewDetails();
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 2000);
  };

  return (
    <View style={[styles.sessionCard, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ alignItems: 'center' }}>
          {session.avatar ? (
            <Image source={{ uri: session.avatar }} style={styles.sessionAvatar} />
          ) : (
            <View style={[styles.sessionAvatar, { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.buttonBackground }]}>
              <Icon name="person" size={36} color={COLORS.textWhite} />
            </View>
          )}
          <View style={styles.sessionRatingBox}>
            <Text style={styles.sessionRatingText}>{session.rating}</Text>
            <Image source={StarImage} style={{ width: 14, height: 14, tintColor: COLORS.buttonBackground }} />
          </View>
        </View>
        <View style={{ marginLeft: gap, flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 5 }}>
            <Text style={styles.sessionName}>{session.name}</Text>
            <Image source={BadgeImage} style={{ width: 16, height: 16, tintColor: COLORS.buttonBackground, marginLeft: 4 }} />
          </View>
          <View style={{ flexDirection: 'column', alignItems: 'flex-start', paddingLeft: 5, gap: 2 }}>
            <Text style={styles.sessionInfoText}>Date : <Text style={styles.sessionInfoHighlight}>{session.date}</Text></Text>
            <Text style={styles.sessionInfoText}>Time : <Text style={styles.sessionInfoHighlight}>{session.time}</Text></Text>
            <Text style={styles.sessionInfoText}>Session Type : <Text style={styles.sessionInfoHighlight}>{session.type}</Text></Text>
            {session.status === 'past' && session.sessionStatus && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={styles.sessionInfoText}>Session Status : </Text>
                <View style={getSessionStatusStyle(session.sessionStatus)}>
                  <Text style={styles.statusText}>{session.sessionStatus}</Text>
                </View>
              </View>
            )}
          </View>
        </View>
      </View>
      <View style={styles.sessionDivider} />
      <View style={styles.sessionActionsRow}>
        <SmFilledButton
          title={session.status === 'past' ? 'Book Again' : 'Join Call'}
          onPress={handleJoinCall}
          disabled={session.status === 'upcoming' && !canJoinCall}
          style={{
            paddingVertical: 10,
            paddingHorizontal: 10,
          }}
          textStyle={{ fontSize: 16, fontWeight: '400' }}
        />
        <TouchableOpacity style={[styles.viewDetailsBtn, { marginRight: -(gap || 0) }]} onPress={handleViewDetails}>
          <Text style={styles.viewDetailsText}>View Details <Icon name="arrow-forward" size={14} color={COLORS.titleWhite} /></Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// Static avatar URL for now
const STATIC_AVATAR = 'https://randomuser.me/api/portraits/men/1.jpg';

// Dynamic Upcoming Sessions Component
const UpcomingSessions = ({ refreshTrigger }: { refreshTrigger?: number }) => {
  const navigation = useNavigation();
  const [sessions, setSessions] = useState<ApiSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const sessionsService = getSessionsService();
  const dispatch = useDispatch();

  const fetchSessions = async (isRefresh = false) => {
    try {
      // Only show loading state on initial load, not during refresh (prevents skeleton flash)
      if (!isRefresh) {
        setLoading(true);
      }
      setError(null);
      
      const accessToken = await AsyncStorage.getItem('accessToken');
      if (!accessToken) {
        throw new Error('No access token found');
      }

      // Fetch with larger pageSize to get more sessions (e.g., 50 for homepage display)
      // This ensures we show all upcoming sessions, not just the first page
      const response = await sessionsService.getAllUserSessions(accessToken, true, 1, 50); // Get only upcoming sessions with larger page size
      
      // Sort sessions by date (earliest first)
      const sortedSessions = [...response.getAllUserSessions.sessions].sort((a, b) => {
        const dateA = new Date(a.scheduledStartsAt).getTime();
        const dateB = new Date(b.scheduledStartsAt).getTime();
        return dateA - dateB; // Ascending order (earliest first)
      });
      
      setSessions(sortedSessions);
    } catch (err) {
      logger.error('Error fetching sessions', {
        component: 'components.ui.cards.SessionCard',
        action: 'fetchSessions',
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions(false); // Initial load - show loading
  }, []);

  // Refresh when refreshTrigger changes (silent refresh - no skeleton)
  useEffect(() => {
    if (refreshTrigger && refreshTrigger > 0) {
      logger.log('Refreshing sessions data silently (background refresh)', {
        component: 'components.ui.cards.SessionCard',
        action: 'useEffect',
        refreshTrigger
      });
      fetchSessions(true); // Background refresh - don't show loading
    }
  }, [refreshTrigger]);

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

  // Helper function to format date range for chat sessions (3 days)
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

  // Transform API data to match component interface
  const transformSession = (apiSession: ApiSession): SessionMetaData => {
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
      type: apiSession.sessionType === 'Text' ? 'Chat' : 'Video Call',
      sessionId: apiSession.userSessionId.toString(),
      rating: 4.8, // Static rating for now
      status: isUpcoming ? 'upcoming' : 'past',
      sessionStatus: apiSession.status,
      clientId: apiSession.clientId,
      expertId: apiSession.expertId,
    };
  };

  // Create full session object for call page (similar to sessions page)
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

  // Filter and transform sessions - only show upcoming video sessions
  // Remove duplicates based on userSessionId
  const uniqueSessions = sessions.filter((session, index, self) =>
    index === self.findIndex((s) => s.userSessionId === session.userSessionId)
  );
  
  // Sort by date (earliest first) before filtering
  const sortedSessions = [...uniqueSessions].sort((a, b) => {
    const dateA = new Date(a.scheduledStartsAt).getTime();
    const dateB = new Date(b.scheduledStartsAt).getTime();
    return dateA - dateB; // Ascending order (earliest first)
  });
  
  const upcomingSessions = sortedSessions
    .filter((session: ApiSession) => 
      session.status.toLowerCase() === 'upcoming' && 
      session.sessionType.toLowerCase() === 'video'
    )
    .map((session: ApiSession) => transformSession(session))
    .slice(0, 10); // Show up to 10 sessions for horizontal scroll (increased from 5)

  if (loading) {
    return <SessionCardHorizontalSkeleton count={3} />;
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Error loading sessions</Text>
        <Text style={styles.errorSubtext}>{error}</Text>
      </View>
    );
  }

  if (upcomingSessions.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No upcoming video sessions found</Text>
      </View>
    );
  }

  const joinCall = (session: any) => {
    logger.debug('Joining call', {
      component: 'components.ui.cards.SessionCard',
      action: 'joinCall',
      sessionId: session.sessionId,
      sessionType: session.type,
      status: session.status
    });
    dispatch(setCurrentSession(session));
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingVertical: 4, paddingRight: 12 }}
    >
      {upcomingSessions.map((session) => {
        // Find the original API session data to create full session object
        const originalApiSession = sessions.find((apiSession: ApiSession) => 
          apiSession.userSessionId.toString() === session.sessionId
        );
        
        // Check if current time is within session duration (1 min before start to end)
        const canJoin = (() => {
          if (!originalApiSession?.scheduledStartsAt || !originalApiSession?.scheduledEndsAt) return false;
          const sessionStartTime = new Date(originalApiSession.scheduledStartsAt);
          const sessionEndTime = new Date(originalApiSession.scheduledEndsAt);
          const currentTime = new Date();
          // Enable if current time is >= (start time - 1 minute) AND <= end time
          const oneMinuteBeforeStart = new Date(sessionStartTime.getTime() - 60 * 1000); // 1 minute = 60 * 1000 ms
          return currentTime >= oneMinuteBeforeStart && currentTime <= sessionEndTime;
        })();
        
        return (
          <SessionCard
            key={`session-${session.sessionId}`}
            session={session}
            canJoinCall={canJoin}
            onJoinCall={() => {
              if (originalApiSession) {
                const fullSessionObject = createFullSessionObject(originalApiSession);
                joinCall(fullSessionObject);
                (navigation as any).navigate('Call');
              }
            }}
            onViewDetails={() => (navigation as any).navigate('SessionDetail', { id: session.sessionId })}
            style={{ marginRight: 14, width: 290 }}
            gap={16}
          />
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    color: COLORS.textWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  viewAllText: {
    color: COLORS.supportText,
    fontSize: 13,
    fontWeight: '500',
  },
  sessionCard: {
    backgroundColor: "#140D36",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 14,
    width: 290,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sessionAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: COLORS.buttonBackground,
  },
  sessionRatingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.ratingBackground,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 6,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: COLORS.buttonBackground,
  },
  sessionRatingText: {
    color: COLORS.buttonBackground,
    fontSize: 14,
    fontWeight: '400',
    marginRight: 4,
  },
  sessionName: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '400',
    marginBottom: 2,
    marginTop: 2,
  },
  sessionInfoText: {
    color: COLORS.labelText,
    fontSize: 12,
    marginBottom: 1,
  },
  sessionInfoHighlight: {
    color: COLORS.textWhite,
    fontWeight: '400',
    fontSize: 14,
  },
  sessionId: {
    color: COLORS.labelText,
    fontSize: 12,
    marginBottom: 1,
    marginTop: 2,
  },
  sessionDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 10,
    opacity: 0.7,
  },
  sessionActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  joinCallButton: {
    flex: 1,
    marginRight: 8,
  },
  viewDetailsBtn: {
    flex: 1,
    alignItems: 'center',
  },
  viewDetailsText: {
    color: COLORS.titleWhite,
    fontSize: 14,
    fontWeight: '400',
    flexDirection: 'row',
    alignItems: 'center',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 10,
  },
  loadingText: {
    color: COLORS.supportText,
    fontSize: 14,
  },
  errorContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  errorText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  errorSubtext: {
    color: COLORS.supportText,
    fontSize: 12,
    textAlign: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  emptyText: {
    color: COLORS.supportText,
    fontSize: 14,
  },
  statusContainer: {
    backgroundColor: '#00E50080',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  failedStatusContainer: {
    backgroundColor: '#FF000066',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  ongoingStatusContainer: {
    backgroundColor: '#00BFFF66',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  statusText: {
    color: '#E3DDFD',
    fontSize: 12,
    fontWeight: '500',
  },
});

export default UpcomingSessions; 