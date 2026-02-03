import notifee, { AndroidAction, AndroidCategory, AndroidImportance, EventType } from '@notifee/react-native';
import { Platform } from 'react-native';
import logger from '../utils/logger';
import { navigate } from '../navigation/navigationRef';
import { setCurrentSession } from '../store/slices/sessionSlice';
import store from '../store/store';

class CallNotificationService {
  private channelId: string = 'call_notifications';
  private isInitialized = false;
  private ongoingCallNotificationId: string | null = null; // Track ongoing call notification to prevent loops
  private hangUpCallback: (() => void) | null = null; // Callback to trigger hang up from notification

  /**
   * Initialize notification channels
   */
  async initialize() {
    if (this.isInitialized) return;

    try {
      if (Platform.OS === 'android') {
        // Create a channel for call notifications
        await notifee.createChannel({
          id: this.channelId,
          name: 'Call Notifications',
          importance: AndroidImportance.HIGH,
          sound: 'default',
          vibration: true,
          vibrationPattern: [300, 500],
        });

        logger.log('Call notification channel created', {
          component: 'services.callNotification',
          action: 'initialize'
        });
      }

      // Set up notification event handlers
      this.setupNotificationHandlers();

      this.isInitialized = true;
      logger.log('Call notification service initialized', {
        component: 'services.callNotification',
        action: 'initialize'
      });
    } catch (error) {
      logger.error('Failed to initialize call notification service', {
        component: 'services.callNotification',
        action: 'initialize',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Setup notification event handlers
   */
  private setupNotificationHandlers() {
    // Handle notification press (when user taps notification)
    notifee.onForegroundEvent(({ type, detail }) => {
      if (type === EventType.PRESS) {
        logger.log('Call notification pressed', {
          component: 'services.callNotification',
          action: 'onForegroundEvent',
          notificationId: detail.notification?.id
        });
        this.handleNotificationPress(detail.notification?.data);
      } else if (type === EventType.ACTION_PRESS) {
        logger.log('Call notification action pressed', {
          component: 'services.callNotification',
          action: 'onForegroundEvent',
          pressAction: detail.pressAction?.id,
          notificationId: detail.notification?.id
        });
        this.handleNotificationAction(detail.pressAction?.id, detail.notification?.data);
      }
    });

    // Handle background notification events
    notifee.onBackgroundEvent(async ({ type, detail }) => {
      if (type === EventType.PRESS) {
        logger.log('Call notification pressed (background)', {
          component: 'services.callNotification',
          action: 'onBackgroundEvent',
          notificationId: detail.notification?.id
        });
        this.handleNotificationPress(detail.notification?.data);
      } else if (type === EventType.ACTION_PRESS) {
        logger.log('Call notification action pressed (background)', {
          component: 'services.callNotification',
          action: 'onBackgroundEvent',
          pressAction: detail.pressAction?.id,
          notificationId: detail.notification?.id
        });
        this.handleNotificationAction(detail.pressAction?.id, detail.notification?.data);
      }
    });
  }

  /**
   * Show call notification with Join Session button
   */
  async showCallNotification(sessionId: string, callerName: string, sessionData?: any) {
    try {
      // Validate inputs
      if (!sessionId || !callerName) {
        logger.warn('Invalid parameters for call notification', {
          component: 'services.callNotification',
          action: 'showCallNotification',
          sessionId,
          callerName
        });
        return null;
      }

      await this.initialize();

      // Safely stringify sessionData
      let sessionDataString: string | undefined;
      try {
        sessionDataString = sessionData ? JSON.stringify(sessionData) : undefined;
      } catch (stringifyError) {
        logger.warn('Failed to stringify sessionData', {
          component: 'services.callNotification',
          action: 'showCallNotification',
          error: stringifyError instanceof Error ? stringifyError.message : 'Unknown error'
        });
        // Continue without sessionData
      }

      const notificationId = await notifee.displayNotification({
        title: 'Incoming Call',
        body: `${callerName} wants to start a session`,
        data: {
          type: 'call',
          sessionId: String(sessionId),
          callerName: String(callerName),
          sessionData: sessionDataString,
          notificationId: '' // Will be set after creation
        },
        android: {
          channelId: this.channelId,
          importance: AndroidImportance.HIGH,
          pressAction: {
            id: 'default',
          },
          actions: [
            {
              title: 'Join Session',
              pressAction: {
                id: 'join-session',
              },
              icon: 'ic_call',
            } as AndroidAction,
            {
              title: 'Decline',
              pressAction: {
                id: 'decline-call',
              },
              icon: 'ic_close',
            } as AndroidAction,
          ],
          category: AndroidCategory.CALL,
          smallIcon: 'ic_launcher',
          largeIcon: sessionData?.avatar || undefined,
          showTimestamp: true,
          autoCancel: false,
          ongoing: true,
          fullScreenAction: {
            id: 'join-session',
          },
        },
        ios: {
          sound: 'default',
          categoryId: 'CALL',
          interruptionLevel: 'critical',
          foregroundPresentationOptions: {
            alert: true,
            badge: true,
            sound: true,
          },
        },
      });

      // Update notification with its own ID for cancellation
      if (notificationId) {
        try {
          await notifee.displayNotification({
            id: notificationId,
            data: {
              type: 'call',
              sessionId: String(sessionId),
              callerName: String(callerName),
              sessionData: sessionDataString,
              notificationId: String(notificationId)
            },
          });
        } catch (updateError) {
          // Log but don't fail - notification was already created
          logger.warn('Failed to update notification with ID', {
            component: 'services.callNotification',
            action: 'showCallNotification',
            notificationId,
            error: updateError instanceof Error ? updateError.message : 'Unknown error'
          });
        }
      }

      logger.log('Call notification displayed', {
        component: 'services.callNotification',
        action: 'showCallNotification',
        notificationId,
        sessionId,
        callerName
      });

      return notificationId;
    } catch (error) {
      // Use warn instead of error for handled exceptions to avoid error overlay
      logger.warn('Failed to show call notification', {
        component: 'services.callNotification',
        action: 'showCallNotification',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined,
        sessionId,
        callerName
      });
      return null;
    }
  }

  /**
   * Handle notification press (tap on notification)
   */
  private handleNotificationPress(data?: any) {
    try {
      if (!data || data.type !== 'call') {
        return;
      }

      const sessionId = data.sessionId;
      if (!sessionId) {
        logger.warn('No sessionId in notification data', {
          component: 'services.callNotification',
          action: 'handleNotificationPress'
        });
        return;
      }

      logger.log('Navigating to incoming call screen from notification tap', {
        component: 'services.callNotification',
        action: 'handleNotificationPress',
        sessionId
      });

      // Parse session data if available
      if (data.sessionData) {
        try {
          const sessionData = typeof data.sessionData === 'string' 
            ? JSON.parse(data.sessionData) 
            : data.sessionData;
          
          // Dispatch session to Redux store
          store.dispatch(setCurrentSession(sessionData));
        } catch (parseError) {
          logger.warn('Failed to parse session data from notification', {
            component: 'services.callNotification',
            action: 'handleNotificationPress',
            error: parseError instanceof Error ? parseError.message : 'Unknown error'
          });
        }
      }

      // Navigate to incoming call screen
      navigate('IncomingCall', { id: sessionId, sessionId: sessionId });
    } catch (error) {
      logger.error('Error handling notification press', {
        component: 'services.callNotification',
        action: 'handleNotificationPress',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Handle notification action button press
   */
  private async handleNotificationAction(actionId: string | undefined, data?: any) {
    try {
      if (!data || data.type !== 'call') {
        return;
      }

      const sessionId = data.sessionId;
      if (!sessionId) {
        logger.warn('No sessionId in notification data', {
          component: 'services.callNotification',
          action: 'handleNotificationAction',
          actionId
        });
        return;
      }

      if (actionId === 'join-session') {
        logger.log('Join Session button pressed', {
          component: 'services.callNotification',
          action: 'handleNotificationAction',
          sessionId
        });

        // Cancel the notification first
        if (data.notificationId) {
          await notifee.cancelNotification(data.notificationId);
        } else {
          // Cancel all notifications if no specific ID
          await notifee.cancelAllNotifications();
        }

        // Parse session data if available
        if (data.sessionData) {
          try {
            const sessionData = typeof data.sessionData === 'string' 
              ? JSON.parse(data.sessionData) 
              : data.sessionData;
            
            // Dispatch session to Redux store
            store.dispatch(setCurrentSession(sessionData));
            
            logger.log('Session data set from notification, navigating to call', {
              component: 'services.callNotification',
              action: 'handleNotificationAction',
              sessionId,
              sessionName: sessionData.name
            });

            // Small delay to ensure Redux state is updated
            setTimeout(() => {
              // Navigate directly to call screen (bypassing incoming call screen)
              navigate('Call', { sessionId: sessionId });
            }, 100);
          } catch (parseError) {
            logger.warn('Failed to parse session data from notification, navigating anyway', {
              component: 'services.callNotification',
              action: 'handleNotificationAction',
              error: parseError instanceof Error ? parseError.message : 'Unknown error'
            });
            
            // Navigate even if session data parsing fails
            setTimeout(() => {
              navigate('Call', { sessionId: sessionId });
            }, 100);
          }
        } else {
          // Navigate even without session data
          setTimeout(() => {
            navigate('Call', { sessionId: sessionId });
          }, 100);
        }

      } else if (actionId === 'decline-call') {
        logger.log('Decline button pressed', {
          component: 'services.callNotification',
          action: 'handleNotificationAction',
          sessionId
        });

        // Cancel the notification
        if (data.notificationId) {
          notifee.cancelNotification(data.notificationId);
        }

        // Optionally emit decline event to socket
        // This can be handled by the socket service if needed
      } else if (actionId === 'hang-up') {
        logger.log('Hang up button pressed from ongoing call notification', {
          component: 'services.callNotification',
          action: 'handleNotificationAction',
          sessionId
        });

        // Cancel the ongoing call notification
        if (data.notificationId) {
          await notifee.cancelNotification(data.notificationId);
          this.ongoingCallNotificationId = null;
        }

        // Trigger hang up callback if registered
        if (this.hangUpCallback) {
          try {
            this.hangUpCallback();
            logger.log('Hang up callback triggered from notification', {
              component: 'services.callNotification',
              action: 'handleNotificationAction'
            });
          } catch (error) {
            logger.error('Error triggering hang up callback', {
              component: 'services.callNotification',
              action: 'handleNotificationAction',
              error: error instanceof Error ? error.message : 'Unknown error'
            });
          }
        } else {
          logger.warn('No hang up callback registered', {
            component: 'services.callNotification',
            action: 'handleNotificationAction'
          });
        }
      }
    } catch (error) {
      logger.error('Error handling notification action', {
        component: 'services.callNotification',
        action: 'handleNotificationAction',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Show ongoing call notification with Hang up button
   */
  async showOngoingCallNotification(sessionId: string, participantName: string, sessionData?: any) {
    try {
      await this.initialize();

      // Check if notification still exists in system
      let notificationExists = false;
      // Validate that we have a valid notification ID (non-empty string)
      // Reset invalid IDs to null
      if (this.ongoingCallNotificationId && 
          (typeof this.ongoingCallNotificationId !== 'string' || this.ongoingCallNotificationId.trim().length === 0)) {
        logger.warn('Invalid notification ID stored, resetting', {
          component: 'services.callNotification',
          action: 'showOngoingCallNotification',
          invalidId: this.ongoingCallNotificationId
        });
        this.ongoingCallNotificationId = null;
      }
      
      const hasValidNotificationId = this.ongoingCallNotificationId && 
                                    typeof this.ongoingCallNotificationId === 'string' && 
                                    this.ongoingCallNotificationId.trim().length > 0;
      
      if (hasValidNotificationId) {
        try {
          const displayedNotifications = await notifee.getDisplayedNotifications();
          notificationExists = displayedNotifications.some(
            n => n.id === this.ongoingCallNotificationId
          );
        } catch (checkError) {
          logger.warn('Failed to check existing notifications', {
            component: 'services.callNotification',
            action: 'showOngoingCallNotification',
            error: checkError instanceof Error ? checkError.message : 'Unknown error'
          });
        }
      }

      // If notification exists, update it; otherwise create new one
      // Only use existing ID if it exists, is valid, and is still displayed
      const notificationId = (notificationExists && hasValidNotificationId) 
        ? this.ongoingCallNotificationId 
        : undefined;
      
      // Prepare data object - all values must be strings for Notifee
      const notificationData: Record<string, string> = {
        type: 'ongoing-call',
        sessionId: String(sessionId),
        participantName: String(participantName),
      };
      
      // Only add optional fields if they exist (as strings)
      if (sessionData) {
        notificationData.sessionData = JSON.stringify(sessionData);
      }
      if (notificationId) {
        notificationData.notificationId = String(notificationId);
      }
      
      // Build notification config - only include id if we have a valid one
      const notificationConfig: any = {
        title: 'Ongoing call',
        body: `Active call with ${participantName}`,
        data: notificationData,
        android: {
          channelId: this.channelId,
          importance: AndroidImportance.HIGH,
          pressAction: { id: 'default' },
          actions: [
            {
              title: 'Hang up',
              pressAction: { id: 'hang-up' },
              icon: 'ic_close',
            } as AndroidAction,
          ],
          category: AndroidCategory.CALL,
          smallIcon: 'ic_launcher',
          largeIcon: sessionData?.avatar || undefined,
          showTimestamp: true,
          chronometerDirection: 'up', // Show call duration
          autoCancel: false, // CRITICAL: Don't auto-dismiss
          ongoing: true, // CRITICAL: Keep notification visible (sustained, non-dismissible)
          visibility: 1, // Public visibility
          onlyAlertOnce: true, // Don't alert repeatedly
        },
        ios: {
          sound: 'default',
          categoryId: 'CALL',
          interruptionLevel: 'active',
          foregroundPresentationOptions: {
            alert: true,
            badge: true,
            sound: false, // Don't play sound for ongoing call
          },
        },
      };
      
      // Only include id if we have a valid notification ID to update
      // Double-check that the ID is valid before including it
      if (notificationId && typeof notificationId === 'string' && notificationId.trim().length > 0) {
        notificationConfig.id = notificationId;
        logger.debug('Using existing notification ID for update', {
          component: 'services.callNotification',
          action: 'showOngoingCallNotification',
          notificationId: notificationId
        });
      } else {
        logger.debug('Creating new notification (no valid existing ID)', {
          component: 'services.callNotification',
          action: 'showOngoingCallNotification',
          storedId: this.ongoingCallNotificationId,
          notificationExists
        });
      }

      const createdNotificationId = await notifee.displayNotification(notificationConfig);
      
      // Update notification with its own ID (all data values must be strings)
      // Only update if we got a valid notification ID back
      if (createdNotificationId && typeof createdNotificationId === 'string' && createdNotificationId.trim().length > 0) {
        const updateData: Record<string, string> = {
          type: 'ongoing-call',
          sessionId: String(sessionId),
          participantName: String(participantName),
          notificationId: String(createdNotificationId)
        };
        
        if (sessionData) {
          updateData.sessionData = JSON.stringify(sessionData);
        }
        
        try {
          await notifee.displayNotification({
            id: createdNotificationId,
            data: updateData,
          });
          this.ongoingCallNotificationId = createdNotificationId;
        } catch (updateError) {
          logger.warn('Failed to update notification data', {
            component: 'services.callNotification',
            action: 'showOngoingCallNotification',
            error: updateError instanceof Error ? updateError.message : 'Unknown error',
            notificationId: createdNotificationId
          });
          // Still store the ID even if update fails
          this.ongoingCallNotificationId = createdNotificationId;
        }
        
        logger.log('Ongoing call notification displayed/updated', {
          component: 'services.callNotification',
          action: 'showOngoingCallNotification',
          notificationId: createdNotificationId,
          sessionId,
          participantName,
          wasExisting: notificationExists
        });
      }

      return createdNotificationId;
    } catch (error) {
      logger.error('Failed to show ongoing call notification', {
        component: 'services.callNotification',
        action: 'showOngoingCallNotification',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return null;
    }
  }

  /**
   * Cancel ongoing call notification
   */
  async cancelOngoingCallNotification() {
    try {
      if (this.ongoingCallNotificationId) {
        await notifee.cancelNotification(this.ongoingCallNotificationId);
        logger.log('Ongoing call notification cancelled', {
          component: 'services.callNotification',
          action: 'cancelOngoingCallNotification',
          notificationId: this.ongoingCallNotificationId
        });
        this.ongoingCallNotificationId = null;
      }
    } catch (error) {
      logger.error('Failed to cancel ongoing call notification', {
        component: 'services.callNotification',
        action: 'cancelOngoingCallNotification',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Register callback for hang up action from notification
   */
  setHangUpCallback(callback: (() => void) | null) {
    this.hangUpCallback = callback;
    logger.debug('Hang up callback registered', {
      component: 'services.callNotification',
      action: 'setHangUpCallback',
      hasCallback: !!callback
    });
  }

  /**
   * Cancel call notification (incoming call notifications)
   * This also stops any refresh intervals from systemNotificationService
   */
  async cancelCallNotification(notificationId?: string) {
    try {
      if (notificationId) {
        await notifee.cancelNotification(notificationId);
      } else {
        // Cancel all incoming call notifications (but not ongoing call notification)
        // We need to cancel by checking notification data type
        const allNotifications = await notifee.getDisplayedNotifications();
        for (const notification of allNotifications) {
          const data = notification.notification.data;
          // Only cancel incoming call notifications, not ongoing call notifications
          if (data && (data.type === 'call' || data.notificationType === 'INCOMING_CALL_DETAIL') && data.type !== 'ongoing-call') {
            await notifee.cancelNotification(notification.id);
          }
        }
      }

      logger.log('Call notification cancelled', {
        component: 'services.callNotification',
        action: 'cancelCallNotification',
        notificationId
      });
    } catch (error) {
      logger.error('Failed to cancel call notification', {
        component: 'services.callNotification',
        action: 'cancelCallNotification',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}

export default new CallNotificationService();
