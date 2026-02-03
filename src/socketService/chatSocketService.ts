import { Socket } from 'socket.io-client';
import { ChatMessage, DeleteMessagePayload, DeleteMessageResponse, JoinChatSessionResponse, NotificationData, ReadMessagePayload, ReadMessageResponse, SessionMessagePayload, SessionMessageResponse, UpdateMessagePayload, UpdateMessageResponse, UserJoinedData, UserLeftData } from '../interfaces/chatSocketService.interface';
import logger from '../utils/logger';
import socketServiceInstance from './socketService';

class ChatSocketService {
  private socket: Socket | null = null;

  async connectToChatSocket(accessToken: string): Promise<void> {
    try {
      logger.log('Connecting to chat socket', {
        component: 'ChatSocketService',
        action: 'connectToChatSocket',
        hasAccessToken: !!accessToken
      });
      
      if (!accessToken) {
        logger.warn('No access token provided, skipping chat socket connection', {
          component: 'ChatSocketService',
          action: 'connectToChatSocket'
        });
        return;
      }
      
      // Connect to the socket using the existing socket service
      await socketServiceInstance.connectToSocket('https://qa-socket.wisetalk.io');
      this.socket = socketServiceInstance.getSocket();
      
      if (!this.socket) {
        logger.warn('Socket not available, skipping chat socket setup', {
          component: 'ChatSocketService',
          action: 'connectToChatSocket'
        });
        return;
      }

      logger.log('Chat socket connection setup completed', {
        component: 'ChatSocketService',
        action: 'connectToChatSocket',
        socketId: this.socket.id
      });
    } catch (error) {
      logger.error('Chat socket connection failed', {
        component: 'ChatSocketService',
        action: 'connectToChatSocket',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      // Don't throw error, just log it
    }
  } 

  async joinChatSession(sessionId: number): Promise<JoinChatSessionResponse> {
    return new Promise((resolve, reject) => {
      if (!this.socket || !this.socket.connected) {
        logger.error('Socket not connected, cannot join chat session', {
          component: 'ChatSocketService',
          action: 'joinChatSession',
          sessionId: sessionId,
          socketConnected: false
        });
        reject(new Error('Socket not connected'));
        return;
      }

      logger.log('Attempting to join chat session', {
        component: 'ChatSocketService',
        action: 'joinChatSession',
        sessionId: sessionId
      });

      this.socket.emit('join-chat-session', { sessionId }, (response: JoinChatSessionResponse) => {
        if (response.ok) {
          logger.log('Successfully joined chat session', {
            component: 'ChatSocketService',
            action: 'joinChatSession',
            sessionId: sessionId
          });
          resolve(response);
        } else {
          logger.error('Failed to join chat session', {
            component: 'ChatSocketService',
            action: 'joinChatSession',
            sessionId: sessionId,
            error: response.error || 'Unknown error'
          });
          reject(new Error(response.error || 'Failed to join chat session'));
        }
      });
    });
  }

  onChatMessage(callback: (message: ChatMessage) => void): void {
    if (!this.socket) {
      logger.warn('Socket not connected, cannot listen for chat messages', {
        component: 'ChatSocketService',
        action: 'onChatMessage'
      });
      return;
    }

    this.socket.on('chat-message', callback);
  }

  onUserJoined(callback: (data: UserJoinedData) => void): void {
    if (!this.socket) {
      logger.warn('Socket not connected, cannot listen for user joined events', {
        component: 'ChatSocketService',
        action: 'onUserJoined'
      });
      return;
    }

    this.socket.on('user-joined-chat', callback);
  }

  onUserLeft(callback: (data: UserLeftData) => void): void {
    if (!this.socket) {
      logger.warn('Socket not connected, cannot listen for user left events', {
        component: 'ChatSocketService',
        action: 'onUserLeft'
      });
      return;
    }

    this.socket.on('user-left-chat', callback);
  }

  sendChatMessage(sessionId: number, message: string): void {
    if (!this.socket || !this.socket.connected) {
      logger.warn('Socket not connected, cannot send message', {
        component: 'ChatSocketService',
        action: 'sendChatMessage',
        sessionId: sessionId
      });
      return;
    }

    this.socket.emit('send-chat-message', {
      sessionId,
      message
    });
  }

  sendSessionMessage(payload: SessionMessagePayload): Promise<SessionMessageResponse> {
    return new Promise((resolve, reject) => {
      if (!this.socket || !this.socket.connected) {
        logger.error('Socket not connected, cannot send session message', {
          component: 'ChatSocketService',
          action: 'sendSessionMessage',
          sessionId: payload.sessionId
        });
        reject(new Error('Socket not connected'));
        return;
      }

      logger.debug('Sending session message', {
        component: 'ChatSocketService',
        action: 'sendSessionMessage',
        sessionId: payload.sessionId,
        hasMessage: !!payload.message,
        hasImages: !!(payload.images && payload.images.length > 0),
        hasDocuments: !!(payload.documents && payload.documents.length > 0),
        hasVoice: !!payload.voice
      });

      this.socket.emit('session-message', payload, (response: SessionMessageResponse) => {
        if (response.ok) {
          logger.log('Session message sent successfully', {
            component: 'ChatSocketService',
            action: 'sendSessionMessage',
            sessionId: payload.sessionId,
            messageId: response.data?._id
          });
          resolve(response);
        } else {
          logger.error('Failed to send session message', {
            component: 'ChatSocketService',
            action: 'sendSessionMessage',
            sessionId: payload.sessionId,
            error: response.error || 'Unknown error'
          });
          reject(new Error(response.error || 'Failed to send session message'));
        }
      });
    });
  }

  onSessionMessage(callback: (message: ChatMessage) => void): void {
    if (!this.socket) {
      logger.warn('Socket not connected, cannot listen for session messages', {
        component: 'ChatSocketService',
        action: 'onSessionMessage'
      });
      return;
    }

    logger.debug('Setting up session-message listener', {
      component: 'ChatSocketService',
      action: 'onSessionMessage'
    });
    this.socket.on('session-message', (data) => {
      logger.debug('Raw session-message received', {
        component: 'ChatSocketService',
        action: 'onSessionMessage',
        messageId: data._id,
        sessionId: data.sessionId
      });
      callback(data);
    });
    
    // Also listen for potential other event names
    this.socket.on('new-message', (data) => {
      logger.debug('Raw new-message received', {
        component: 'ChatSocketService',
        action: 'onSessionMessage',
        messageId: data._id,
        sessionId: data.sessionId
      });
      callback(data);
    });
    
    this.socket.on('chat-message', (data) => {
      logger.debug('Raw chat-message received', {
        component: 'ChatSocketService',
        action: 'onSessionMessage',
        messageId: data._id,
        sessionId: data.sessionId
      });
      callback(data);
    });
  }

  // New listener specifically for incoming session messages (no payload sent)
  onIncomingSessionMessage(callback: (message: ChatMessage) => void): void {
    if (!this.socket) {
      logger.warn('Socket not connected, cannot listen for incoming session messages', {
        component: 'ChatSocketService',
        action: 'onIncomingSessionMessage'
      });
      return;
    }

    // Remove any existing session-message listeners first to prevent duplicates
    this.socket.off('session-message');
    
    logger.debug('Setting up incoming session-message listener (receive only)', {
      component: 'ChatSocketService',
      action: 'onIncomingSessionMessage'
    });
    this.socket.on('session-message', (data) => {
      logger.debug('INCOMING session-message received (receive only)', {
        component: 'ChatSocketService',
        action: 'onIncomingSessionMessage',
        messageId: data._id,
        sessionId: data.sessionId
      });
      callback(data);
    });
  }

  // Method to remove incoming session message listener
  offIncomingSessionMessage(): void {
    if (this.socket) {
      logger.debug('Removing incoming session-message listener', {
        component: 'ChatSocketService',
        action: 'offIncomingSessionMessage'
      });
      this.socket.off('session-message');
    }
  }

  // Listen for session-ended broadcast from server
  onSessionEnded(callback: (data: { sessionId: number }) => void): void {
    if (!this.socket) {
      logger.warn('Socket not connected, cannot listen for session-ended events', {
        component: 'ChatSocketService',
        action: 'onSessionEnded'
      });
      return;
    }
    logger.debug('Setting up session-ended listener', {
      component: 'ChatSocketService',
      action: 'onSessionEnded'
    });
    this.socket.on('session-ended', (data) => {
      logger.log('Session-ended received', {
        component: 'ChatSocketService',
        action: 'onSessionEnded',
        sessionId: data.sessionId
      });
      callback(data);
    });
  }

  offSessionEnded(): void {
    if (this.socket) {
      logger.debug('Removing session-ended listener', {
        component: 'ChatSocketService',
        action: 'offSessionEnded'
      });
      this.socket.off('session-ended');
    }
  }

  // Send read-message request to mark a message as read
  sendReadMessage(payload: ReadMessagePayload): Promise<ReadMessageResponse> {
    return new Promise((resolve, reject) => {
      if (!this.socket || !this.socket.connected) {
        logger.error('Socket not connected, cannot send read-message request', {
          component: 'ChatSocketService',
          action: 'sendReadMessage',
          messageId: payload._id
        });
        reject(new Error('Socket not connected'));
        return;
      }

      logger.debug('Sending read-message request', {
        component: 'ChatSocketService',
        action: 'sendReadMessage',
        messageId: payload._id,
      });

      this.socket.emit('read-message', payload, (response: ReadMessageResponse) => {
        if (response.ok) {
          logger.log('Message marked as read successfully', {
            component: 'ChatSocketService',
            action: 'sendReadMessage',
            messageId: payload._id
          });
          resolve(response);
        } else {
          logger.error('Failed to mark message as read', {
            component: 'ChatSocketService',
            action: 'sendReadMessage',
            messageId: payload._id,
            error: response.error || 'Unknown error'
          });
          reject(new Error(response.error || 'Failed to mark message as read'));
        }
      });
    });
  }

  // Listen for session-message-update events (when message read status changes)
  onSessionMessageUpdate(callback: (message: ChatMessage) => void): void {
    if (!this.socket) {
      logger.warn('Socket not connected, cannot listen for session message updates', {
        component: 'ChatSocketService',
        action: 'onSessionMessageUpdate'
      });
      return;
    }

    logger.debug('Setting up session-message-update listener', {
      component: 'ChatSocketService',
      action: 'onSessionMessageUpdate'
    });
    this.socket.on('session-message-update', (data) => {
      logger.debug('Session message update received', {
        component: 'ChatSocketService',
        action: 'onSessionMessageUpdate',
        messageId: data._id,
        read: data.read
      });
      callback(data);
    });
  }

  // Method to remove session-message-update listener
  offSessionMessageUpdate(): void {
    if (this.socket) {
      logger.debug('Removing session-message-update listener', {
        component: 'ChatSocketService',
        action: 'offSessionMessageUpdate'
      });
      this.socket.off('session-message-update');
    }
  }

  // Send update-message request to edit a message
  sendUpdateMessage(payload: UpdateMessagePayload): Promise<UpdateMessageResponse> {
    return new Promise((resolve, reject) => {
      if (!this.socket || !this.socket.connected) {
        logger.error('Socket not connected, cannot send update-message request', {
          component: 'ChatSocketService',
          action: 'sendUpdateMessage',
          messageId: payload._id
        });
        reject(new Error('Socket not connected'));
        return;
      }

      logger.debug('Sending update-message request', {
        component: 'ChatSocketService',
        action: 'sendUpdateMessage',
        messageId: payload._id,
      });

      this.socket.emit('update-message', payload, (response: UpdateMessageResponse) => {
        if (response.ok) {
          logger.log('Message updated successfully', {
            component: 'ChatSocketService',
            action: 'sendUpdateMessage',
            messageId: payload._id
          });
          resolve(response);
        } else {
          logger.error('Failed to update message', {
            component: 'ChatSocketService',
            action: 'sendUpdateMessage',
            messageId: payload._id,
            error: response.error || 'Unknown error'
          });
          reject(new Error(response.error || 'Failed to update message'));
        }
      });
    });
  }

  // Send delete-message request to delete a message
  sendDeleteMessage(payload: DeleteMessagePayload): Promise<DeleteMessageResponse> {
    return new Promise((resolve, reject) => {
      if (!this.socket || !this.socket.connected) {
        logger.error('Socket not connected, cannot send delete-message request', {
          component: 'ChatSocketService',
          action: 'sendDeleteMessage',
          messageId: payload._id
        });
        reject(new Error('Socket not connected'));
        return;
      }

      logger.debug('Sending delete-message request', {
        component: 'ChatSocketService',
        action: 'sendDeleteMessage',
        messageId: payload._id,
      });

      this.socket.emit('delete-message', payload, (response: DeleteMessageResponse) => {
        if (response.ok) {
          logger.log('Message deleted successfully', {
            component: 'ChatSocketService',
            action: 'sendDeleteMessage',
            messageId: payload._id
          });
          resolve(response);
        } else {
          logger.error('Failed to delete message', {
            component: 'ChatSocketService',
            action: 'sendDeleteMessage',
            messageId: payload._id,
            error: response.error || 'Unknown error'
          });
          reject(new Error(response.error || 'Failed to delete message'));
        }
      });
    });
  }

  // Listen for delete-message events
  onDeleteMessage(callback: (message: ChatMessage) => void): void {
    if (!this.socket) {
      logger.warn('Socket not connected, cannot listen for delete message events', {
        component: 'ChatSocketService',
        action: 'onDeleteMessage'
      });
      return;
    }

    logger.debug('Setting up delete-message listener', {
      component: 'ChatSocketService',
      action: 'onDeleteMessage'
    });
    this.socket.on('delete-message', (data) => {
      logger.debug('Delete message event received', {
        component: 'ChatSocketService',
        action: 'onDeleteMessage',
        messageId: data._id,
        sessionId: data.sessionId
      });
      callback(data);
    });
  }

  // Method to remove delete-message listener
  offDeleteMessage(): void {
    if (this.socket) {
      logger.debug('Removing delete-message listener', {
        component: 'ChatSocketService',
        action: 'offDeleteMessage'
      });
      this.socket.off('delete-message');
    }
  }

  // Listen for notification events
  onNotification(callback: (data: NotificationData) => void): void {
    if (!this.socket) {
      logger.warn('Socket not connected, cannot listen for notification events', {
        component: 'ChatSocketService',
        action: 'onNotification'
      });
      return;
    }

    logger.debug('Setting up notification listener', {
      component: 'ChatSocketService',
      action: 'onNotification'
    });
    this.socket.on('notification', (data) => {
      callback(data);
    });
  }

  // Method to remove notification listener
  offNotification(): void {
    if (this.socket) {
      logger.debug('Removing notification listener', {
        component: 'ChatSocketService',
        action: 'offNotification'
      });
      this.socket.off('notification');
    }
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.off('chat-message');
      this.socket.off('user-joined-chat');
      this.socket.off('user-left-chat');
      this.socket.off('session-message');
      this.socket.off('new-message');
      this.socket.off('session-message-update');
      this.socket.off('delete-message');
      this.socket.off('session-ended');
      this.socket.off('notification');
    }
    socketServiceInstance.disconnect();
    this.socket = null;
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  getSocketId(): string | null {
    return this.socket?.id || null;
  }
}

const chatSocketServiceInstance = new ChatSocketService();
export default chatSocketServiceInstance; 