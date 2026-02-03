import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { ChatItem, ChatMessageFromSession, ChatState } from '../../interfaces/chat.interface';
import { ChatMessage } from '../../interfaces/chatSocketService.interface';
import { getChatService } from '../../services';
import logger from '../../utils/logger';

const initialState: ChatState = {
  selectedChat: null,
  chatMessages: [],
  loading: false,
  error: null,
};

export const fetchChatMessages = createAsyncThunk<
  ChatMessageFromSession[],
  { sessionId: number; accessToken: string; lastMessageId?: string },
  { rejectValue: string }
>('chat/fetchChatMessages', async ({ sessionId, accessToken, lastMessageId }, { rejectWithValue }) => {
  try {
    logger.log('fetchChatMessages called for session', {
      component: 'chatSlice',
      action: 'fetchChatMessages',
      sessionId: sessionId,
      hasAccessToken: !!accessToken,
      lastMessageId: lastMessageId
    });
    
    const chatService = getChatService();
    const response = await chatService.getChatsFromSession(sessionId, accessToken, lastMessageId);
    
    logger.debug('fetchChatMessages response received', {
      component: 'chatSlice',
      action: 'fetchChatMessages',
      sessionId: sessionId,
      messagesCount: response.getChatsFromSession.messages.length
    });
    
    return response.getChatsFromSession.messages;
  } catch (error) {
    logger.error('fetchChatMessages error', {
      component: 'chatSlice',
      action: 'fetchChatMessages',
      sessionId: sessionId,
      error: error instanceof Error ? error.message : 'Unknown error',
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return rejectWithValue('Failed to fetch chat messages');
  }
});

export const sendChatMessage = createAsyncThunk<
  { ok: boolean; data?: ChatMessage; error?: string },
  { sessionId: number; message?: string; images?: { name: string; path: string; url: string }[]; documents?: { name: string; path: string; url: string }[]; voice?: { name: string; path: string; url: string } },
  { rejectValue: string }
>('chat/sendChatMessage', async ({ sessionId, message, images, documents, voice }, { rejectWithValue, dispatch }) => {
  try {
    const payload = {
      sessionId,
      message: message || null, // Always include message field, null if empty/undefined
      ...(images && { images }),
      ...(documents && { documents }),
      ...(voice && { voice })
    };

    logger.debug('Final payload for send message socket', {
      component: 'chatSlice',
      action: 'sendChatMessage',
      sessionId: sessionId,
      hasMessage: !!message,
      hasImages: !!(images && images.length > 0),
      hasDocuments: !!(documents && documents.length > 0),
      hasVoice: !!voice
    });
    
    // Lazy import to avoid circular dependency
    const { chatSocketService } = await import('../../socketService');
    const response = await chatSocketService.sendSessionMessage(payload);
    logger.debug('Send message response received', {
      component: 'chatSlice',
      action: 'sendChatMessage',
      sessionId: sessionId,
      responseOk: response.ok,
      hasData: !!response.data
    });
    if (!response.ok) {
      return rejectWithValue(response.error || 'Failed to send message');
    }
    
    // Return the response data for the component to handle
    return {
      ok: response.ok,
      data: response.data,
      error: response.error
    };
  } catch (error) {
    return rejectWithValue('Failed to send chat message');
  }
});

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setSelectedChat: (state, action: { payload: ChatItem }) => {
      state.selectedChat = action.payload;
      state.chatMessages = [];
      state.error = null;
    },
    updateSelectedChat: (state, action: { payload: Partial<ChatItem> }) => {
      if (state.selectedChat) {
        state.selectedChat = { ...state.selectedChat, ...action.payload };
      }
    },
    clearSelectedChat: (state) => {
      state.selectedChat = null;
      state.chatMessages = [];
      state.error = null;
    },
    addMessage: (state, action: { payload: ChatMessageFromSession }) => {
      state.chatMessages.push(action.payload);
    },
    addSessionMessage: (state, action: { payload: ChatMessage }) => {
      logger.debug('Adding session message to store', {
        component: 'chatSlice',
        action: 'addSessionMessage',
        messageId: action.payload._id,
        sessionId: action.payload.sessionId
      });
      
      // Transform ChatMessage to ChatMessageFromSession format
      const transformedMessage: ChatMessageFromSession = {
        _id: action.payload._id, // Store the MongoDB _id
        sessionId: action.payload.sessionId,
        sender: action.payload.sender || 0, // Convert number to string
        message: action.payload.message,
        updatedAt: action.payload.updatedAt, // Use updatedAt instead of timestamp
        read: action.payload.read,
        receiver: action.payload.receiver || 0, // Convert number to string
        roomCode: action.payload.roomCode || '', // Use roomCode from payload
        images: action.payload.images || undefined, // Handle null case
        documents: action.payload.documents || undefined, // Handle null case
        voice: action.payload.voice || undefined // Handle voice field
      };
      
      // Add to the end of the array for chronological order (newest at bottom)
      state.chatMessages.push(transformedMessage);
      logger.debug('Session message added to store', {
        component: 'chatSlice',
        action: 'addSessionMessage',
        messageId: action.payload._id,
        totalMessages: state.chatMessages.length,
        hasImages: !!transformedMessage.images,
        hasDocuments: !!transformedMessage.documents,
        hasVoice: !!transformedMessage.voice
      });
    },
    addOlderMessages: (state, action: { payload: ChatMessageFromSession[] }) => {
      // Prepend older messages to the beginning of the array
      state.chatMessages.unshift(...action.payload);
      logger.debug('Added older messages to store', {
        component: 'chatSlice',
        action: 'addOlderMessages',
        addedCount: action.payload.length,
        totalMessages: state.chatMessages.length
      });
    },
    updateMessageReadStatus: (state, action: { payload: { _id: string; read: boolean; updatedAt: string } }) => {
      const { _id, read, updatedAt } = action.payload;
      const messageIndex = state.chatMessages.findIndex(msg => msg._id === _id);
      
      if (messageIndex !== -1) {
        logger.debug('Updating message read status', {
          component: 'chatSlice',
          action: 'updateMessageReadStatus',
          messageId: _id,
          read: read
        });
        state.chatMessages[messageIndex].read = read;
        state.chatMessages[messageIndex].updatedAt = updatedAt;
      } else {
        logger.warn('Message not found for read status update', {
          component: 'chatSlice',
          action: 'updateMessageReadStatus',
          messageId: _id
        });
      }
    },
    updateMessageContent: (state, action: { payload: { _id: string; message: string; updatedAt: string } }) => {
      const { _id, message, updatedAt } = action.payload;
      const messageIndex = state.chatMessages.findIndex(msg => msg._id === _id);
      
      if (messageIndex !== -1) {
        logger.debug('Updating message content', {
          component: 'chatSlice',
          action: 'updateMessageContent',
          messageId: _id,
          messageLength: message.length
        });
        state.chatMessages[messageIndex].message = message;
        state.chatMessages[messageIndex].updatedAt = updatedAt;
      } else {
        logger.warn('Message not found for content update', {
          component: 'chatSlice',
          action: 'updateMessageContent',
          messageId: _id
        });
      }
    },
    deleteMessage: (state, action: { payload: { _id: string } }) => {
      const { _id } = action.payload;
      const messageIndex = state.chatMessages.findIndex(msg => msg._id === _id);
      
      if (messageIndex !== -1) {
        logger.debug('Deleting message from store', {
          component: 'chatSlice',
          action: 'deleteMessage',
          messageId: _id
        });
        state.chatMessages.splice(messageIndex, 1);
      } else {
        logger.warn('Message not found for deletion', {
          component: 'chatSlice',
          action: 'deleteMessage',
          messageId: _id
        });
      }
    },
    clearMessages: (state) => {
      state.chatMessages = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchChatMessages.pending, (state, action) => {
        // Only set loading=true for initial loads, not pagination
        const isPagination = !!action.meta.arg.lastMessageId;
        if (!isPagination) {
          state.loading = true;
        }
        state.error = null;
      })
      .addCase(fetchChatMessages.fulfilled, (state, action) => {
        const isPagination = !!action.meta.arg.lastMessageId;
        
        // Only set loading=false for initial loads
        if (!isPagination) {
          state.loading = false;
        }
        
        logger.log('fetchChatMessages fulfilled', {
          component: 'chatSlice',
          action: 'fetchChatMessages.fulfilled',
          sessionId: action.meta.arg.sessionId,
          messagesCount: action.payload.length,
          isPagination: isPagination
        });
        
        // If this is the initial load (no lastMessageId), replace all messages
        // If this is pagination (with lastMessageId), prepend older messages
        if (isPagination) {
          // Pagination: prepend older messages without affecting loading state
          logger.debug('Prepending older messages (pagination)', {
            component: 'chatSlice',
            action: 'fetchChatMessages.fulfilled',
            sessionId: action.meta.arg.sessionId,
            newMessagesCount: action.payload.length,
            existingMessagesCount: state.chatMessages.length
          });
          state.chatMessages.unshift(...action.payload.reverse());
        } else {
          // Initial load: replace all messages
          logger.debug('Replacing all messages with new data (initial load)', {
            component: 'chatSlice',
            action: 'fetchChatMessages.fulfilled',
            sessionId: action.meta.arg.sessionId
          });
          state.chatMessages = action.payload.reverse();
        }
        logger.debug('Total messages in store after update', {
          component: 'chatSlice',
          action: 'fetchChatMessages.fulfilled',
          sessionId: action.meta.arg.sessionId,
          totalMessages: state.chatMessages.length
        });
        state.error = null;
      })
      .addCase(fetchChatMessages.rejected, (state, action) => {
        // Only set loading=false for initial loads
        const isPagination = !!action.meta.arg.lastMessageId;
        if (!isPagination) {
          state.loading = false;
        }
        state.error = action.payload as string;
      });
  },
});

export const { setSelectedChat, clearSelectedChat, updateSelectedChat, addMessage, addSessionMessage, addOlderMessages, updateMessageReadStatus, updateMessageContent, deleteMessage, clearMessages } = chatSlice.actions;
export default chatSlice.reducer; 