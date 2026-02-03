import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    BackHandler,
    FlatList,
    Image,
    RefreshControl,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BadgeImage } from '../../../src/assets/icons';
import { ChatItemSkeleton } from '../../../src/components/ui/skeleton';
import { COLORS } from '../../../src/constants/Colors';
import { useChatList } from '../../../src/hooks/useChatList';
import { useToken } from '../../../src/hooks/useToken';
import { ChatItem } from '../../../src/interfaces/chat.interface';
import { ChatMessage as ChatSocketMessage, UserJoinedData, UserLeftData } from '../../../src/interfaces/chatSocketService.interface';
import { getProfileService, getSessionsService } from '../../../src/services';
import { chatSocketService } from '../../../src/socketService';
import { setSelectedChat } from '../../../src/store/slices/chatSlice';
import { setUserData } from '../../../src/store/slices/userSlice';
import { RootState } from '../../../src/store/store';
import logger from '../../../src/utils/logger';

const ChatItemComponent: React.FC<{ item: ChatItem; onPress: () => void; accessToken: string | null; userId: string | null }> = ({ item, onPress, accessToken, userId }) => {
  const navigation = useNavigation();
  const [isVideoSession, setIsVideoSession] = useState<boolean | null>(null);
  const [loadingSessionType, setLoadingSessionType] = useState(false);
  
  // Determine if the message is from the current user
  const isMessageFromCurrentUser = userId && item.sender && item.sender.toString() === userId.toString();

  // Check if this is a video session
  useEffect(() => {
    const checkSessionType = async () => {
      try {
        setLoadingSessionType(true);
        if (!accessToken) return;

        const sessionsService = getSessionsService();
        const response = await sessionsService.getSession(item.sessionId, accessToken);
        const sessionType = response.getSession.sessionType.toLowerCase();
        setIsVideoSession(sessionType === 'video');
      } catch (error) {
        logger.error('Error checking session type', {
          component: 'Chat.index.ChatItemComponent',
          action: 'checkSessionType',
          sessionId: item.sessionId,
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
        setIsVideoSession(false);
      } finally {
        setLoadingSessionType(false);
      }
    };

    checkSessionType();
  }, [item.sessionId]);

  const renderMessageContent = () => {
    // Only show ticks for messages from the current user
    // Blue tick (#7C9AFF) when read, white tick when not read
    const showTick = isMessageFromCurrentUser;
    const tickColor = item.isRead ? '#7C9AFF' : COLORS.textWhite;
    
    if (item.messageType === 'image') {
      return (
        <View style={styles.messageContainer}>
          {showTick && (
            <View style={styles.tickContainer}>
              <Icon 
                name="checkmark-done" 
                size={14} 
                color={tickColor}
              />
            </View>
          )}
          <Icon 
            name="image" 
            size={16} 
            color={COLORS.supportText} 
            style={styles.mediaIcon}
          />
          <Text style={[styles.lastMessage, !item.isOnline && styles.lastMessageOnly]} numberOfLines={1} ellipsizeMode="tail">
            {item.mediaInfo?.name || 'Image'}
          </Text>
        </View>
      );
    } else if (item.messageType === 'voice') {
      return (
        <View style={styles.messageContainer}>
          {showTick && (
            <View style={styles.tickContainer}>
              <Icon 
                name="checkmark-done" 
                size={14} 
                color={tickColor}
              />
            </View>
          )}
          <Icon 
            name="mic" 
            size={16} 
            color={COLORS.supportText} 
            style={styles.mediaIcon}
          />
          <Text style={[styles.lastMessage, !item.isOnline && styles.lastMessageOnly]} numberOfLines={1} ellipsizeMode="tail">
            {item.mediaInfo?.name || 'Voice Message'}
          </Text>
        </View>
      );
    } else if (item.messageType === 'document') {
      return (
        <View style={styles.messageContainer}>
          {showTick && (
            <View style={styles.tickContainer}>
              <Icon 
                name="checkmark-done" 
                size={14} 
                color={tickColor}
              />
            </View>
          )}
          <Icon 
            name="document-text" 
            size={16} 
            color={COLORS.supportText} 
            style={styles.mediaIcon}
          />
          <Text style={[styles.lastMessage, !item.isOnline && styles.lastMessageOnly]} numberOfLines={1} ellipsizeMode="tail">
            {item.mediaInfo?.name || 'Document'}
          </Text>
        </View>
      );
    } else {
      return (
        <View style={styles.messageContainer}>
          {showTick && (
            <View style={styles.tickContainer}>
              <Icon 
                name="checkmark-done" 
                size={14} 
                color={tickColor}
              />
            </View>
          )}
          <Text style={[styles.lastMessage, !item.isOnline && styles.lastMessageOnly]} numberOfLines={1} ellipsizeMode="tail">
            {item.lastMessage}
          </Text>
        </View>
      );
    }
  };

  return (
    <TouchableOpacity style={styles.chatItem} onPress={onPress}>
      <View style={styles.avatarContainer}>
        {item.avatar ? (
          <Image source={{ uri: item.avatar }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.buttonBackground }]}>
            <Icon name="person" size={28} color={COLORS.textWhite} />
          </View>
        )}
        {item.isOnline && <View style={styles.onlineIndicator} />}
      </View>
      
      <View style={styles.chatContent}>
        <View style={styles.chatHeader}>
          <View style={styles.nameContainer}>
            <Text style={styles.name}>{item.name}</Text>
            {item.isVerified && (
              <View style={{marginLeft: 6}}>
                <Image source={BadgeImage} style={styles.verifiedIcon} />
              </View>
            )}
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.timestamp}>{item.timestamp}</Text>
            {/* {isVideoSession && (
              <TouchableOpacity 
                style={styles.joinCallButton} 
                onPress={handleJoinCall}
                disabled={loadingSessionType}
              >
                {loadingSessionType ? (
                  <ActivityIndicator size="small" color={COLORS.textWhite} />
                ) : (
                  <Text style={styles.joinCallText}>Join Call</Text>
                )}
              </TouchableOpacity>
            )} */}
          </View>
        </View>
        
        <View style={styles.messageRow}>
          <View style={styles.messageContentWrapper}>
            {item.isOnline && <Text style={styles.activeNow}>Active Now</Text>}
            {renderMessageContent()}
          </View>
          {item.unreadCount && (
            <View style={[styles.unreadBadge, item.isOnline && {marginTop: 10}]}>
              <Text style={styles.unreadCount}>{item.unreadCount}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default function ChatScreen() {
  const [activeTab, setActiveTab] = useState<'ongoing' | 'past'>('ongoing');
  const [refreshing, setRefreshing] = useState(false);
  const [hasAttemptedFetch, setHasAttemptedFetch] = useState<{ ongoing: boolean; past: boolean }>({ ongoing: false, past: false });
  const [initialDataLoaded, setInitialDataLoaded] = useState(false);
  const [lastReloadTime, setLastReloadTime] = useState(0);
  const [isReloading, setIsReloading] = useState(false);
  const [isFirstFocus, setIsFirstFocus] = useState(true);
  const navigation = useNavigation();
  const activeTabRef = React.useRef<'ongoing' | 'past'>('ongoing');
  const isNavigatingRef = React.useRef(false);
  
  // Use centralized token management
  const { accessToken, validateAccessToken } = useToken();
  const dispatch = useDispatch();
  
  const { userId } = useSelector((state: RootState) => state.user);
  const profileService = getProfileService();
  
  const { 
    activeChats, 
    pastChats, 
    loading, 
    loadingMore,
    error, 
    activeHasMore,
    pastHasMore,
    fetchActiveChats, 
    fetchPastChats 
  } = useChatList();
  
  // Update ref when activeTab changes
  React.useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  // Get chats based on active tab
  // Remove duplicates based on sessionId before displaying (extra safety layer)
  // Use useMemo to optimize performance and prevent unnecessary re-renders
  const activeChatsUnique = useMemo(() => 
    activeChats.filter((chat, index, self) =>
      index === self.findIndex((c) => c.sessionId === chat.sessionId)
    ),
    [activeChats]
  );
  
  const pastChatsUnique = useMemo(() =>
    pastChats.filter((chat, index, self) =>
      index === self.findIndex((c) => c.sessionId === chat.sessionId)
    ),
    [pastChats]
  );
  
  const chats = useMemo(() => 
    activeTab === 'ongoing' ? activeChatsUnique : pastChatsUnique,
    [activeTab, activeChatsUnique, pastChatsUnique]
  );
  
  const hasMore = activeTab === 'ongoing' ? activeHasMore : pastHasMore;

  // Determine if we should show skeleton: loading OR haven't fetched this tab yet
  // Check if we have data for current tab - if no data and haven't attempted fetch, show skeleton
  const currentTabHasData = activeTab === 'ongoing' ? activeChats.length > 0 : pastChats.length > 0;
  const currentTabAttempted = activeTab === 'ongoing' ? hasAttemptedFetch.ongoing : hasAttemptedFetch.past;
  // Show skeleton if: loading OR (no data AND haven't attempted fetch AND have accessToken)
  // This ensures skeleton shows until we have data OR until fetch completes (loading becomes false)
  // Also show skeleton if we attempted fetch but still loading (to handle the async gap)
  const shouldShowSkeleton = loading || (!currentTabHasData && (!currentTabAttempted || loading) && accessToken);

  // Fetch user profile to ensure userId is available
  useEffect(() => {
    const fetchUserProfile = async () => {
      if (!accessToken || userId) return; // Skip if already have userId
      
      try {
        const data = await profileService.getUserProfile(accessToken);
        if (data?.me) {
          dispatch(setUserData({
            userId: data.me.userId || '',
            firstName: data.me.firstName || '',
            lastName: data.me.lastName || '',
            dateOfBirth: data.me.dateOfBirth || '',
            gender: data.me.gender || '',
            email: data.me.email || '',
            bio: data.me.bio || '',
            city: data.me.city || '',
            state: data.me.state || '',
            country: data.me.country || '',
            designation: data.me.designation || '',
            yearsOfExperience: data.me.yearsOfExperience || 0,
            currentOrganization: data.me.currentOrganization || '',
            expertise: data.me.expertise || null,
            linkedinLink: data.me.linkedinLink || '',
            websiteLink: data.me.websiteLink || '',
            xLink: data.me.xLink || '',
            youtubeLink: data.me.youtubeLink || '',
            instagramLink: data.me.instagramLink || '',
            facebookLink: data.me.facebookLink || '',
            chatRate: data.me.chatRate || 0,
            videoRate: data.me.videoRate || 0,
            wisetalkVerified: data.me.wisetalkVerified || false,
            profileCompletion: data.me.profileCompletion || null,
            completeProfilePath: data.me.completeProfilePath || null,
            wallet: data.me.wallet || null,
          }));
        }
      } catch (error) {
        logger.error('Error fetching user profile in chat', {
          component: 'Chat.index',
          action: 'fetchUserProfile',
          hasAccessToken: !!accessToken,
          hasUserId: !!userId,
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
      }
    };
    
    fetchUserProfile();
  }, [accessToken, userId, dispatch]);

  // Set up socket connection and event listeners (with fallback connection)
  useEffect(() => {
    if (!accessToken) return;
    
    const setupSocketConnection = async () => {
      try {
        // Check if socket is already connected
        const isConnected = chatSocketService.isConnected();
        
        if (isConnected) {
          logger.log('Chat socket already connected, reusing existing connection', {
            component: 'Chat.index',
            action: 'setupSocketConnection',
            socketId: chatSocketService.getSocketId()
          });
        } else {
          // Fallback: Connect socket if not already connected
          logger.log('Chat socket not connected, establishing connection', {
            component: 'Chat.index',
            action: 'setupSocketConnection',
            hasAccessToken: !!accessToken
          });
          
          await chatSocketService.connectToChatSocket(accessToken);
          
          logger.log('Chat socket connected successfully from chat screen', {
            component: 'Chat.index',
            action: 'setupSocketConnection',
            socketId: chatSocketService.getSocketId()
          });
        }
        
        // Set up socket event listeners
        logger.log('Setting up chat socket event listeners', {
          component: 'Chat.index',
          action: 'setupSocketConnection',
          hasAccessToken: true,
          userId
        });
        
        chatSocketService.onChatMessage((message: ChatSocketMessage) => {
          logger.debug('Received chat message', {
            component: 'Chat.index',
            action: 'onChatMessage',
            messageId: message._id,
            sessionId: message.sessionId
          });
          // Handle incoming messages here
          // You might want to refresh the chat list or update specific chat
        });
        
        chatSocketService.onUserJoined((data: UserJoinedData) => {
          logger.debug('User joined chat', {
            component: 'Chat.index',
            action: 'onUserJoined',
            sessionId: data.sessionId,
            userId: data.userId
          });
        });
        
        chatSocketService.onUserLeft((data: UserLeftData) => {
          logger.debug('User left chat', {
            component: 'Chat.index',
            action: 'onUserLeft',
            sessionId: data.sessionId,
            userId: data.userId
          });
        });
        
        // Remove existing notification listener to prevent duplicates
        chatSocketService.offNotification();
        
        // Listen for notification events to refresh chat list
        chatSocketService.onNotification(() => {
          logger.debug('Notification event received, refreshing chat list', {
            component: 'Chat.index',
            action: 'onNotification',
            activeTab: activeTabRef.current
          });
          // Refresh the chat list for the current active tab
          if (activeTabRef.current === 'ongoing') {
            fetchActiveChats();
          }
        });
        
        logger.log('Chat socket event listeners set up successfully', {
          component: 'Chat.index',
          action: 'setupSocketConnection'
        });
      } catch (error) {
        logger.error('Failed to setup chat socket connection', {
          component: 'Chat.index',
          action: 'setupSocketConnection',
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
      }
    };
    
    setupSocketConnection();
    
    // Cleanup function to remove event listeners when component unmounts
    return () => {
      logger.debug('Cleaning up chat socket event listeners', {
        component: 'Chat.index',
        action: 'useEffect.cleanup'
      });
      // Remove notification listener
      chatSocketService.offNotification();
      // Note: We don't disconnect the socket here as it's managed globally
      // We just clean up the event listeners
    };
  }, [accessToken, userId, fetchActiveChats, fetchPastChats]);

  const handleChatPress = (chatItem: ChatItem) => {
    // Prevent multiple rapid navigations
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping chat press', {
        component: 'Chat.index',
        action: 'handleChatPress',
        chatId: chatItem.id
      });
      return;
    }
    
    isNavigatingRef.current = true;
    
    // Store the selected chat in Redux
    dispatch(setSelectedChat(chatItem));
    
    // Join the chat session only for ongoing chats
    const sessionId = chatItem.sessionId;
    if (activeTab === 'ongoing' && !isNaN(sessionId)) {
      joinChatSession(sessionId);
    }
    
    // Navigate to individual chat screen
    navigation.navigate('ChatDetail', { id: chatItem.id });
    
    // Reset navigation guard after a longer delay to prevent double navigation during loading
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 2000); // Increased from 500ms to 2000ms
  };

  const joinChatSession = async (sessionId: number) => {
    try {
      logger.log('Joining chat session', {
        component: 'Chat.index',
        action: 'joinChatSession',
        sessionId
      });
      await chatSocketService.joinChatSession(sessionId);
      logger.log('Successfully joined chat session', {
        component: 'Chat.index',
        action: 'joinChatSession',
        sessionId
      });
    } catch (error) {
      logger.error('Failed to join chat session', {
        component: 'Chat.index',
        action: 'joinChatSession',
        sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  const handleBookSession = () => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping book session', {
        component: 'Chat.index',
        action: 'handleBookSession'
      });
      return;
    }
    
    isNavigatingRef.current = true;
    navigation.navigate('Experts');
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 500);
  };

  // Load more handler
  const handleLoadMore = () => {
    if (!loadingMore && hasMore) {
      if (activeTab === 'ongoing') {
        fetchActiveChats(true);
      } else {
        fetchPastChats(true);
      }
    }
  };

  // Pull to refresh handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (activeTab === 'ongoing') {
        await fetchActiveChats();
      } else {
        await fetchPastChats();
      }
    } finally {
      setRefreshing(false);
    }
  }, [activeTab, fetchActiveChats, fetchPastChats]);



  useEffect(() => {
    // Only fetch if we haven't attempted fetch for this tab yet
    const currentTabAttempted = activeTab === 'ongoing' ? hasAttemptedFetch.ongoing : hasAttemptedFetch.past;
    const currentTabHasData = activeTab === 'ongoing' ? activeChats.length > 0 : pastChats.length > 0;
    
    // Only fetch if we haven't attempted fetch for this tab yet
    if (!currentTabAttempted && !currentTabHasData && !loading && accessToken) {
      const fetchData = async () => {
        if (activeTab === 'ongoing') {
          await fetchActiveChats();
          // Set hasAttemptedFetch AFTER fetch completes
          setHasAttemptedFetch(prev => ({ ...prev, ongoing: true }));
        } else {
          await fetchPastChats();
          setHasAttemptedFetch(prev => ({ ...prev, past: true }));
        }
        // Mark initial data as loaded after first fetch
        setInitialDataLoaded(true);
      };
      fetchData();
    }
  }, [activeTab, fetchActiveChats, fetchPastChats, hasAttemptedFetch, activeChats.length, pastChats.length, accessToken, loading]);

  // Background refresh when page comes into focus
  // Always refresh when navigating back (after first focus) to ensure latest messages are shown
  useFocusEffect(
    useCallback(() => {
      // On first app open/first focus, don't do background refresh - let initial load handle it
      if (isFirstFocus) {
        logger.debug('Skipping background refresh - first focus', {
          component: 'Chat.index',
          action: 'useFocusEffect',
          isFirstFocus
        });
        setIsFirstFocus(false);
        return;
      }

      // Skip if already reloading to prevent duplicate requests
      if (isReloading) {
        logger.debug('Skipping background reload - already reloading', {
          component: 'Chat.index',
          action: 'useFocusEffect',
          isReloading
        });
        return;
      }

      // Skip if no access token
      if (!accessToken) {
        logger.debug('No token available for background refresh', {
          component: 'Chat.index',
          action: 'useFocusEffect'
        });
        return;
      }

      const now = Date.now();
      const timeSinceLastReload = now - lastReloadTime;
      const minReloadInterval = 1000; // 1 second minimum between reloads (very short for chat to keep messages fresh)
      
      // Small throttle to prevent rapid-fire refreshes, but allow frequent updates
      if (timeSinceLastReload < minReloadInterval) {
        logger.debug('Skipping background reload - too soon', {
          component: 'Chat.index',
          action: 'useFocusEffect',
          timeSinceLastReload
        });
        return;
      }
      
      logger.log('Chat page focused - refreshing chat list', {
        component: 'Chat.index',
        action: 'useFocusEffect',
        activeTab
      });
      
      const backgroundReload = async () => {
        setIsReloading(true);
        setLastReloadTime(now);
        
        try {
          // Refresh chat list to get latest messages
          logger.log('Starting background refresh', {
            component: 'Chat.index',
            action: 'backgroundReload',
            activeTab
          });

          if (activeTab === 'ongoing') {
            await fetchActiveChats();
          } else {
            await fetchPastChats();
          }

          logger.log('Chats refreshed successfully', {
            component: 'Chat.index',
            action: 'backgroundReload',
            activeTab
          });

        } catch (error) {
          logger.error('Error in background reload', {
            component: 'Chat.index',
            action: 'backgroundReload',
            error: error instanceof Error ? error.message : String(error),
            errorStack: error instanceof Error ? error.stack : undefined
          });
        } finally {
          setIsReloading(false);
        }
      };

      // Execute background reload when page comes into focus (always after first focus)
      backgroundReload();
      
      // Cleanup function
      return () => {
        // This runs when the screen loses focus (user navigates to chat detail)
      };
    }, [isFirstFocus, lastReloadTime, isReloading, accessToken, activeTab, fetchActiveChats, fetchPastChats])
  );

  const renderChatItem = ({ item }: { item: ChatItem }) => (
    <ChatItemComponent 
      item={item} 
      onPress={() => handleChatPress(item)} 
      accessToken={accessToken}
      userId={userId || null}
    />
  );

  const renderFooter = () => {
    if (loadingMore && chats.length > 0) {
      return (
        <View style={{ paddingVertical: 10 }}>
          <ActivityIndicator size="small" color={COLORS.buttonBackground} />
        </View>
      );
    }
    return null;
  };

  const handleBackPress = () => {
    logger.log('Navigating back from chat page', {
      component: 'Chat.index',
      action: 'handleBackPress'
    });
    navigation.navigate('MainTabs');
  };

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true;
    });

    return () => backHandler.remove();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'ongoing' && styles.activeTab]}
          onPress={() => setActiveTab('ongoing')}
        >
          <Text style={[styles.tabText, activeTab === 'ongoing' && styles.activeTabText]}>
            Ongoing Chat
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.tab, activeTab === 'past' && styles.activeTab]}
          onPress={() => setActiveTab('past')}
        >
          <Text style={[styles.tabText, activeTab === 'past' && styles.activeTabText]}>
            Past Chat
          </Text>
        </TouchableOpacity>
      </View>
      
      {/* Chat List */}
      {shouldShowSkeleton ? (
        <View style={styles.listContainer}>
          <ChatItemSkeleton count={8} />
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => activeTab === 'ongoing' ? fetchActiveChats() : fetchPastChats()}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : chats.length === 0 ? (
        (!loading && currentTabAttempted) ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No Chats Available</Text>
            <Text style={styles.emptyMessage}>
              There are no chats available. Please book a session to start chatting with experts.
            </Text>
            <TouchableOpacity style={styles.bookSessionButton} onPress={handleBookSession}>
              <Text style={styles.bookSessionButtonText}>Book a Session</Text>
            </TouchableOpacity>
          </View>
        ) : null
      ) : (
        <FlatList
          data={chats}
          renderItem={renderChatItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={loading && chats.length > 0 ? () => <ChatItemSkeleton count={3} /> : renderFooter}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.textValue}
              colors={[COLORS.textValue]}
              progressBackgroundColor={COLORS.background}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: 24,
    marginTop: 20,
    marginBottom: 24,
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
    color: COLORS.textValue,
    fontSize: 16,
    fontWeight: '400',
  },
  activeTabText: {
    color: COLORS.textWhite,
  },
  listContainer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#140D36',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#4b5563',
    borderWidth: 2,
    borderColor: COLORS.buttonBackground,
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#3BDB05',
    borderWidth: 2,
    borderColor: COLORS.cardBackground,
  },
  chatContent: {
    flex: 1,
    marginLeft: 12,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  name: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  verifiedIcon: {
    width: 16,
    height: 16,
    tintColor: COLORS.buttonBackground,
  },
  timestamp: {
    color: '#8A84A3',
    fontSize: 14,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  joinCallButton: {
    backgroundColor: COLORS.buttonBackground,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 10,
  },
  joinCallText: {
    color: COLORS.textWhite,
    fontSize: 12,
    fontWeight: '600',
  },
  messageRow: {
    marginTop: -2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  messageContentWrapper: {
    flex: 1,
    marginRight: 14,
  },
  activeNow: {
    color: '#7164A7',
    fontSize: 10,
    fontWeight: '500',
    marginBottom: 4,
  },
  messageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tickContainer: {
    marginRight: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lastMessage: {
    color: COLORS.supportText,
    fontSize: 14,
  },
  lastMessageOnly: {
    marginTop: 2,
  },
  unreadBadge: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 4,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    marginTop: 2,
    marginLeft: 14,
  },
  unreadCount: {
    color: COLORS.textWhite,
    fontSize: 12,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.textWhite,
    fontSize: 16,
    marginTop: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  errorText: {
    color: COLORS.textWhite,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: COLORS.buttonBackground,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyTitle: {
    color: COLORS.textWhite,
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  emptyMessage: {
    color: COLORS.supportText,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  bookSessionButton: {
    backgroundColor: COLORS.buttonBackground,
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 8,
  },
  bookSessionButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  mediaIcon: {
    marginRight: 6,
  },
}); 