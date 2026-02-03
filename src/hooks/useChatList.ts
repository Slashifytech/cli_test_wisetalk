import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ChatItem, ChatMessage } from '../interfaces/chat.interface';
import { getChatService } from '../services';
import { setActiveChats, setError, setLoading, setLoadingMore, setPastChats } from '../store/slices/chatListSlice';
import { RootState } from '../store/store';
import logger from '../utils/logger';

export const useChatList = () => {
  const dispatch = useDispatch();
  const chatListState = useSelector((state: RootState) => state.chatList);
  const { accessToken } = useSelector((state: RootState) => state.auth);
  const { userId } = useSelector((state: RootState) => state.user);
  const chatService = getChatService();
  const pageSize = 10;

  const transformChatMessage = (message: ChatMessage, index: number): ChatItem => {
    // Use avatar from the message data - the API returns avatar.url
    const avatarUrl = message.avatar?.url || '';

    // Determine message type based on content
    let lastMessage = message.message;
    let messageType: 'text' | 'image' | 'voice' | 'document' = 'text';
    let mediaInfo: { name: string; type: 'image' | 'voice' | 'document' } | undefined = undefined;

    if (message.images && message.images.length > 0) {
      lastMessage = '📸 Image';
      messageType = 'image';
      mediaInfo = {
        name: message.images[0].name,
        type: 'image' as const
      };
    } else if (message.voice && message.voice.name) {
      lastMessage = '🎤 Voice Message';
      messageType = 'voice';
      mediaInfo = {
        name: message.voice.name,
        type: 'voice' as const
      };
    } else if (message.documents && message.documents.length > 0) {
      lastMessage = '📄 Document';
      messageType = 'document';
      mediaInfo = {
        name: message.documents[0].name,
        type: 'document' as const
      };
    }

    // Handle timestamp - check if updatedAt exists, otherwise use current time
    const timestamp = message.updatedAt 
      ? new Date(message.updatedAt).toLocaleTimeString('en-US', { 
          hour: 'numeric', 
          minute: '2-digit',
          hour12: true 
        })
      : new Date().toLocaleTimeString('en-US', { 
          hour: 'numeric', 
          minute: '2-digit',
          hour12: true 
        });

    return {
      id: message.sessionId || `chat-${index}`,
      name: `${message.firstName} ${message.lastName}`,
      avatar: avatarUrl,
      lastMessage: lastMessage,
      timestamp: timestamp,
      updatedAt: message.updatedAt, // Store raw updatedAt for sorting
      unreadCount: message.totalUnread > 0 ? message.totalUnread : undefined,
      isOnline: message.isOnline,
      isVerified: message.wisetalkVerified || false,
      isRead: message.read,
      roomCode: message.roomCode,
      sessionId: parseInt(message.sessionId),
      messageType: messageType,
      mediaInfo: mediaInfo,
      sender: message.sender, // Include sender to determine message ownership
      receiver: message.receiver // Include receiver to determine message ownership
    };
  };

  const fetchActiveChats = useCallback(async (isLoadMore = false) => {
    logger.log('Starting fetchActiveChats', {
      component: 'useChatList',
      action: 'fetchActiveChats',
      isLoadMore: isLoadMore,
      hasAccessToken: !!accessToken,
      userId: userId
    });
    
    if (!accessToken) {
      logger.warn('No access token available for fetching active chats', {
        component: 'useChatList',
        action: 'fetchActiveChats',
        userId: userId
      });
      return;
    }
    try {
      if (isLoadMore) {
        dispatch(setLoadingMore(true));
      } else {
        dispatch(setLoading(true));
      }
      dispatch(setError(null));
      
      const page = isLoadMore ? chatListState.activePage + 1 : 1;
      
      logger.debug('Making GraphQL query for active chats', {
        component: 'useChatList',
        action: 'fetchActiveChats',
        query: 'GET_CHAT_LIST',
        variables: { active: true, page, pageSize }
      });
      
      const response = await chatService.getChatList(accessToken, true, page, pageSize);
      // logger.debug('Raw API response received', {
      //   component: 'useChatList',
      //   action: 'fetchActiveChats',
      //   messagesCount: response.getChatList.messages.length,
      //   page: response.getChatList.page,
      //   total: response.getChatList.total
      // });
      
      const transformedChats: ChatItem[] = response.getChatList.messages.map((message: ChatMessage, index: number) => {
        const transformed = transformChatMessage(message, index);
        return transformed;
      });
      
      dispatch(setActiveChats({
        chats: transformedChats,
        page: response.getChatList.page,
        total: response.getChatList.total,
        pageSize: response.getChatList.pageSize
      }));
      // logger.log('Active chats fetched and stored successfully', {
      //   component: 'useChatList',
      //   action: 'fetchActiveChats',
      //   chatsCount: transformedChats.length,
      //   page: response.getChatList.page,
      //   total: response.getChatList.total
      // });
    } catch (error) {
      logger.error('Error fetching active chats', {
        component: 'useChatList',
        action: 'fetchActiveChats',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      dispatch(setError('Failed to load active chats'));
    } finally {
      if (isLoadMore) {
        dispatch(setLoadingMore(false));
      } else {
        dispatch(setLoading(false));
      }
    }
  }, [dispatch, accessToken, chatService, userId, chatListState.activePage]);

  const fetchPastChats = useCallback(async (isLoadMore = false) => {
    logger.log('Starting fetchPastChats', {
      component: 'useChatList',
      action: 'fetchPastChats',
      isLoadMore: isLoadMore,
      hasAccessToken: !!accessToken,
      userId: userId
    });
    
    if (!accessToken) {
      logger.warn('No access token available for fetching past chats', {
        component: 'useChatList',
        action: 'fetchPastChats',
        userId: userId
      });
      return;
    }
    try {
      if (isLoadMore) {
        dispatch(setLoadingMore(true));
      } else {
        dispatch(setLoading(true));
      }
      dispatch(setError(null));
      
      const page = isLoadMore ? chatListState.pastPage + 1 : 1;
      
      logger.debug('Making GraphQL query for past chats', {
        component: 'useChatList',
        action: 'fetchPastChats',
        query: 'GET_CHAT_LIST',
        variables: { active: false, page, pageSize }
      });
      
      const response = await chatService.getChatList(accessToken, false, page, pageSize);
      // logger.debug('Raw API response received', {
      //   component: 'useChatList',
      //   action: 'fetchPastChats',
      //   messagesCount: response.getChatList.messages.length,
      //   page: response.getChatList.page,
      //   total: response.getChatList.total
      // });
      
      const transformedChats: ChatItem[] = response.getChatList.messages.map((message: ChatMessage, index: number) => {
        const transformed = transformChatMessage(message, index);
        return transformed;
      });
      
      dispatch(setPastChats({
        chats: transformedChats,
        page: response.getChatList.page,
        total: response.getChatList.total,
        pageSize: response.getChatList.pageSize
      }));
      logger.log('Past chats fetched and stored successfully', {
        component: 'useChatList',
        action: 'fetchPastChats',
        chatsCount: transformedChats.length,
        page: response.getChatList.page,
        total: response.getChatList.total
      });
    } catch (error) {
      logger.error('Error fetching past chats', {
        component: 'useChatList',
        action: 'fetchPastChats',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      dispatch(setError('Failed to load past chats'));
    } finally {
      if (isLoadMore) {
        dispatch(setLoadingMore(false));
      } else {
        dispatch(setLoading(false));
      }
    }
  }, [dispatch, accessToken, chatService, userId, chatListState.pastPage]);

  return {
    activeChats: chatListState.activeChats,
    pastChats: chatListState.pastChats,
    loading: chatListState.loading,
    loadingMore: chatListState.loadingMore,
    error: chatListState.error,
    activeHasMore: chatListState.activeHasMore,
    pastHasMore: chatListState.pastHasMore,
    fetchActiveChats,
    fetchPastChats,
  };
}; 