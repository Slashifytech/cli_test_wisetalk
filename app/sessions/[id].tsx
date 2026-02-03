import Icon from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import { jwtDecode } from 'jwt-decode';
import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BackImage, BadgeImage, StarImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import OutlinedButton from '../../src/components/ui/buttons/OutlinedButton';
import RescheduleConfirmationModal from '../../src/components/ui/modal/RescheduleConfirmationModal';
import SessionCancelledModal from '../../src/components/ui/modal/SessionCancelledModal';
import { COLORS } from '../../src/constants/Colors';
import { SessionReview } from '../../src/interfaces/review.interface';
import { SessionDetails } from '../../src/interfaces/sessions.interface';
import { getReviewService, getSessionsService } from '../../src/services';
import { setSelectedExpert } from '../../src/store/slices/bookingSlice';
import { setCurrentSession } from '../../src/store/slices/sessionSlice';
import { setSelectedChat } from '../../src/store/slices/chatSlice';
import { ChatItem } from '../../src/interfaces/chat.interface';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

const SessionDetailsPage = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const { id } = (route.params as any) || {};
  const { selectedChat } = useSelector((state: RootState) => state.chat);
  const [activeTab, setActiveTab] = useState<'session' | 'payment'>('session');
  const [sessionData, setSessionData] = useState<SessionDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [showCancelledModal, setShowCancelledModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [sessionReview, setSessionReview] = useState<SessionReview | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [decodedTokenData, setDecodedTokenData] = useState<any>();

  const sessionsService = getSessionsService();
  const reviewService = getReviewService();

  // Helper function to handle back navigation based on session type and status
  const handleBackNavigation = useCallback(() => {
    if (!sessionData) return;
    
    const isChatSession = sessionData.sessionType.toLowerCase() === 'text';
    const isUpcoming = sessionData.status.toLowerCase() === 'upcoming';
    
    if (isChatSession) {
      // For chat sessions (both upcoming and past), redirect to homepage
      navigation.replace('MainTabs');
    } else {
      // For video sessions, redirect to sessions list with appropriate tab
      if (isUpcoming) {
        navigation.replace('MainTabs', { screen: 'Sessions', params: { tab: 'upcoming' } });
      } else {
        navigation.replace('MainTabs', { screen: 'Sessions', params: { tab: 'past' } });
      }
    }
  }, [navigation, sessionData]);

  // Handle Android back button - use same logic as UI back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackNavigation();
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, [handleBackNavigation]);

  useEffect(() => {
    const fetchSessionDetails = async () => {
      try {
        setLoading(true);
        setError(null);

        const accessToken = await AsyncStorage.getItem('accessToken');
        if (!accessToken) {
          throw new Error('No access token found');
        }

        // Decode JWT token to get user ID
        const decoded: { exp: number; id?: number } = jwtDecode(accessToken);
        setDecodedTokenData(decoded);

        const sessionId = Array.isArray(id) ? parseInt(id[0]) : parseInt(id as string);
        if (isNaN(sessionId)) {
          throw new Error('Invalid session ID');
        }

        const response = await sessionsService.getSession(sessionId, accessToken);
        
        // Check if session data exists
        if (!response?.getSession) {
          throw new Error('Session not found');
        }
        
        setSessionData(response.getSession);

        // Fetch review data for previous sessions
        if (response.getSession.status.toLowerCase() !== 'upcoming') {
          await fetchSessionReview(sessionId, accessToken);
        }
      } catch (err: any) {
        logger.error('Error fetching session details', {
          component: 'Sessions.[id]',
          action: 'fetchSessionDetails',
          sessionId: Array.isArray(id) ? id[0] : id,
          error: err instanceof Error ? err.message : 'Unknown error',
          errorStack: err instanceof Error ? err.stack : undefined,
          graphQLErrors: err?.graphQLErrors,
          networkError: err?.networkError
        });
        
        // Handle GraphQL errors more gracefully
        let errorMessage = 'An error occurred';
        if (err?.graphQLErrors && err.graphQLErrors.length > 0) {
          errorMessage = err.graphQLErrors[0]?.message || 'Session not found';
        } else if (err?.networkError) {
          errorMessage = 'Network error. Please check your connection and try again.';
        } else if (err instanceof Error) {
          errorMessage = err.message;
        }
        
        setError(errorMessage);
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchSessionDetails();
    }
  }, [id]);

  const fetchSessionReview = async (sessionId: number, accessToken: string) => {
    try {
      setReviewLoading(true);
      const response = await reviewService.getReviewForSession({ sessionId }, accessToken);
      logger.debug('Review response received', {
        component: 'Sessions.[id]',
        action: 'fetchSessionReview',
        sessionId: sessionId,
        hasReview: !!response.getReviewForSession
      });
      setSessionReview(response.getReviewForSession);
    } catch (err) {
      logger.error('Error fetching session review', {
        component: 'Sessions.[id]',
        action: 'fetchSessionReview',
        sessionId: sessionId,
        error: err instanceof Error ? err.message : 'Unknown error',
        errorStack: err instanceof Error ? err.stack : undefined
      });
      // Don't set error for review fetch failure, just log it
    } finally {
      setReviewLoading(false);
    }
  };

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
  const formatChatDateRange = (startTime: string, endTime?: string): string => {
    const start = new Date(startTime);

    // For chat sessions, hardcode 3 days duration
    const end = new Date(start);
    end.setDate(start.getDate() + 3);

    const formatDateOnly = (date: Date): string => {
      return date.toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    };

    return `${formatDateOnly(start)} - ${formatDateOnly(end)}`;
  };

  // Helper function to format date for display
  const formatChatDateWithDay = (startTime: string): string => {
    const start = new Date(startTime);
    const end = new Date(start);
    end.setDate(start.getDate() + 3);

    const startFormatted = start.toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      weekday: 'short'
    });

    const endFormatted = end.toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    // Format: "10th - 13th June 2025 ( Wed )"
    const startParts = startFormatted.split(', ');
    const weekday = startParts[0];
    const startDate = start.getDate();
    const endDate = end.getDate();
    const month = start.toLocaleDateString('en-US', { month: 'long' });
    const year = start.getFullYear();

    const getOrdinal = (n: number) => {
      const s = ["th", "st", "nd", "rd"];
      const v = n % 100;
      return n + (s[(v - 20) % 10] || s[v] || s[0]);
    };

    return `${getOrdinal(startDate)} - ${getOrdinal(endDate)} ${month} ${year} ( ${weekday} )`;
  };

  // Helper function to calculate duration for video sessions
  const calculateDuration = (startTime: string, endTime: string): string => {
    const start = new Date(startTime);
    const end = new Date(endTime);
    const diffInMs = end.getTime() - start.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));

    if (diffInMinutes < 60) {
      return `${diffInMinutes} mins`;
    } else {
      const hours = Math.floor(diffInMinutes / 60);
      const minutes = diffInMinutes % 60;
      return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
    }
  };

  // Helper function to format payment date
  const formatPaymentDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  // Modal handlers
  const handleRescheduleClick = () => {
    setShowRescheduleModal(true);
  };

  const handleCancelClick = () => {
    setShowRescheduleModal(true);
  };

  const handleCloseModal = () => {
    setShowRescheduleModal(false);
  };

  const handleReschedule = () => {
    setShowRescheduleModal(false);
    
    // Set the expert data in Redux store for booking with reschedule mode
    // Note: Session data doesn't include pricing rates, using default rates for rescheduling
    const expertData = {
      id: sessionData?.expertId?.toString() || '',
      name: `${sessionData?.firstName} ${sessionData?.lastName}`,
      avatar: 'https://randomuser.me/api/portraits/men/1.jpg',
      rating: 4.8,
      designation: 'Expert',
      location: 'India',
      expertise: [],
      wisetalkVerified: sessionData?.wisetalkVerified || false,
      chatRate: 300, // Default chat rate for rescheduling
      videoRate: 300, // Default video rate for rescheduling
    };

    dispatch(setSelectedExpert(expertData));
    
    // Navigate to book-slot with reschedule mode
    navigation.navigate('BookSlot', { reschedule: true, sessionId: id, sessionType: sessionData?.sessionType.toLowerCase() });
  };

  const handleCancelSession = async () => {
    try {
      setShowRescheduleModal(false);
      setCancelling(true);
      setError(null);

      const accessToken = await AsyncStorage.getItem('accessToken');
      if (!accessToken) {
        throw new Error('No access token found');
      }

      const sessionId = Array.isArray(id) ? parseInt(id[0]) : parseInt(id as string);
      if (isNaN(sessionId)) {
        throw new Error('Invalid session ID');
      }

      logger.debug('Cancelling session', {
        component: 'Sessions.[id]',
        action: 'handleCancelSession',
        sessionId: sessionId
      });

      // Call the cancel session API
      const response = await sessionsService.cancelSession(sessionId, accessToken);

      logger.log('Session cancelled successfully', {
        component: 'Sessions.[id]',
        action: 'handleCancelSession',
        sessionId: sessionId
      });

      // Show success modal
      setShowCancelledModal(true);

    } catch (error) {
      logger.error('Error cancelling session', {
        component: 'Sessions.[id]',
        action: 'handleCancelSession',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      setError(error instanceof Error ? error.message : 'Failed to cancel session');
    } finally {
      setCancelling(false);
    }
  };

  const handleCloseCancelledModal = () => {
    setShowCancelledModal(false);
    // Navigate back to sessions list with upcoming tab (since cancelled sessions are upcoming)
    navigation.replace('MainTabs', { screen: 'Sessions', params: { tab: 'upcoming' } });
  };

  const handleAddReview = () => {
    navigation.navigate('ProfileWriteReview', { sessionId: id, expertName: `${sessionData?.firstName} ${sessionData?.lastName}` });
  };

  const handleRequestRefund = () => {
    // Navigate to refund request page
    navigation.navigate('RefundRequest', { sessionId: id, expertName: `${sessionData?.firstName} ${sessionData?.lastName}` });
  };

  // Helper function to get session status style
  const getSessionStatusStyle = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower.includes('upcoming') || statusLower.includes('scheduled')) {
      return styles.statusContainerUpcoming;
    } else if (statusLower.includes('completed') || statusLower.includes('finished')) {
      return styles.statusContainer;
    } else if (statusLower.includes('cancelled') || statusLower.includes('cancelled')) {
      return styles.failedStatusContainer;
    } else if (statusLower.includes('ongoing') || statusLower.includes('active')) {
      return styles.ongoingStatusContainer;
    } else {
      return styles.statusContainer; // Default to completed style
    }
  };

  // Helper function to get payment status style
  const getPaymentStatusStyle = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower.includes('completed') || statusLower.includes('success')) {
      return styles.statusContainer;
    } else if (statusLower.includes('pending') || statusLower.includes('processing')) {
      return styles.pendingStatusContainer;
    } else if (statusLower.includes('failed') || statusLower.includes('error') || statusLower.includes('cancelled')) {
      return styles.failedStatusContainer;
    } else {
      return styles.statusContainer; // Default to completed style
    }
  };

  // Helper function to get refund status style
  const getRefundStatusStyle = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower.includes('completed') || statusLower.includes('success')) {
      return styles.statusContainer;
    } else if (statusLower.includes('pending') || statusLower.includes('processing')) {
      return styles.pendingStatusContainer;
    } else if (statusLower.includes('failed') || statusLower.includes('error') || statusLower.includes('cancelled')) {
      return styles.failedStatusContainer;
    } else {
      return styles.refundStatusContainer; // Default to refund style
    }
  };

  const handleJoinCall = (type: 'chat' | 'video') => {
    logger.log('Joining session', {
      component: 'Sessions.[id]',
      action: 'handleJoinCall',
      sessionId: Array.isArray(id) ? id[0] : id,
      type: type
    });
    const idStr = Array.isArray(id) ? id[0] : (id as string);
    const sessionIdNum = parseInt(idStr);
    
    // Create session object with all required data for the call page
    const callSessionData = {
      id: idStr,
      name: `${sessionData?.firstName} ${sessionData?.lastName}`,
      avatar: sessionData?.avatar?.url || 'https://randomuser.me/api/portraits/men/1.jpg',
      date: isChatSession
        ? formatChatDateWithDay(sessionData?.scheduledStartsAt || '')
        : formatDate(sessionData?.scheduledStartsAt || ''),
      time: isChatSession
        ? '3 days'
        : formatTime(sessionData?.scheduledStartsAt || '', sessionData?.scheduledEndsAt || ''),
      type: type === 'video' ? 'Video Call' : 'Chat',
      sessionId: idStr,
      rating: 4.8,
      status: 'upcoming' as 'upcoming',
      myId: decodedTokenData?.id === sessionData?.clientId ? sessionData?.clientId : sessionData?.expertId,
      otherUserId: decodedTokenData?.id === sessionData?.expertId ? sessionData?.clientId : sessionData?.expertId,
      clientId: sessionData?.clientId || 0,
      expertId: sessionData?.expertId || 0,
    };

    // Store in Redux (same flow as cards) and navigate
    dispatch(setCurrentSession(callSessionData));

    if (type === 'video') {
      navigation.navigate('Call');
    } else if (type === 'chat') {
      // For chat, set up selectedChat with proper data and navigate to chat detail page
      if (sessionData && !isNaN(sessionIdNum)) {
        // Construct roomCode from expertId and clientId
        const roomCode = `chat:${sessionData.expertId}-${sessionData.clientId}`;
        const otherUserName = `${sessionData.firstName} ${sessionData.lastName}`;
        const otherUserAvatar = sessionData.avatar?.url || '';
        
        // Check if selectedChat already exists with same sessionId
        // If it does, preserve all its fields (especially isOnline, isVerified, etc.) from notification
        const existingChat = selectedChat?.sessionId === sessionIdNum ? selectedChat : null;
        
        const chatItem: ChatItem = {
          id: `chat-${sessionIdNum}`,
          name: otherUserName,
          avatar: otherUserAvatar || existingChat?.avatar || '',
          roomCode: roomCode,
          sessionId: sessionIdNum,
          lastMessage: existingChat?.lastMessage || '',
          timestamp: existingChat?.timestamp || new Date().toISOString(),
          isVerified: existingChat?.isVerified !== undefined ? existingChat.isVerified : (sessionData.wisetalkVerified || false),
          isOnline: existingChat?.isOnline, // Preserve isOnline from notification if available
          unreadCount: existingChat?.unreadCount,
          isRead: existingChat?.isRead,
          messageType: existingChat?.messageType,
          mediaInfo: existingChat?.mediaInfo,
          sender: existingChat?.sender,
          receiver: existingChat?.receiver,
        };
        
        logger.log('Setting selectedChat and navigating to chat detail', {
          component: 'Sessions.[id]',
          action: 'handleJoinCall',
          sessionId: sessionIdNum,
          roomCode: roomCode,
          isOnline: chatItem.isOnline,
          hasExistingChat: !!existingChat,
          chatItem: chatItem
        });
        
        dispatch(setSelectedChat(chatItem));
        navigation.navigate('ChatDetail', { id: sessionIdNum });
      } else {
        // Fallback: navigate to chat list if data is missing
        logger.warn('Missing session data for chat navigation, falling back to chat list', {
          component: 'Sessions.[id]',
          action: 'handleJoinCall',
          sessionId: idStr
        });
        navigation.navigate('MainTabs', { screen: 'Chat' });
      }
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading session details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !sessionData) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Error loading session details</Text>
          <Text style={styles.errorSubtext}>{error || 'Session not found'}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => navigation.replace('MainTabs', { screen: 'Sessions', params: { tab: 'upcoming' } })}>
            <Text style={styles.retryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isChatSession = sessionData.sessionType.toLowerCase() === 'text';
  const isUpcoming = sessionData.status.toLowerCase() === 'upcoming';
  const isCancelled = sessionData.status.toLowerCase().includes('cancelled');
  
  // Check if session is within 1 hour
  const isWithinOneHour = () => {
    if (!sessionData?.scheduledStartsAt) return false;
    const sessionStartTime = new Date(sessionData.scheduledStartsAt);
    const currentTime = new Date();
    const timeDifference = sessionStartTime.getTime() - currentTime.getTime();
    const oneHourInMs = 60 * 60 * 1000; // 1 hour in milliseconds
    return timeDifference <= oneHourInMs && timeDifference > 0; // Within 1 hour and not started yet
  };
  
  // Check if current time is within session duration (enable Join Call button)
  // Button is enabled if: current time is >= (start time - 1 minute) AND <= end time
  const canJoinCall = () => {
    if (!sessionData?.scheduledStartsAt || !sessionData?.scheduledEndsAt) return false;
    const sessionStartTime = new Date(sessionData.scheduledStartsAt);
    const sessionEndTime = new Date(sessionData.scheduledEndsAt);
    const currentTime = new Date();
    // Enable if current time is >= (start time - 1 minute) AND <= end time
    const oneMinuteBeforeStart = new Date(sessionStartTime.getTime() - 60 * 1000); // 1 minute = 60 * 1000 ms
    return currentTime >= oneMinuteBeforeStart && currentTime <= sessionEndTime;
  };
  
  const canReschedule = isUpcoming && !sessionData.isExpert && !isWithinOneHour(); // Only seekers can reschedule and not within 1 hour
  const canCancel = isUpcoming && !isWithinOneHour(); // Can cancel if not within 1 hour
  
  // Debug logs
  logger.debug('Session details debug', {
    component: 'Sessions.[id]',
    action: 'render',
    sessionId: Array.isArray(id) ? id[0] : id,
    isExpert: sessionData.isExpert,
    hasReview: !!sessionReview,
    reviewLength: Array.isArray(sessionReview) ? sessionReview.length : 0,
    isCancelled: isCancelled,
    hasRefundTxn: !!sessionData?.refundTxn,
    isWithinOneHour: isWithinOneHour(),
    canReschedule: canReschedule,
    canCancel: canCancel
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackNavigation} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>
            {isUpcoming ? 'Upcoming Session Details' : 'Previous Session Details'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* User Profile Card */}
        <View style={styles.profileCard}>
          {/* Avatar and Rating Section */}
          <View style={styles.avatarRatingSection}>
            {sessionData.avatar?.url ? (
              <Image
                source={{ uri: sessionData.avatar.url }}
                style={styles.cardAvatar}
              />
            ) : (
              <View style={[styles.cardAvatar, { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.buttonBackground }]}>
                <Icon name="person" size={30} color={COLORS.textWhite} />
              </View>
            )}
            <View style={styles.ratingCard}>
              <Text style={styles.cardRatingText}>4.8</Text>
              <Image source={StarImage} style={styles.starIcon} />
            </View>
          </View>

          {/* Name and Buttons Section */}
          <View style={styles.nameButtonsSection}>
            <View style={styles.nameContainer}>
              <View style={styles.nameRow}>
                <Text style={styles.cardUserName}>
                  {sessionData.firstName} {sessionData.lastName}
                </Text>
                {sessionData.wisetalkVerified && (
                  <Image source={BadgeImage} style={styles.cardBadge} />
                )}
              </View>
              <Text style={styles.hostLabel}>
                ({sessionData.isExpert ? 'Seeker' : 'Expert'})
              </Text>
            </View>

            <View style={styles.cardButtons}>
              {isUpcoming ? (
                <TouchableOpacity
                  style={[styles.joinButton, !canJoinCall() && styles.joinButtonDisabled]}
                  onPress={() => handleJoinCall(isChatSession ? 'chat' : 'video')}
                  disabled={!canJoinCall()}
                >
                  <Text style={[styles.joinButtonText, !canJoinCall() && styles.joinButtonTextDisabled]}>
                    {isChatSession ? 'Start Chat' : 'Join Call'}
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.joinButton}
                  onPress={() => {
                    // Set the expert data in Redux store for booking
                    const expertData = {
                      id: sessionData?.expertId.toString(), // Use session ID as expert ID for now
                      name: `${sessionData?.firstName} ${sessionData?.lastName}`,
                      avatar: 'https://randomuser.me/api/portraits/men/1.jpg', // Default avatar
                      rating: 4.8, // Default rating
                      designation: 'Expert',
                      location: 'India',
                      expertise: [],
                      wisetalkVerified: sessionData?.wisetalkVerified || false,
                      chatRate: 500, // Default rates
                      videoRate: 1000,
                    };

                    dispatch(setSelectedExpert(expertData));
                    navigation.navigate('BookSlot');
                  }}
                >
                  <Text style={styles.joinButtonText}>Book Again</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.profileButton, !isUpcoming && { flex: 1 }]}
                onPress={() => {
                  // Navigate to view-details page with the expert's user ID
                  const expertUserId = sessionData?.expertId;
                  if (expertUserId) {
                    navigation.navigate('ProfileViewDetails', { userId: expertUserId });
                  }
                }}
              >
                <Text style={styles.profileButtonText}>View Profile</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Tabs */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'session' && styles.activeTab]}
            onPress={() => setActiveTab('session')}
          >
            <Text style={[styles.tabText, activeTab === 'session' && styles.activeTabText]}>
              Session Info
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'payment' && styles.activeTab]}
            onPress={() => setActiveTab('payment')}
          >
            <Text style={[styles.tabText, activeTab === 'payment' && styles.activeTabText]}>
              Payment Details
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content Based on Active Tab */}
        {activeTab === 'session' ? (
          <View style={styles.sessionInfo}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Session Status :</Text>
              <View style={getSessionStatusStyle(sessionData.status)}>
                <Text style={styles.statusText}>{sessionData.status}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Date :</Text>
              <Text style={styles.infoValue}>
                {isChatSession
                  ? formatChatDateWithDay(sessionData.scheduledStartsAt)
                  : formatDate(sessionData.scheduledStartsAt)
                }
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Time :</Text>
              <Text style={styles.infoValue}>
                {isChatSession
                  ? '3 days'
                  : formatTime(sessionData.scheduledStartsAt, sessionData.scheduledEndsAt)
                }
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Duration :</Text>
              <Text style={styles.infoValue}>
                {isChatSession
                  ? '3 days'
                  : calculateDuration(sessionData.scheduledStartsAt, sessionData.scheduledEndsAt)
                }
              </Text>
            </View>

            {!isChatSession && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Session Type :</Text>
                <Text style={styles.infoValue}>
                  {sessionData.sessionType === 'Text' ? 'Chat' : 'Video Call'}
                </Text>
              </View>
            )}

            {isChatSession && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Session Type :</Text>
                <Text style={styles.infoValue}>Chat</Text>
              </View>
            )}

            <View style={styles.sessionIdRow}>
              <Text style={styles.infoLabel}>Session ID :</Text>
              <Text style={styles.sessionIdValue}>{id}</Text>
            </View>

            <View style={styles.termsContainer}>
              <Text style={styles.termsText}>Terms & Conditions : </Text>
              <TouchableOpacity onPress={() => navigation.navigate('TermsOfService')}>
                <Text style={styles.termsLink}>View Policy</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.paymentInfo}>
            <View style={styles.paymentStatusRow}>
              <Text style={styles.infoLabel}>Payment Status :</Text>
              <View style={getPaymentStatusStyle(sessionData.paymentTxn.paymentStatus)}>
                <Text style={styles.statusText}>{sessionData.paymentTxn.paymentStatus}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Date :</Text>
              <Text style={styles.infoValue}>
                {formatPaymentDate(sessionData.paymentTxn.createdAt)}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Time :</Text>
              <Text style={styles.infoValue}>
                {formatTime(sessionData.paymentTxn.createdAt, sessionData.paymentTxn.createdAt)}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Amount :</Text>
              <Text style={styles.infoValue}>
                {sessionData.paymentTxn.currency} {sessionData.paymentTxn.amount + (sessionData.paymentTxn.platformFee || 0)}
              </Text>
            </View>

            {sessionData.paymentTxn.platformFee > 0 && (
              <>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Platform Service Charge (10%) :</Text>
                  <Text style={styles.infoValue}>
                    {sessionData.paymentTxn.currency} {sessionData.paymentTxn.platformFee}
                  </Text>
                </View>
                
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Earning After Platform Charge :</Text>
                  <Text style={styles.infoValue}>
                    {sessionData.paymentTxn.currency} {sessionData.paymentTxn.amount}
                  </Text>
                </View>
              </>
            )}

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Payment Method :</Text>
              <Text style={styles.infoValue}>{sessionData.paymentTxn.paymentMethod}</Text>
            </View>

            <View style={styles.sessionIdRow}>
              <Text style={styles.infoLabel}>Transaction ID :</Text>
              <Text style={styles.sessionIdValue}>
                {sessionData.paymentTxn.uniqueTxnId || 'N/A'}
              </Text>
            </View>

            {/* Show refund information if refund transaction exists and has valid data */}
            {sessionData.refundTxn &&
              sessionData.refundTxn.paymentStatus &&
              sessionData.refundTxn.uniqueTxnId && (
                <>
                  <View style={styles.paymentStatusRow}>
                    <Text style={styles.infoLabel}>Refund Status :</Text>
                    <View style={getRefundStatusStyle(sessionData.refundTxn.paymentStatus)}>
                      <Text style={styles.refundStatusText}>{sessionData.refundTxn.paymentStatus}</Text>
                    </View>
                  </View>

                  <View style={styles.sessionIdRow}>
                    <Text style={styles.infoLabel}>Refund ID :</Text>
                    <Text style={styles.sessionIdValue}>
                      {sessionData.refundTxn.uniqueTxnId}
                    </Text>
                  </View>
                </>
              )}

            <TouchableOpacity style={styles.termsContainer} onPress={() => navigation.navigate('RefundPolicy')}>
              <Text style={styles.termsText}>Refund & Cancellation Policy: </Text>
              <Text style={styles.termsLink}>View Policy</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Bottom Action Buttons */}
      {isUpcoming && (canReschedule || canCancel) && (
        <View style={styles.bottomButtons}>
          {canReschedule && (
            <FilledButton
              title="Reschedule a Meeting"
              onPress={handleRescheduleClick}
              style={{ paddingVertical: 14 }}
            />
          )}
          {canCancel && (
            <OutlinedButton
              title={cancelling ? "Cancelling..." : "Cancel a Meeting"}
              onPress={handleCancelClick}
              style={{ paddingVertical: 14 }}
              disabled={cancelling}
            />
          )}
        </View>
      )}

      {/* Bottom Action Buttons for Past Sessions */}
      {!isUpcoming && (
        <View style={styles.bottomButtons}>
          {/* Only show Add Review button if no review exists and user is a seeker */}
          {(!sessionReview || (Array.isArray(sessionReview) && sessionReview.length === 0)) && !sessionData?.isExpert && (
            <FilledButton
              title="Add a Review"
              onPress={handleAddReview}
              style={{ paddingVertical: 14 }}
            />
          )}
          {/* Only show Request Refund button if:
              1. Session is not cancelled (cancelled sessions get automatic refunds)
              2. No valid refund transaction exists */}
          {!isCancelled && (!sessionData?.refundTxn ||
            !sessionData?.refundTxn?.paymentStatus ||
            !sessionData?.refundTxn?.uniqueTxnId) ? (
            <OutlinedButton
              title="Request Refund"
              onPress={handleRequestRefund}
              style={{ paddingVertical: 14 }}
            />
          ) : null}
        </View>
      )}

      {/* Reschedule Confirmation Modal */}
      <RescheduleConfirmationModal
        visible={showRescheduleModal}
        onClose={handleCloseModal}
        onReschedule={handleReschedule}
        onCancel={handleCancelSession}
      />

      {/* Session Cancelled Success Modal */}
      <SessionCancelledModal
        visible={showCancelledModal}
        onClose={handleCloseCancelledModal}
        expertName={`${sessionData?.firstName} ${sessionData?.lastName}`}
        sessionType={sessionData?.sessionType || 'session'}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backButton: {
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 18,
  },
  backIcon: {
    width: 12,
    height: 20,
    tintColor: COLORS.titleWhite,
  },
  headerTitle: {
    color: COLORS.titleWhite,
    fontSize: 20,
    letterSpacing: 0.5,
    fontWeight: '500',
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
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  retryButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  profileCard: {
    flexDirection: 'row',
    borderRadius: 12,
    marginTop: 22,
    marginBottom: 12,
    gap: 18,
  },
  avatarRatingSection: {
    flexDirection: 'column',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  nameButtonsSection: {
    flex: 1,
  },
  nameContainer: {
    marginBottom: 12,
  },
  cardAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: COLORS.buttonBackground,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  cardUserName: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
    marginRight: 6,
  },
  cardBadge: {
    width: 16,
    height: 16,
    tintColor: COLORS.buttonBackground,
  },
  hostLabel: {
    color: COLORS.supportText,
    fontSize: 12,
    fontWeight: '400',
  },
  ratingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.ratingBackground,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginTop: 2,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: COLORS.buttonBackground,
  },
  cardRatingText: {
    color: COLORS.buttonBackground,
    fontSize: 14,
    fontWeight: '400',
    marginRight: 4,
  },
  starIcon: {
    width: 12,
    height: 12,
    tintColor: COLORS.buttonBackground,
  },
  cardButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  joinButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    flex: 1,
    alignItems: 'center',
  },
  joinButtonDisabled: {
    backgroundColor: '#666',
    opacity: 1,
  },
  joinButtonText: {
    color: COLORS.textWhite,
    fontSize: 14,
    fontWeight: '500',
  },
  joinButtonTextDisabled: {
    color: COLORS.textWhite,
  },
  profileButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.buttonBackground,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    flex: 1,
    alignItems: 'center',
  },
  profileButtonText: {
    color: COLORS.buttonBackground,
    fontSize: 14,
    fontWeight: '500',
  },
  tabContainer: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: COLORS.buttonBackground,
  },
  tabText: {
    color: COLORS.textValue,
    fontSize: 16,
    fontWeight: '400',
  },
  activeTabText: {
    color: COLORS.buttonBackground,
    fontWeight: '500',
  },
  sessionInfo: {
    flex: 1,
  },
  sectionTitle: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    gap: 12,
    marginBottom: 6,
  },
  infoLabel: {
    color: COLORS.labelText,
    fontSize: 14,
    fontWeight: '400',
  },
  infoValue: {
    color: COLORS.textWhite,
    fontSize: 14,
    fontWeight: '400',
    flex: 1,
  },
  sessionIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 12,
  },
  sessionIdValue: {
    color: COLORS.textWhite,
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  termsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  termsText: {
    color: COLORS.textValue,
    fontSize: 14,
    fontWeight: '400',
    marginTop: 12,
  },
  termsLink: {
    color: '#2759EF',
    fontSize: 14,
    fontWeight: '400',
    textDecorationLine: 'underline',
    marginTop: 12,
  },
  paymentInfo: {
    flex: 1,
  },
  paymentStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 6,
  },
  statusContainer: {
    backgroundColor: '#00E50080',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  statusContainerUpcoming: {
    backgroundColor: '#1AAFFF66',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  statusText: {
    color: '#E3DDFD',
    fontSize: 12,
    fontWeight: '500',
  },
  refundStatusContainer: {
    backgroundColor: '#FFB80080',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  refundStatusText: {
    color: '#E3DDFD',
    fontSize: 12,
    fontWeight: '500',
  },
  failedStatusContainer: {
    backgroundColor: '#FF000066',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  ongoingStatusContainer: {
    backgroundColor: '#00BFFF66',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  pendingStatusContainer: {
    backgroundColor: '#E5C60066',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  comingSoonText: {
    color: COLORS.supportText,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 40,
  },
  bottomButtons: {
    flexDirection: 'column',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  verticalButtonSpacer: {
    height: 16,
  },
  cancelButton: {
    width: '100%',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  cancelButtonText: {
    color: COLORS.supportText,
    fontSize: 16,
    fontWeight: '400',
  },
});

export default SessionDetailsPage; 