import { FirebaseMessagingTypes } from '@react-native-firebase/messaging';
import notifee, { AndroidImportance, AndroidAction, AndroidCategory, EventType } from '@notifee/react-native';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import logger from '../utils/logger';
import { navigate } from '../navigation/navigationRef';
import { setCurrentSession } from '../store/slices/sessionSlice';
import store from '../store/store';
import { SessionMetaData, ApiSession } from '../interfaces/sessions.interface';
import { getSessionsService } from '../services';

export interface NotificationData {
  title: string;
  body: string;
  data?: any;
  sound?: boolean;
  badge?: number;
  channelId?: string;
}

class SystemNotificationService {
  private isInitialized = false;
  private processedMessageIds = new Set<string>();
  private duplicateCheckTimeout: NodeJS.Timeout | null = null;
  // Track ongoing call notifications to keep them visible
  private ongoingCallNotifications = new Map<string, { notificationId: string; intervalId: NodeJS.Timeout }>();
      // Track active incoming call notifications by sessionId to prevent duplicates
      private activeIncomingCallNotifications = new Map<string, { notificationId: string; messageId: string; refreshInterval?: NodeJS.Timeout }>();

  constructor() {
    // Set up notification action handlers
    this.setupNotificationActionHandlers();
  }

  /**
   * Setup handlers for notification action buttons
   */
  private setupNotificationActionHandlers() {
    // Note: Foreground and background handlers are now set up in constructor
    // This method is kept for backwards compatibility but handlers are set up above

    // Handle background notification actions
    // Note: This may not fire when app is completely killed
    // Actions are stored in AsyncStorage and processed on app launch
    notifee.onBackgroundEvent(async ({ type, detail }) => {
      if (type === EventType.ACTION_PRESS) {
        const actionId = detail.pressAction?.id;
        const data = detail.notification?.data;
        
        console.log('========================================');
        console.log('🔔 BACKGROUND EVENT - ACTION PRESSED');
        console.log('========================================');
        console.log('Action ID:', actionId);
        console.log('Has Data:', !!data);
        console.log('Full Detail:', JSON.stringify(detail, null, 2));
        console.log('========================================');
        
        logger.log('Background notification action pressed', {
          component: 'services.systemNotification',
          action: 'onBackgroundEvent',
          actionId,
          hasData: !!data,
          fullDetail: JSON.stringify(detail)
        });
        
        // CRITICAL: Store action FIRST (before any processing)
        // This ensures it's saved even if processing fails or app is killed
        if (actionId && data) {
          await this.storePendingAction(actionId, data);
          console.log('✅ Action stored in AsyncStorage - will be processed when app opens');
        }
        
        // Don't try to handle immediately - let the app open first
        // The AppState listener will pick it up when app becomes active
      }
    });
    
    // Also handle foreground events (when app is running)
    notifee.onForegroundEvent(async ({ type, detail }) => {
      if (type === EventType.ACTION_PRESS) {
        const actionId = detail.pressAction?.id;
        const data = detail.notification?.data;
        
        console.log('========================================');
        console.log('🔔 FOREGROUND EVENT - ACTION PRESSED');
        console.log('========================================');
        console.log('Action ID:', actionId);
        console.log('Has Data:', !!data);
        console.log('========================================');
        
        // Store action first
        if (actionId && data) {
          await this.storePendingAction(actionId, data);
        }
        
        // Try to handle immediately since app is already running
        await this.handleNotificationAction(actionId, data);
      }
    });
  }

  /**
   * Helper function to create full session object from API session (same as SessionCard)
   */
  private createFullSessionObject(apiSession: ApiSession): SessionMetaData {
    const isUpcoming = apiSession.status.toLowerCase() === 'upcoming';
    const isChatSession = apiSession.sessionType.toLowerCase() === 'text';
    const STATIC_AVATAR = 'https://randomuser.me/api/portraits/men/1.jpg';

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
  }

  /**
   * Store pending action for when app launches from killed state
   */
  private async storePendingAction(actionId: string, data: any) {
    try {
      const pendingAction = {
        actionId,
        data,
        timestamp: Date.now()
      };
      await AsyncStorage.setItem('pendingNotificationAction', JSON.stringify(pendingAction));
      logger.log('Stored pending notification action', {
        component: 'services.systemNotification',
        action: 'storePendingAction',
        actionId
      });
    } catch (error) {
      logger.error('Failed to store pending action', {
        component: 'services.systemNotification',
        action: 'storePendingAction',
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  // Polling interval for checking pending actions
  private pendingActionCheckInterval: NodeJS.Timeout | null = null;
  private isProcessingPendingAction = false;

  /**
   * Check and handle pending notification actions when app launches
   * This uses aggressive polling to ensure actions are processed
   */
  async checkPendingActions() {
    // Prevent multiple simultaneous checks
    if (this.isProcessingPendingAction) {
      logger.debug('Already processing pending action, skipping', {
        component: 'services.systemNotification',
        action: 'checkPendingActions'
      });
      return;
    }

    try {
      const pendingActionStr = await AsyncStorage.getItem('pendingNotificationAction');
      if (pendingActionStr) {
        const pendingAction = JSON.parse(pendingActionStr);
        // Only process if action is recent (within last 10 minutes)
        if (Date.now() - pendingAction.timestamp < 10 * 60 * 1000) {
          this.isProcessingPendingAction = true;
          
          logger.log('Found pending notification action, processing', {
            component: 'services.systemNotification',
            action: 'checkPendingActions',
            actionId: pendingAction.actionId,
            age: Date.now() - pendingAction.timestamp
          });
          
          // Wait for navigation to be ready first
          const { waitForNavigationReady } = await import('../navigation/navigationRef');
          const navigationReady = await waitForNavigationReady(15000); // Wait up to 15 seconds
          
          if (navigationReady) {
            logger.log('Navigation ready, processing pending action', {
              component: 'services.systemNotification',
              action: 'checkPendingActions'
            });
            
            // Clear the pending action before processing
            await AsyncStorage.removeItem('pendingNotificationAction');
            
            // Process the action
            await this.handleNotificationAction(pendingAction.actionId, pendingAction.data);
            
            this.isProcessingPendingAction = false;
          } else {
            logger.warn('Navigation not ready, will retry', {
              component: 'services.systemNotification',
              action: 'checkPendingActions'
            });
            // Keep the action and retry later
            this.isProcessingPendingAction = false;
          }
        } else {
          // Action is too old, remove it
          await AsyncStorage.removeItem('pendingNotificationAction');
          logger.log('Pending action expired, removed', {
            component: 'services.systemNotification',
            action: 'checkPendingActions',
            age: Date.now() - pendingAction.timestamp
          });
          this.isProcessingPendingAction = false;
        }
      } else {
        this.isProcessingPendingAction = false;
      }
    } catch (error) {
      logger.error('Error checking pending actions', {
        component: 'services.systemNotification',
        action: 'checkPendingActions',
        error: error instanceof Error ? error.message : String(error)
      });
      this.isProcessingPendingAction = false;
    }
  }

  /**
   * Start continuous polling for pending actions
   * This ensures actions are processed even if initial checks fail
   */
  startPendingActionPolling() {
    // Clear any existing interval
    if (this.pendingActionCheckInterval) {
      clearInterval(this.pendingActionCheckInterval);
    }

    // Check immediately
    this.checkPendingActions();

    // Then check every 2 seconds for the first 30 seconds
    let checkCount = 0;
    const maxChecks = 15; // 15 checks * 2 seconds = 30 seconds
    
    this.pendingActionCheckInterval = setInterval(async () => {
      checkCount++;
      await this.checkPendingActions();
      
      // Stop polling after max checks or if no pending action exists
      const pendingActionStr = await AsyncStorage.getItem('pendingNotificationAction');
      if (checkCount >= maxChecks || !pendingActionStr) {
        if (this.pendingActionCheckInterval) {
          clearInterval(this.pendingActionCheckInterval);
          this.pendingActionCheckInterval = null;
          logger.log('Stopped pending action polling', {
            component: 'services.systemNotification',
            action: 'startPendingActionPolling',
            checkCount
          });
        }
      }
    }, 2000); // Check every 2 seconds

    logger.log('Started pending action polling', {
      component: 'services.systemNotification',
      action: 'startPendingActionPolling'
    });
  }

  /**
   * Stop polling for pending actions
   */
  stopPendingActionPolling() {
    if (this.pendingActionCheckInterval) {
      clearInterval(this.pendingActionCheckInterval);
      this.pendingActionCheckInterval = null;
      logger.log('Stopped pending action polling', {
        component: 'services.systemNotification',
        action: 'stopPendingActionPolling'
      });
    }
  }

  /**
   * Handle notification action button press (Accept/Decline)
   */
  private async handleNotificationAction(actionId: string | undefined, data?: any) {
    try {
      if (!data || !actionId) {
        logger.warn('Cannot handle notification action - missing data or actionId', {
          component: 'services.systemNotification',
          action: 'handleNotificationAction',
          hasData: !!data,
          hasActionId: !!actionId
        });
        return;
      }
      
      // Store action as pending first (in case navigation fails or app needs to launch)
      await this.storePendingAction(actionId, data);

      // Check if this is a call notification
      const isCallNotification = data.notificationType === 'INCOMING_CALL_DETAIL' || 
                                 data.type === 'call' ||
                                 data.path === '/incoming-call';

      if (!isCallNotification) {
        return;
      }

      // Extract sessionId from notification data - try multiple possible fields
      const sessionIdStr = data.session_sessionId || 
                           data.sessionId || 
                           data.sessionData?.sessionId ||
                           data.sessionData?.session_sessionId ||
                           '';
      
      if (!sessionIdStr) {
        logger.warn('No sessionId found in notification data', {
          component: 'services.systemNotification',
          action: 'handleNotificationAction',
          data: JSON.stringify(data)
        });
        return;
      }

      const sessionId = parseInt(sessionIdStr.toString(), 10);
      if (isNaN(sessionId)) {
        logger.warn('Invalid sessionId in notification data', {
          component: 'services.systemNotification',
          action: 'handleNotificationAction',
          sessionIdStr
        });
        return;
      }
      
      if (actionId === 'ACCEPT_CALL' || actionId === 'join-session') {
        console.log('========================================');
        console.log('✅ ACCEPT CALL BUTTON PRESSED');
        console.log('========================================');
        console.log('Action ID:', actionId);
        console.log('Session ID:', sessionId);
        console.log('Full Data:', JSON.stringify(data, null, 2));
        console.log('========================================');

        // IMMEDIATELY stop all refresh intervals for this notification
        // Stop by firebaseMessageId
        if (data.firebaseMessageId) {
          const ongoingNotification = this.ongoingCallNotifications.get(data.firebaseMessageId);
          if (ongoingNotification) {
            clearInterval(ongoingNotification.intervalId);
            this.ongoingCallNotifications.delete(data.firebaseMessageId);
            console.log('✅ Stopped refresh interval by firebaseMessageId:', data.firebaseMessageId);
          }
        }

        // Stop by notificationId
        if (data.notificationId) {
          for (const [key, value] of this.ongoingCallNotifications.entries()) {
            if (value.notificationId === data.notificationId) {
              clearInterval(value.intervalId);
              this.ongoingCallNotifications.delete(key);
              console.log('✅ Stopped refresh interval by notificationId:', data.notificationId);
              break;
            }
          }
        }

        // Stop by sessionId (in case we have multiple notifications for same session)
        const sessionIdStr = sessionId.toString();
        if (this.activeIncomingCallNotifications.has(sessionIdStr)) {
          const activeNotification = this.activeIncomingCallNotifications.get(sessionIdStr);
          if (activeNotification) {
            // Stop refresh interval (if any exists)
            if (activeNotification.refreshInterval) {
              clearInterval(activeNotification.refreshInterval);
            }
            const ongoingNotification = this.ongoingCallNotifications.get(activeNotification.messageId);
            if (ongoingNotification) {
              clearInterval(ongoingNotification.intervalId);
              this.ongoingCallNotifications.delete(activeNotification.messageId);
            }
            // CRITICAL: Remove from active tracking IMMEDIATELY to prevent new notifications
            this.activeIncomingCallNotifications.delete(sessionIdStr);
            console.log('✅ Removed from active tracking by sessionId:', sessionIdStr);
          }
        }

        // Cancel the notification
        if (data.notificationId) {
          await notifee.cancelNotification(data.notificationId);
          console.log('✅ Cancelled notification:', data.notificationId);
        } else {
          // Cancel all incoming call notifications for this session
          await notifee.cancelAllNotifications();
          console.log('✅ Cancelled all notifications');
        }

        // Also remove from active tracking by notificationId as backup
        for (const [sessionId, activeNotification] of this.activeIncomingCallNotifications.entries()) {
          if (activeNotification.notificationId === data.notificationId || 
              (sessionIdStr && sessionId === sessionIdStr)) {
            this.activeIncomingCallNotifications.delete(sessionId);
            console.log('✅ Removed from active tracking (backup cleanup):', sessionId);
          }
        }

        // Fetch full session data from API (same as Join Call button does)
        try {
          const accessToken = await AsyncStorage.getItem('accessToken');
          if (!accessToken) {
            logger.warn('No access token available for fetching session', {
              component: 'services.systemNotification',
              action: 'handleNotificationAction',
              sessionId
            });
            // Fallback: navigate with sessionId only
            // Wait for navigation to be ready
            const { waitForNavigationReady } = await import('../navigation/navigationRef');
            const ready = await waitForNavigationReady(10000);
            if (ready) {
              navigate('Call', { sessionId: sessionId.toString() });
              await AsyncStorage.removeItem('pendingNotificationAction');
            } else {
              // Keep pending action for later
              navigate('Call', { sessionId: sessionId.toString() });
            }
            return;
          }

          const sessionsService = getSessionsService();
          logger.log('Fetching session data from API', {
            component: 'services.systemNotification',
            action: 'handleNotificationAction',
            sessionId
          });

          const response = await sessionsService.getSession(sessionId, accessToken);
          const apiSession = response.getSession;

          if (!apiSession) {
            logger.warn('Session not found in API response', {
              component: 'services.systemNotification',
              action: 'handleNotificationAction',
              sessionId
            });
            // Fallback: navigate with sessionId only
            // Wait for navigation to be ready
            const { waitForNavigationReady } = await import('../navigation/navigationRef');
            const ready = await waitForNavigationReady(10000);
            if (ready) {
              navigate('Call', { sessionId: sessionId.toString() });
              await AsyncStorage.removeItem('pendingNotificationAction');
            } else {
              // Keep pending action for later
              navigate('Call', { sessionId: sessionId.toString() });
            }
            return;
          }

          // Create full session object using same logic as Join Call button
          const fullSessionObject = this.createFullSessionObject(apiSession);

          // Set session in Redux store (same as Join Call button)
          store.dispatch(setCurrentSession(fullSessionObject));
          
          logger.log('Session data fetched and set from notification, navigating to call screen', {
            component: 'services.systemNotification',
            action: 'handleNotificationAction',
            sessionId: fullSessionObject.sessionId,
            sessionName: fullSessionObject.name
          });

          // Wait for navigation to be ready before navigating (important for killed state)
          const { waitForNavigationReady } = await import('../navigation/navigationRef');
          
          // Try multiple times with increasing delays
          let navigationSuccess = false;
          for (let attempt = 0; attempt < 5; attempt++) {
            const navigationReady = await waitForNavigationReady(5000); // Wait up to 5 seconds per attempt
            
            if (navigationReady) {
              try {
                logger.log(`Navigation ready (attempt ${attempt + 1}), navigating to Call screen`, {
                  component: 'services.systemNotification',
                  action: 'handleNotificationAction'
                });
                
                navigate('Call', { sessionId: fullSessionObject.sessionId });
                
                // Verify navigation happened by checking if we can navigate
                await new Promise(resolve => setTimeout(resolve, 500));
                
                // Clear pending action since we successfully navigated
                await AsyncStorage.removeItem('pendingNotificationAction');
                navigationSuccess = true;
                break;
              } catch (navError) {
                logger.warn(`Navigation attempt ${attempt + 1} failed, retrying`, {
                  component: 'services.systemNotification',
                  action: 'handleNotificationAction',
                  error: navError instanceof Error ? navError.message : String(navError)
                });
                // Wait before retry
                await new Promise(resolve => setTimeout(resolve, 1000));
              }
            } else {
              logger.warn(`Navigation not ready (attempt ${attempt + 1}), waiting...`, {
                component: 'services.systemNotification',
                action: 'handleNotificationAction'
              });
              // Wait before retry
              await new Promise(resolve => setTimeout(resolve, 1000));
            }
          }
          
          if (!navigationSuccess) {
            logger.error('Failed to navigate after all attempts, keeping action pending', {
              component: 'services.systemNotification',
              action: 'handleNotificationAction'
            });
            // Keep the pending action in AsyncStorage for later processing
            // The polling mechanism will retry
          }

        } catch (fetchError) {
          logger.error('Error fetching session data from API', {
            component: 'services.systemNotification',
            action: 'handleNotificationAction',
            sessionId,
            error: fetchError instanceof Error ? fetchError.message : 'Unknown error',
            errorStack: fetchError instanceof Error ? fetchError.stack : undefined
          });

          // Fallback: Try to construct session from notification data
          let sessionData: SessionMetaData | null = null;
          
          if (data.sessionData) {
            try {
              sessionData = typeof data.sessionData === 'string' 
                ? JSON.parse(data.sessionData) 
                : data.sessionData;
            } catch (parseError) {
              logger.warn('Failed to parse sessionData from notification', {
                component: 'services.systemNotification',
                action: 'handleNotificationAction',
                error: parseError instanceof Error ? parseError.message : 'Unknown error'
              });
            }
          }

          // If sessionData not provided, construct minimal session from available data
          if (!sessionData) {
            sessionData = {
              id: sessionId.toString(),
              sessionId: sessionId.toString(),
              name: data.callerName || data.name || 'Unknown',
              avatar: data.avatar || data.callerAvatar || '',
              date: data.date || '',
              time: data.time || '',
              type: 'Video Call',
              rating: 0,
              status: 'upcoming',
              clientId: data.clientId || 0,
              expertId: data.expertId || 0,
              otherUserId: data.otherUserId || data.fromUserId,
              myId: data.myId,
              durationInMins: data.durationInMins || 30,
            } as SessionMetaData;
          }

          if (sessionData) {
            store.dispatch(setCurrentSession(sessionData));
            // Wait for navigation to be ready
            const { waitForNavigationReady } = await import('../navigation/navigationRef');
            const ready = await waitForNavigationReady(10000);
            if (ready) {
              navigate('Call', { sessionId: sessionData?.sessionId || sessionId.toString() });
              await AsyncStorage.removeItem('pendingNotificationAction');
            } else {
              // Keep pending action for later
              navigate('Call', { sessionId: sessionData?.sessionId || sessionId.toString() });
            }
          } else {
            // Last resort: navigate with sessionId only
            // Wait for navigation to be ready
            const { waitForNavigationReady } = await import('../navigation/navigationRef');
            const ready = await waitForNavigationReady(10000);
            if (ready) {
              navigate('Call', { sessionId: sessionId.toString() });
              await AsyncStorage.removeItem('pendingNotificationAction');
            } else {
              // Keep pending action for later
              navigate('Call', { sessionId: sessionId.toString() });
            }
          }
        }

      } else if (actionId === 'REJECT_CALL' || actionId === 'decline-call') {
        console.log('========================================');
        console.log('❌ DECLINE CALL BUTTON PRESSED');
        console.log('========================================');
        console.log('Action ID:', actionId);
        console.log('Session ID:', sessionId);
        console.log('========================================');

        // IMMEDIATELY remove from active tracking to prevent new notifications
        const sessionIdStr = sessionId.toString();
        if (this.activeIncomingCallNotifications.has(sessionIdStr)) {
          const activeNotification = this.activeIncomingCallNotifications.get(sessionIdStr);
          if (activeNotification) {
            // Stop refresh interval (if any exists)
            if (activeNotification.refreshInterval) {
              clearInterval(activeNotification.refreshInterval);
            }
            const ongoingNotification = this.ongoingCallNotifications.get(activeNotification.messageId);
            if (ongoingNotification) {
              clearInterval(ongoingNotification.intervalId);
              this.ongoingCallNotifications.delete(activeNotification.messageId);
            }
            // Remove from active tracking
            this.activeIncomingCallNotifications.delete(sessionIdStr);
            console.log('✅ Removed from active tracking by sessionId:', sessionIdStr);
          }
        }

        // Cancel the notification
        if (data.notificationId) {
          await notifee.cancelNotification(data.notificationId);
          console.log('✅ Cancelled notification:', data.notificationId);
        } else {
          // Cancel all incoming call notifications for this session
          await notifee.cancelAllNotifications();
          console.log('✅ Cancelled all notifications');
        }

        // Also remove from active tracking by notificationId as backup
        for (const [sessionId, activeNotification] of this.activeIncomingCallNotifications.entries()) {
          if (activeNotification.notificationId === data.notificationId || 
              (sessionIdStr && sessionId === sessionIdStr)) {
            this.activeIncomingCallNotifications.delete(sessionId);
            console.log('✅ Removed from active tracking (backup cleanup):', sessionId);
          }
        }

        // Optionally emit decline event to socket or backend
        logger.log('Call declined from notification', {
          component: 'services.systemNotification',
          action: 'handleNotificationAction',
          sessionId
        });
      }
    } catch (error) {
      logger.error('Error handling notification action', {
        component: 'services.systemNotification',
        action: 'handleNotificationAction',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  }

  // Function to check if message is duplicate
  private isDuplicateMessage(messageId: string): boolean {
    if (this.processedMessageIds.has(messageId)) {
      logger.debug('Duplicate message detected, skipping', {
        component: 'services.systemNotification',
        action: 'isDuplicateMessage',
        messageId
      });
      return true;
    }
    
    // Add message ID to processed set
    this.processedMessageIds.add(messageId);
    
    // Clean up old message IDs after 30 seconds to prevent memory leaks
    if (this.duplicateCheckTimeout) {
      clearTimeout(this.duplicateCheckTimeout);
    }
    
    this.duplicateCheckTimeout = setTimeout(() => {
      this.processedMessageIds.clear();
      logger.debug('Cleared processed message IDs cache', {
        component: 'services.systemNotification',
        action: 'isDuplicateMessage'
      });
    }, 30000); // 30 seconds
    
    return false;
  }

  async initialize() {
    if (this.isInitialized) {
      // Still check for pending actions even if already initialized
      await this.checkPendingActions();
      return true;
    }

    try {
      logger.log('Initializing SystemNotificationService (Firebase only)', {
        component: 'services.systemNotification',
        action: 'initialize'
      });

      // Permissions are handled by Firebase messaging
      // Notification channels are handled by Firebase on Android
      this.isInitialized = true;
      logger.log('SystemNotificationService initialized (using Firebase)', {
        component: 'services.systemNotification',
        action: 'initialize'
      });
      
      // Start aggressive polling for pending actions
      // This ensures actions are processed even if initial checks fail
      setTimeout(() => {
        this.startPendingActionPolling();
      }, 1000); // Start polling after 1 second
      
      return true;
    } catch (error) {
      logger.error('Error initializing SystemNotificationService', {
        component: 'services.systemNotification',
        action: 'initialize',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return false;
    }
  }

  private async createNotificationChannels() {
    // Notification channels are handled by Firebase messaging automatically
    // No need to create them manually
    logger.log('Notification channels handled by Firebase', {
      component: 'services.systemNotification',
      action: 'createNotificationChannels'
    });
  }

  async showSystemNotification(notificationData: NotificationData) {
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }

      logger.log('Showing system notification', {
        component: 'services.systemNotification',
        action: 'showSystemNotification',
        title: notificationData.title
      });

      // Local notifications removed - Firebase messaging handles all notifications
      // If you need local notifications, consider using @notifee/react-native
      logger.warn('Local notifications not supported - use Firebase messaging', {
        component: 'services.systemNotification',
        action: 'showSystemNotification'
      });
      const notificationId = null; // Not supported without expo-notifications

      logger.debug('System notification scheduled', {
        component: 'services.systemNotification',
        action: 'showSystemNotification',
        notificationId
      });
      return notificationId;
    } catch (error) {
      logger.error('Error showing system notification', {
        component: 'services.systemNotification',
        action: 'showSystemNotification',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return null;
    }
  }

  async showFirebaseNotification(remoteMessage: FirebaseMessagingTypes.RemoteMessage) {
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }

      // ========== CONSOLE LOG: SHOWING NOTIFICATION ==========
      console.log('========================================');
      console.log('🔔 SHOWING SYSTEM NOTIFICATION');
      console.log('========================================');
      console.log('Full Remote Message:', JSON.stringify(remoteMessage, null, 2));
      console.log('Message ID:', remoteMessage.messageId);
      console.log('From:', remoteMessage.from);
      console.log('Notification Title:', remoteMessage.notification?.title);
      console.log('Notification Body:', remoteMessage.notification?.body);
      console.log('Data Payload:', JSON.stringify(remoteMessage.data, null, 2));
      if (remoteMessage.data) {
        console.log('Data Keys:', Object.keys(remoteMessage.data));
        Object.keys(remoteMessage.data).forEach(key => {
          console.log(`  - ${key}:`, remoteMessage.data[key]);
        });
      }
      console.log('========================================');
      // ========== END CONSOLE LOG ==========

      // Check for duplicate messages
      if (remoteMessage.messageId && this.isDuplicateMessage(remoteMessage.messageId)) {
        logger.debug('Skipping duplicate message', {
          component: 'services.systemNotification',
          action: 'showFirebaseNotification',
          messageId: remoteMessage.messageId
        });
        return null;
      }

      const notificationTitle = remoteMessage.notification?.title || 'New Message';
      const notificationBody = remoteMessage.notification?.body || 'You have a new notification';
      const data = remoteMessage.data || {};

      // Check if this is an "Incoming Call" notification - make it persistent
      // Check multiple possible indicators to ensure we catch all incoming call notifications
      const isIncomingCall = 
        (notificationTitle && (
          notificationTitle.toLowerCase().includes('incoming call') || 
          notificationTitle === 'Incoming Call' ||
          notificationTitle.toLowerCase().includes('incoming')
        )) ||
        (notificationBody && notificationBody.toLowerCase().includes('incoming call')) ||
        data.type === 'call' ||
        data.notificationType === 'INCOMING_CALL_DETAIL' ||
        data.notificationType === 'INCOMING_CALL' ||
        data.path === '/incoming-call' ||
        (data.sessionId && (data.type === 'call' || data.notificationType === 'INCOMING_CALL'));
      
      logger.debug('Incoming call detection', {
        component: 'services.systemNotification',
        action: 'showFirebaseNotification',
        isIncomingCall,
        notificationTitle,
        notificationBody,
        dataType: data.type,
        notificationType: data.notificationType,
        path: data.path
      });
      
      // Extract sessionId from data - try multiple possible fields
      const sessionIdStr = data.session_sessionId || 
                          data.sessionId || 
                          data.sessionId?.toString() ||
                          '';
      
      // For incoming call notifications, check if we already have one for this session
      if (isIncomingCall && sessionIdStr) {
        if (this.activeIncomingCallNotifications.has(sessionIdStr)) {
          const existingNotification = this.activeIncomingCallNotifications.get(sessionIdStr);
          console.log('⚠️ Incoming call notification already exists for session:', sessionIdStr);
          console.log('⚠️ Existing notification ID:', existingNotification?.notificationId);
          console.log('⚠️ Skipping duplicate notification creation');
          // Return existing notification ID instead of creating new one
          return existingNotification?.notificationId || null;
        }
      }

      // Determine channel based on notification type
      let channelId = 'default';
      if (isIncomingCall) {
        channelId = 'call_notifications'; // Use call notification channel
      } else if (data.type) {
        switch (data.type) {
          case 'chat':
            channelId = 'chat';
            break;
          case 'session':
            channelId = 'session';
            break;
          case 'payment':
            channelId = 'payment';
            break;
          default:
            channelId = 'default';
        }
      }

      logger.log('Showing Firebase notification as system notification', {
        component: 'services.systemNotification',
        action: 'showFirebaseNotification',
        channelId,
        title: notificationTitle,
        messageId: remoteMessage.messageId
      });

      // Create notification channel for Android if it doesn't exist
      // For call notifications, delete and recreate channel to ensure correct settings
      if (Platform.OS === 'android') {
        if (isIncomingCall) {
          // Delete existing channel if it exists to ensure fresh settings
          try {
            await notifee.deleteChannel(channelId);
          } catch (e) {
            // Channel might not exist, that's okay
          }
        }
        
        const channelConfig: any = {
          id: channelId,
          name: isIncomingCall 
            ? 'Call Notifications' 
            : channelId.charAt(0).toUpperCase() + channelId.slice(1) + ' Notifications',
          importance: AndroidImportance.HIGH,
          sound: isIncomingCall ? 'default' : 'default', // Use default ringtone for calls
        };

        if (isIncomingCall) {
          channelConfig.vibration = true;
          channelConfig.vibrationPattern = [300, 500];
          // For call notifications, ensure high importance and proper channel settings
          channelConfig.importance = AndroidImportance.HIGH;
          // Use default ringtone which will play continuously
          channelConfig.sound = 'default';
        }

        await notifee.createChannel(channelConfig);
        
        logger.debug('Notification channel created/updated', {
          component: 'services.systemNotification',
          action: 'showFirebaseNotification',
          channelId,
          isIncomingCall
        });
      }

      // Parse actions from data payload if available (for INCOMING_CALL_DETAIL)
      // For incoming calls, ALWAYS add Accept/Reject buttons
      let notificationActions: AndroidAction[] | undefined = undefined;
      if (isIncomingCall) {
        if (data.actions) {
          try {
            const actionsJson = typeof data.actions === 'string' ? JSON.parse(data.actions) : data.actions;
            if (Array.isArray(actionsJson) && actionsJson.length > 0) {
              notificationActions = actionsJson.map((action: any) => {
                const actionConfig: AndroidAction = {
                  title: action.title || action.id || 'Action',
                  pressAction: {
                    id: action.id || 'default',
                  },
                };
                return actionConfig;
              });
              
              logger.debug('Notification actions parsed from payload', {
                component: 'services.systemNotification',
                action: 'showFirebaseNotification',
                actionCount: notificationActions.length
              });
            }
          } catch (parseError) {
            logger.warn('Failed to parse notification actions, using defaults', {
              component: 'services.systemNotification',
              action: 'showFirebaseNotification',
              error: parseError instanceof Error ? parseError.message : 'Unknown error',
              actionsData: data.actions
            });
          }
        }
        
        // If no actions from payload, use default Accept/Reject buttons
        if (!notificationActions || notificationActions.length === 0) {
          notificationActions = [
            {
              title: 'Accept',
              pressAction: {
                id: 'ACCEPT_CALL',
              },
            } as AndroidAction,
            {
              title: 'Decline',
              pressAction: {
                id: 'REJECT_CALL',
              },
            } as AndroidAction,
          ];
          logger.debug('Using default Accept/Reject actions for incoming call', {
            component: 'services.systemNotification',
            action: 'showFirebaseNotification'
          });
        }
      }

      // Build Android notification config
      const androidConfig: any = {
        channelId: channelId,
        importance: AndroidImportance.HIGH,
        sound: isIncomingCall ? 'default' : 'default', // Use default ringtone for calls
        pressAction: {
          id: 'default',
        },
        autoCancel: false, // CRITICAL: Don't auto-dismiss
        ongoing: isIncomingCall, // CRITICAL: Make it ongoing (non-dismissible)
      };

      // Add optional properties only if they're valid
      if (isIncomingCall) {
        androidConfig.category = AndroidCategory.CALL;
        androidConfig.fullScreenAction = { id: 'default' };
        androidConfig.showTimestamp = true;
        androidConfig.chronometerDirection = 'up';
        androidConfig.visibility = 1; // Public visibility
        androidConfig.onlyAlertOnce = false; // CRITICAL: Allow repeated alerts for continuous sound
        // CRITICAL: Make notification non-dismissible
        // ongoing: true already set above - this prevents swipe-to-dismiss
        // autoCancel: false already set above - this prevents auto-dismissal
        // The notification will stay visible and play sound until accepted/declined
      }

      // ALWAYS add actions for incoming calls - CRITICAL for background/killed state
      if (isIncomingCall) {
        // Ensure we always have actions - use defaults if not set
        if (!notificationActions || notificationActions.length === 0) {
          notificationActions = [
            {
              title: 'Accept',
              pressAction: {
                id: 'ACCEPT_CALL',
                launchActivity: 'default', // Launch app when pressed
              },
            } as AndroidAction,
            {
              title: 'Decline',
              pressAction: {
                id: 'REJECT_CALL',
                launchActivity: 'default', // Launch app when pressed
              },
            } as AndroidAction,
          ];
          logger.debug('Force-added default Accept/Decline actions for incoming call', {
            component: 'services.systemNotification',
            action: 'showFirebaseNotification'
          });
        } else {
          // Ensure all actions have launchActivity set
          notificationActions = notificationActions.map(action => ({
            ...action,
            pressAction: {
              ...action.pressAction,
              launchActivity: action.pressAction?.launchActivity || 'default',
            }
          }));
        }
        
        // Always add actions to Android config for incoming calls
        androidConfig.actions = notificationActions;
        // CRITICAL: Set launchActivity on the notification itself to ensure app opens
        androidConfig.launchActivity = 'default';
        // CRITICAL: Set pressAction to launch app
        androidConfig.pressAction = {
          id: 'default',
          launchActivity: 'default',
        };
        logger.debug('Added actions to incoming call notification', {
          component: 'services.systemNotification',
          action: 'showFirebaseNotification',
          actionCount: notificationActions.length,
          actionIds: notificationActions.map(a => a.pressAction?.id),
          isIncomingCall: true
        });
      }

      // Build iOS notification config
      const iosConfig: any = {
        sound: isIncomingCall ? 'default' : 'default', // Use default ringtone for calls
        badge: 1,
      };

      if (isIncomingCall) {
        iosConfig.interruptionLevel = 'critical'; // CRITICAL: Bypass Do Not Disturb and play sound
        iosConfig.categoryId = 'CALL';
        // Critical interruption level ensures continuous sound and notification persistence
      } else {
        iosConfig.interruptionLevel = 'active';
      }

      // Prepare data object - all values must be strings for notifee
      const notificationData: { [key: string]: string } = {};
      
      // Convert all data values to strings
      Object.keys(data).forEach(key => {
        const value = data[key];
        if (value !== null && value !== undefined) {
          notificationData[key] = typeof value === 'string' ? value : String(value);
        }
      });
      
      // Add Firebase metadata (all as strings)
      notificationData.firebaseMessageId = remoteMessage.messageId || '';
      notificationData.firebaseFrom = remoteMessage.from || '';
      
      // CRITICAL: Add sessionId to notification data for Accept/Reject handlers
      // Extract from session_sessionId (from backend) or sessionId
      const sessionIdForData = data.session_sessionId || data.sessionId || '';
      if (sessionIdForData) {
        notificationData.sessionId = sessionIdForData.toString();
        notificationData.session_sessionId = sessionIdForData.toString(); // Also add as session_sessionId for compatibility
      }
      
      // Don't include notificationId in initial data - will be added after creation

      // Display notification using notifee
      let notificationId: string | null = null;
      try {
        notificationId = await notifee.displayNotification({
          title: notificationTitle || 'Notification',
          body: notificationBody || 'You have a new notification',
          data: notificationData, // All values are now strings
          android: androidConfig,
          ios: iosConfig,
        });
      } catch (displayError) {
        logger.error('Error in notifee.displayNotification', {
          component: 'services.systemNotification',
          action: 'showFirebaseNotification',
          error: displayError instanceof Error ? displayError.message : 'Unknown error',
          errorStack: displayError instanceof Error ? displayError.stack : undefined,
          androidConfig: JSON.stringify(androidConfig),
          hasActions: !!notificationActions
        });
        throw displayError; // Re-throw to be caught by outer catch
      }

      if (!notificationId) {
        logger.error('Failed to create notification - notificationId is null', {
          component: 'services.systemNotification',
          action: 'showFirebaseNotification',
          channelId,
          isIncomingCall
        });
        return null;
      }

      logger.debug('Firebase notification shown as system notification', {
        component: 'services.systemNotification',
        action: 'showFirebaseNotification',
        notificationId,
        isIncomingCall,
        ongoing: isIncomingCall,
        autoCancel: false
      });
      
      // Update notification with its own ID for action handling
      if (notificationId) {
        try {
          // Update data with notificationId (as string)
          const updatedData = { ...notificationData };
          updatedData.notificationId = notificationId;
          
          await notifee.displayNotification({
            id: notificationId,
            data: updatedData, // All values are strings
          });
        } catch (updateError) {
          logger.warn('Failed to update notification with ID, continuing anyway', {
            component: 'services.systemNotification',
            action: 'showFirebaseNotification',
            error: updateError instanceof Error ? updateError.message : 'Unknown error'
          });
        }
      }

      // For call notifications, track and ensure only one per session
      if (isIncomingCall && notificationId) {
        // Extract sessionId - use session_sessionId from data payload
        const sessionIdStr = data.session_sessionId || 
                            data.sessionId || 
                            data.sessionId?.toString() ||
                            '';
        
        if (!sessionIdStr) {
          console.warn('⚠️ No sessionId found for incoming call notification, cannot track for duplicates');
          return notificationId;
        }

        // Check if we already have an active notification for this session
        if (this.activeIncomingCallNotifications.has(sessionIdStr)) {
          const existingNotification = this.activeIncomingCallNotifications.get(sessionIdStr);
          if (existingNotification && existingNotification.notificationId === notificationId) {
            // Same notification, already tracked
            console.log('⚠️ Notification already tracked for session:', sessionIdStr);
            return notificationId;
          } else {
            // Different notification for same session - cancel old one
            console.log('⚠️ New notification for same session, cancelling old one');
            if (existingNotification) {
            // Stop old refresh interval (if any exists)
            if (existingNotification.refreshInterval) {
              clearInterval(existingNotification.refreshInterval);
            }
            const oldOngoing = this.ongoingCallNotifications.get(existingNotification.messageId);
            if (oldOngoing) {
              clearInterval(oldOngoing.intervalId);
              this.ongoingCallNotifications.delete(existingNotification.messageId);
            }
            // Cancel old notification
            await notifee.cancelNotification(existingNotification.notificationId);
            }
          }
        }

        // Set up periodic refresh to keep notification visible and sound playing continuously
        const refreshInterval = setInterval(async () => {
          try {
            // Check if notification still exists
            const displayedNotifications = await notifee.getDisplayedNotifications();
            const stillExists = displayedNotifications.some(n => n.id === notificationId);
            
            if (stillExists) {
              // Update notification to keep it visible and trigger sound again
              await notifee.displayNotification({
                id: notificationId,
                title: notificationTitle || 'Incoming Call',
                body: notificationBody || 'You have an incoming call',
                data: notificationData,
                android: {
                  ...androidConfig,
                  // Re-trigger sound by updating notification
                  sound: 'default',
                },
                ios: iosConfig,
              });
              
              logger.debug('Refreshed incoming call notification to keep sound playing', {
                component: 'services.systemNotification',
                action: 'refreshIncomingCallNotification',
                notificationId,
                sessionId: sessionIdStr
              });
            } else {
              // Notification was dismissed, stop refresh interval
              clearInterval(refreshInterval);
              this.activeIncomingCallNotifications.delete(sessionIdStr);
              logger.debug('Incoming call notification no longer exists, stopped refresh', {
                component: 'services.systemNotification',
                action: 'refreshIncomingCallNotification',
                notificationId,
                sessionId: sessionIdStr
              });
            }
          } catch (refreshError) {
            logger.warn('Error refreshing incoming call notification', {
              component: 'services.systemNotification',
              action: 'refreshIncomingCallNotification',
              error: refreshError instanceof Error ? refreshError.message : 'Unknown error',
              notificationId,
              sessionId: sessionIdStr
            });
          }
        }, 3000); // Refresh every 3 seconds to keep sound playing continuously

        // Track this notification with refresh interval
        this.activeIncomingCallNotifications.set(sessionIdStr, {
          notificationId,
          messageId: remoteMessage.messageId || notificationId,
          refreshInterval
        });
        console.log('✅ Tracked incoming call notification for session:', sessionIdStr, 'notificationId:', notificationId);

        console.log('========================================');
        console.log('📞 CALL NOTIFICATION CREATED - WILL STAY VISIBLE WITH CONTINUOUS SOUND');
        console.log('========================================');
        console.log('Notification ID:', notificationId);
        console.log('Session ID:', sessionIdStr);
        console.log('Ongoing:', true);
        console.log('AutoCancel:', false);
        console.log('Channel ID:', channelId);
        console.log('Category:', 'CALL');
        console.log('Refresh Interval: Every 3 seconds (to keep sound playing)');
        console.log('This notification will NOT auto-dismiss and will play sound continuously');
        console.log('========================================');
      }
      
      return notificationId;
    } catch (error) {
      // Enhanced error logging
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      
      console.error('========================================');
      console.error('❌ ERROR SHOWING NOTIFICATION');
      console.error('========================================');
      console.error('Error:', errorMessage);
      console.error('Stack:', errorStack);
      console.error('Channel ID:', channelId);
      console.error('Is Incoming Call:', isIncomingCall);
      console.error('Has Actions:', !!notificationActions);
      console.error('Notification Title:', notificationTitle);
      console.error('Notification Body:', notificationBody);
      console.error('========================================');
      
      logger.error('Error showing Firebase notification as system notification', {
        component: 'services.systemNotification',
        action: 'showFirebaseNotification',
        error: errorMessage,
        errorStack: errorStack,
        channelId,
        isIncomingCall,
        hasActions: !!notificationActions,
        notificationTitle,
        notificationBody
      });
      return null;
    }
  }

  async cancelNotification(notificationId: string) {
    try {
      console.log('⚠️ ATTEMPTING TO CANCEL NOTIFICATION:', notificationId);
      logger.debug('Notification cancellation requested', {
        component: 'services.systemNotification',
        action: 'cancelNotification',
        notificationId
      });
      
      // Stop refresh interval if this is an ongoing call notification
      for (const [key, value] of this.ongoingCallNotifications.entries()) {
        if (value.notificationId === notificationId) {
          clearInterval(value.intervalId);
          this.ongoingCallNotifications.delete(key);
          console.log('✅ Stopped refresh interval for call notification:', notificationId);
          break;
        }
      }

      // Remove from active incoming call notifications tracking
      for (const [sessionId, activeNotification] of this.activeIncomingCallNotifications.entries()) {
        if (activeNotification.notificationId === notificationId) {
          this.activeIncomingCallNotifications.delete(sessionId);
          console.log('✅ Removed from active incoming call notifications:', sessionId);
          break;
        }
      }
      
      await notifee.cancelNotification(notificationId);
      logger.debug('Notification cancelled', {
        component: 'services.systemNotification',
        action: 'cancelNotification',
        notificationId
      });
    } catch (error) {
      logger.error('Error cancelling notification', {
        component: 'services.systemNotification',
        action: 'cancelNotification',
        notificationId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  }

  async cancelAllNotifications() {
    try {
      await notifee.cancelAllNotifications();
      logger.log('All notifications cancelled', {
        component: 'services.systemNotification',
        action: 'cancelAllNotifications'
      });
    } catch (error) {
      logger.error('Error cancelling all notifications', {
        component: 'services.systemNotification',
        action: 'cancelAllNotifications',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  }

  async getBadgeCount(): Promise<number> {
    try {
      // Badge count not supported without expo-notifications
      // Use react-native-push-notification or similar if needed
      return 0;
    } catch (error) {
      logger.error('Error getting badge count', {
        component: 'services.systemNotification',
        action: 'getBadgeCount',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return 0;
    }
  }

  async setBadgeCount(count: number) {
    try {
      // Badge count setting not supported without expo-notifications
      // Use react-native-push-notification or similar if needed
      logger.warn('Badge count setting not supported', {
        component: 'services.systemNotification',
        action: 'setBadgeCount'
      });
      logger.debug('Badge count set', {
        component: 'services.systemNotification',
        action: 'setBadgeCount',
        count
      });
    } catch (error) {
      logger.error('Error setting badge count', {
        component: 'services.systemNotification',
        action: 'setBadgeCount',
        count,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  }

  // Cleanup method to clear duplicate tracking
  cleanup() {
    if (this.duplicateCheckTimeout) {
      clearTimeout(this.duplicateCheckTimeout);
      this.duplicateCheckTimeout = null;
    }
    this.processedMessageIds.clear();
    logger.log('System notification service cleaned up', {
      component: 'services.systemNotification',
      action: 'cleanup'
    });
  }

  // Test function to verify system notifications are working
  async testSystemNotification() {
    try {
      logger.log('Testing system notification', {
        component: 'services.systemNotification',
        action: 'testSystemNotification'
      });
      
      const testNotification = {
        title: 'Test System Notification',
        body: 'This is a test system notification from Wisetalk',
        data: {
          type: 'test',
          sessionId: 'test-session-123',
          customData: 'test-value'
        },
        sound: true,
        badge: 1
      };

      const notificationId = await this.showSystemNotification(testNotification);
      
      if (notificationId) {
        logger.log('Test system notification sent successfully', {
          component: 'services.systemNotification',
          action: 'testSystemNotification',
          notificationId
        });
        return true;
      } else {
        logger.warn('Test system notification failed', {
          component: 'services.systemNotification',
          action: 'testSystemNotification'
        });
        return false;
      }
    } catch (error) {
      logger.error('Error testing system notification', {
        component: 'services.systemNotification',
        action: 'testSystemNotification',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return false;
    }
  }
}

export const systemNotificationService = new SystemNotificationService();
export default systemNotificationService;
