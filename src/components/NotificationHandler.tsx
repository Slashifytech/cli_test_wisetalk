// Removed useNavigation and useRoute - NotificationHandler is outside NavigationContainer
// Using navigationRef instead
// DO NOT import native modules at top level - they will be imported dynamically in useEffect
import { jwtDecode } from 'jwt-decode';
import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNotificationStore } from '../hooks/useNotificationStore';
import { ChatItem } from '../interfaces/chat.interface';
import { getProfileService } from '../services';
import { systemNotificationService } from '../services/systemNotification.service';
import { clearSelectedChat, setSelectedChat } from '../store/slices/chatSlice';
import { clearCurrentSession, setCurrentSession } from '../store/slices/sessionSlice';
import { SessionMetaData } from '../interfaces/sessions.interface';
import { RootState } from '../store/store';
import { navigate, navigationRef } from '../navigation/navigationRef';
import logger from '../utils/logger';

interface NotificationHandlerProps {
  children: React.ReactNode;
}

interface NotificationState {
  visible: boolean;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  data?: any;
}

// Helper function to navigate using navigationRef (works outside NavigationContainer)
const navigateToRoute = (path: string, params?: any) => {
  if (!navigationRef.isReady()) {
    logger.warn('Navigation not ready, deferring navigation', {
      component: 'components.NotificationHandler',
      action: 'navigateToRoute',
      path
    });
    // Defer navigation if navigationRef is not ready
    setTimeout(() => navigateToRoute(path, params), 500);
    return;
  }

  // Map Expo Router paths to React Navigation screen names
  const routeMap: { [key: string]: string } = {
    '/chat': 'Chat',
    '/sessions': 'Sessions',
    '/account/wallet': 'Wallet',
    '/notifications': 'Notifications',
    '/profile': 'Profile',
    '/incoming-call': 'IncomingCall',
  };
  
  // Handle dynamic routes
  if (path.startsWith('/chat/')) {
    const chatId = path.replace('/chat/', '');
    navigate('ChatDetail', { id: chatId });
  } else if (path.startsWith('/sessions/')) {
    const sessionId = path.replace('/sessions/', '');
    navigate('SessionDetail', { id: sessionId });
  } else if (path.startsWith('/profile/')) {
    const profilePath = path.replace('/profile/', '');
    navigate(`Profile${profilePath.charAt(0).toUpperCase() + profilePath.slice(1)}`, params);
  } else if (path.startsWith('/incoming-call/')) {
    // Handle incoming call with sessionId
    const sessionId = path.replace('/incoming-call/', '');
    navigate('IncomingCall', { id: sessionId, sessionId: sessionId });
  } else {
    const screenName = routeMap[path] || path;
    navigate(screenName, params);
  }
};

export const NotificationHandler: React.FC<NotificationHandlerProps> = ({ children }) => {
  // Get current route name from navigationRef instead of useRoute (since we're outside NavigationContainer)
  const getCurrentPathname = (): string => {
    if (navigationRef.isReady()) {
      const currentRoute = navigationRef.getCurrentRoute();
      return currentRoute?.name || '';
    }
    return '';
  };
  
  const [currentPathname, setCurrentPathname] = React.useState<string>('');
  
  // Update current pathname when navigation changes
  React.useEffect(() => {
    const updatePathname = () => {
      setCurrentPathname(getCurrentPathname());
    };
    
    // Update immediately
    updatePathname();
    
    // Set up interval to check for route changes (since we can't use navigation listener outside NavigationContainer)
    const interval = setInterval(updatePathname, 500);
    
    return () => clearInterval(interval);
  }, []);
  const dispatch = useDispatch();
  const { markAsRead, fetchNotifications } = useNotificationStore();
  const { accessToken } = useSelector((state: RootState) => state.auth);
  const { userId } = useSelector((state: RootState) => state.user);
  const { selectedChat } = useSelector((state: RootState) => state.chat);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const [notification, setNotification] = useState<NotificationState>({
    visible: false,
    title: '',
    message: '',
    type: 'info',
  });

  // Track recently processed message IDs to prevent duplicates
  const processedMessageIds = useRef<Set<string>>(new Set());
  const duplicateCheckTimeout = useRef<NodeJS.Timeout | null>(null);
  
  // Flag to prevent navigation during app initialization
  const isInitialized = useRef<boolean>(false);
  const initializationTimeout = useRef<NodeJS.Timeout | null>(null);
  
  // Helper function to normalize room codes (same logic as chat detail page)
  const normalizeRoomCode = (roomCode: string | null | undefined): string | null => {
    if (!roomCode || typeof roomCode !== 'string') return null;
    return roomCode.trim().toLowerCase();
  };
  
  // Check if we're already on the same chat page - if so, skip navigation
  const shouldSkipNavigationForSameChat = (notificationRoomCode: string | null | undefined): boolean => {
    // Check if we're on a chat detail page
    const isOnChatPage = currentPathname && currentPathname.includes('Chat');
    if (!isOnChatPage) return false;
    
    // Check if we have a selectedChat with the same room code
    if (!selectedChat || !notificationRoomCode) return false;
    
    const normalizedCurrentRoomCode = normalizeRoomCode(selectedChat.roomCode);
    const normalizedNotificationRoomCode = normalizeRoomCode(notificationRoomCode);
    
    const isSameRoom = normalizedCurrentRoomCode === normalizedNotificationRoomCode && normalizedCurrentRoomCode !== null;
    
    if (isSameRoom) {
      logger.log('Already on same chat page - skipping navigation, socket will handle new message', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation',
        currentRoomCode: selectedChat.roomCode,
        notificationRoomCode: notificationRoomCode,
        pathname: currentPathname
      });
    }
    
    return isSameRoom;
  };
  
  // Flag to prevent duplicate navigation for the same path
  const isNavigating = useRef<boolean>(false);
  const lastNavigationPath = useRef<string>('');
  const lastNavigationTime = useRef<number>(0);

  // Function to check if message is duplicate
  const isDuplicateMessage = (messageId: string): boolean => {
    if (processedMessageIds.current.has(messageId)) {
      logger.debug('Duplicate message detected, skipping', {
        component: 'components.NotificationHandler',
        action: 'isDuplicateMessage',
        messageId
      });
      return true;
    }
    
    // Add message ID to processed set
    processedMessageIds.current.add(messageId);
    
    // Clean up old message IDs after 30 seconds to prevent memory leaks
    if (duplicateCheckTimeout.current) {
      clearTimeout(duplicateCheckTimeout.current);
    }
    
    duplicateCheckTimeout.current = setTimeout(() => {
      processedMessageIds.current.clear();
      logger.debug('Cleared processed message IDs cache', {
        component: 'components.NotificationHandler',
        action: 'isDuplicateMessage'
      });
    }, 30000); // 30 seconds
    
    return false;
  };

  useEffect(() => {
    let systemNotificationListener: any;
    let systemNotificationReceivedListener: any;
    let messagingUnsubscribe: (() => void) | null = null;
    
    const initializeNotifications = async () => {
      try {
        // Wait for native modules to be ready
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Use only Firebase messaging - removed expo-notifications
        const messagingModule = await import('@react-native-firebase/messaging');
        const messaging = messagingModule.default;
        type FirebaseMessagingTypes = typeof messagingModule.FirebaseMessagingTypes;
        
        // Notifications handled by Firebase only
        const Notifications = null; // Not using expo-notifications anymore
        
        logger.log('Initializing Firebase Messaging Notification Handler', {
          component: 'components.NotificationHandler',
          action: 'useEffect'
        });
        
        // Set initialization flag after a delay to allow app to fully load
        initializationTimeout.current = setTimeout(() => {
          isInitialized.current = true;
          logger.log('App initialization complete, notification navigation enabled', {
            component: 'components.NotificationHandler',
            action: 'useEffect'
          });
        }, 2000); // 2 seconds delay
        
        // System notifications handled by Firebase only - removed expo-notifications
        // Firebase messaging handles all notification events via onNotificationOpenedApp
        // which is set up in setupMessaging function below
        systemNotificationListener = null; // Not using expo-notifications

    // System notifications handled by Firebase only
    const systemNotificationReceivedListener = null;

    const setupMessaging = async () => {
      try {
        // Initialize system notification service first
        logger.log('Initializing system notification service', {
          component: 'components.NotificationHandler',
          action: 'setupMessaging'
        });
        await systemNotificationService.initialize();

        // Check if messaging is available
        if (!messaging) {
          logger.error('Firebase messaging is not available', {
            component: 'components.NotificationHandler',
            action: 'setupMessaging'
          });
          return;
        }

        // Check if Firebase is initialized before using messaging
        try {
          const { getApps } = await import('@react-native-firebase/app');
          const apps = getApps();
          if (apps.length === 0) {
            logger.error('Firebase not initialized - google-services.json missing. Push notifications will not work.', {
              component: 'components.NotificationHandler',
              action: 'setupMessaging',
              fix: 'Add google-services.json to android/app/ directory'
            });
            return;
          }
        } catch (firebaseError) {
          logger.error('Cannot check Firebase initialization', {
            component: 'components.NotificationHandler',
            action: 'setupMessaging',
            error: firebaseError instanceof Error ? firebaseError.message : 'Unknown error'
          });
          return;
        }

        logger.log('Firebase messaging is available', {
          component: 'components.NotificationHandler',
          action: 'setupMessaging'
        });

        // Handle foreground messages (when app is open and active)
        let unsubscribeForeground: (() => void) | null = null;
        try {
          unsubscribeForeground = messaging().onMessage(async (remoteMessage: any) => {
          
          // ========== CONSOLE LOG: FOREGROUND NOTIFICATION ==========
          console.log('========================================');
          console.log('📱 FOREGROUND NOTIFICATION RECEIVED');
          console.log('========================================');
          console.log('Full Notification Object:', JSON.stringify(remoteMessage, null, 2));
          console.log('Message ID:', remoteMessage.messageId);
          console.log('From:', remoteMessage.from);
          console.log('Sent Time:', remoteMessage.sentTime);
          console.log('Collapse Key:', remoteMessage.collapseKey);
          console.log('TTL:', remoteMessage.ttl);
          console.log('Priority:', remoteMessage.priority);
          console.log('---');
          console.log('Notification Title:', remoteMessage.notification?.title);
          console.log('Notification Body:', remoteMessage.notification?.body);
          console.log('Notification Image:', remoteMessage.notification?.android?.imageUrl);
          console.log('---');
          console.log('Data Payload:', JSON.stringify(remoteMessage.data, null, 2));
          if (remoteMessage.data) {
            console.log('Data Keys:', Object.keys(remoteMessage.data));
            Object.keys(remoteMessage.data).forEach(key => {
              console.log(`  - ${key}:`, remoteMessage.data[key]);
            });
          }
          console.log('========================================');
          // ========== END CONSOLE LOG ==========
          
          // Log collapse key analysis for debugging
          if (remoteMessage.collapseKey) {
            logger.debug('Collapse Key Analysis', {
              component: 'components.NotificationHandler',
              action: 'onMessage',
              collapseKey: remoteMessage.collapseKey,
              note: 'This should help Firebase group similar notifications. If same collapse key, Firebase should replace old notification.'
            });
          }
          
          // Check for duplicate messages
          if (remoteMessage.messageId && isDuplicateMessage(remoteMessage.messageId)) {
            logger.warn('Duplicate message detected, skipping', {
              component: 'components.NotificationHandler',
              action: 'onMessage',
              messageId: remoteMessage.messageId,
              from: remoteMessage.from,
              sentTime: remoteMessage.sentTime,
              collapseKey: remoteMessage.collapseKey,
              title: remoteMessage.notification?.title,
              body: remoteMessage.notification?.body,
              note: 'This appears to be a Firebase-side duplicate message issue'
            });
            return;
          }
          
          // Log data payload
          if (remoteMessage.data) {
            logger.debug('Data payload', {
              component: 'components.NotificationHandler',
              action: 'onMessage',
              data: remoteMessage.data
            });
          }
          
          // Check if this is a profile update notification and skip showing banner
          const notificationTitle = remoteMessage.notification?.title || '';
          const notificationBody = remoteMessage.notification?.body || '';
          
          // Skip showing banner for profile update notifications
          if (notificationTitle.includes('Profile Update Successful') || 
              notificationBody.includes('profile has been successfully updated')) {
            logger.debug('Skipping banner for profile update notification', {
              component: 'components.NotificationHandler',
              action: 'onMessage'
            });
          } else {
            // Show custom notification banner for other notifications
            setNotification({
              visible: true,
              title: notificationTitle || 'New Message',
              message: notificationBody || 'You have a new notification',
              type: 'info',
              data: remoteMessage,
            });

            // Also show system notification in Android notification tray
            try {
              logger.debug('Showing system notification for foreground message', {
                component: 'components.NotificationHandler',
                action: 'onMessage'
              });
              await systemNotificationService.showFirebaseNotification(remoteMessage);
            } catch (error) {
              logger.error('Error showing system notification', {
                component: 'components.NotificationHandler',
                action: 'onMessage',
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
              });
            }
          }

          // Refetch notifications to update the store with latest data (debounced)
          try {
            logger.debug('Refetching notifications after onMessage', {
              component: 'components.NotificationHandler',
              action: 'onMessage'
            });
            await fetchNotifications(true); // Force refresh
            logger.log('Notifications refetched successfully', {
              component: 'components.NotificationHandler',
              action: 'onMessage'
            });
          } catch (error) {
            logger.error('Error refetching notifications', {
              component: 'components.NotificationHandler',
              action: 'onMessage',
              error: error instanceof Error ? error.message : String(error),
              errorStack: error instanceof Error ? error.stack : undefined
            });
          }
        });
        } catch (messagingError) {
          logger.error('Failed to set up foreground message handler', {
            component: 'components.NotificationHandler',
            action: 'setupMessaging',
            error: messagingError instanceof Error ? messagingError.message : 'Unknown error',
            fix: 'Ensure google-services.json is in android/app/ directory'
          });
        }

        // Handle notification open when app is in background
        let unsubscribeBackground: (() => void) | null = null;
        try {
          unsubscribeBackground = messaging().onNotificationOpenedApp((remoteMessage: any) => {
          // ========== CONSOLE LOG: BACKGROUND NOTIFICATION TAPPED ==========
          console.log('========================================');
          console.log('📱 BACKGROUND NOTIFICATION TAPPED');
          console.log('========================================');
          console.log('Full Notification Object:', JSON.stringify(remoteMessage, null, 2));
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
          
          logger.debug('Background notification opened app', {
            component: 'components.NotificationHandler',
            action: 'onNotificationOpenedApp',
            messageId: remoteMessage.messageId,
            from: remoteMessage.from,
            title: remoteMessage.notification?.title,
            body: remoteMessage.notification?.body,
            data: remoteMessage.data
          });
          
          handleNotificationNavigation(remoteMessage);
        });
        } catch (backgroundError) {
          logger.error('Failed to set up background notification handler', {
            component: 'components.NotificationHandler',
            action: 'setupMessaging',
            error: backgroundError instanceof Error ? backgroundError.message : 'Unknown error',
            fix: 'Ensure google-services.json is in android/app/ directory'
          });
        }

        // Check if app was opened from a notification (app was completely closed)
        try {
          messaging()
            .getInitialNotification()
            .then((remoteMessage: any | null) => {
            if (remoteMessage) {
              // ========== CONSOLE LOG: APP OPENED FROM NOTIFICATION (KILLED STATE) ==========
              console.log('========================================');
              console.log('📱 APP OPENED FROM NOTIFICATION (KILLED STATE)');
              console.log('========================================');
              console.log('Full Notification Object:', JSON.stringify(remoteMessage, null, 2));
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
              
              const data = remoteMessage.data;
              logger.log('App opened from notification (killed state)', {
                component: 'components.NotificationHandler',
                action: 'getInitialNotification',
                messageId: remoteMessage.messageId,
                from: remoteMessage.from,
                title: remoteMessage.notification?.title,
                body: remoteMessage.notification?.body,
                data: data,
                fullRemoteMessage: JSON.stringify(remoteMessage, null, 2),
                hasData: !!data,
                dataType: data?.type,
                hasPath: !!data?.path,
                pathValue: data?.path,
                hasSessionId: !!(data?.sessionId || data?.session_sessionId),
                hasMetadata: !!data?.metadata,
                metadata: data?.metadata,
                metadataType: typeof data?.metadata,
                hasTransactionTransactionId: !!data?.transaction_transactionId,
                transaction_transactionId: data?.transaction_transactionId,
                hasTransactionId: !!data?.transactionId,
                transactionId: data?.transactionId,
                allDataKeys: data ? Object.keys(data) : []
              });
              
              // When app is opened from killed state, we should navigate immediately
              // Don't wait for initialization delay - this is a user-initiated action
              if (remoteMessage.data) {
                // Check if we have a direct path (highest priority)
                const pathValue = typeof remoteMessage.data.path === 'string' ? remoteMessage.data.path : null;
                const hasValidPath = pathValue && !pathValue.includes('undefined') && pathValue.trim() !== '';
                
                // Check if we have session data to construct path
                const hasSessionData = remoteMessage.data.session_sessionId || remoteMessage.data.sessionId;
                const sessionId = remoteMessage.data.session_sessionId || remoteMessage.data.sessionId;
                const sessionType = remoteMessage.data.session_sessionType || remoteMessage.data.sessionType;
                const hasType = remoteMessage.data.type && typeof remoteMessage.data.type === 'string';
                
                logger.log('Processing initial notification for navigation', {
                  component: 'components.NotificationHandler',
                  action: 'getInitialNotification',
                  hasValidPath,
                  pathValue,
                  hasSessionData,
                  sessionId,
                  sessionType,
                  hasType,
                  type: remoteMessage.data.type
                });
                
                // If we have a valid path or session data or type, navigate immediately
                if (hasValidPath || hasSessionData || hasType) {
                  // Mark as initialized immediately for killed state navigation
                  isInitialized.current = true;
                  
                  logger.log('Navigating from killed state - bypassing initialization delay', {
                    component: 'components.NotificationHandler',
                    action: 'getInitialNotification',
                    hasValidPath,
                    pathValue,
                    hasSessionData,
                    sessionId,
                    hasType,
                    type: remoteMessage.data.type
                  });
                  
                  // Use setTimeout to ensure navigation happens after app is fully mounted
                  setTimeout(() => {
                    logger.log('Executing navigation from killed state', {
                      component: 'components.NotificationHandler',
                      action: 'getInitialNotification.navigate',
                      pathValue,
                      sessionId,
                      type: remoteMessage.data?.type
                    });
                    handleNotificationNavigation(remoteMessage);
                  }, 500); // Small delay to ensure router is ready
                } else {
                  logger.warn('App opened from notification but no valid navigation data', {
                    component: 'components.NotificationHandler',
                    action: 'getInitialNotification',
                    data: remoteMessage.data,
                    fullData: JSON.stringify(remoteMessage.data, null, 2)
                  });
                }
              } else {
                logger.warn('App opened from notification but no data payload', {
                  component: 'components.NotificationHandler',
                  action: 'getInitialNotification',
                  hasNotification: !!remoteMessage.notification
                });
              }
            } else {
              logger.debug('App was not opened from a notification', {
                component: 'components.NotificationHandler',
                action: 'getInitialNotification'
              });
            }
          })
          .catch((error) => {
            logger.error('Error getting initial notification', {
              component: 'components.NotificationHandler',
              action: 'getInitialNotification',
              error: error instanceof Error ? error.message : String(error),
              errorStack: error instanceof Error ? error.stack : undefined
            });
          });
        } catch (initialError) {
          logger.error('Failed to get initial notification', {
            component: 'components.NotificationHandler',
            action: 'setupMessaging',
            error: initialError instanceof Error ? initialError.message : 'Unknown error',
            fix: 'Ensure google-services.json is in android/app/ directory'
          });
        }

        // Store unsubscribe function
        unsubscribeRef.current = () => {
          if (unsubscribeForeground) unsubscribeForeground();
          if (unsubscribeBackground) unsubscribeBackground();
          // Only remove listeners if they exist (not null) and have remove method
          if (systemNotificationListener && typeof systemNotificationListener.remove === 'function') {
            try {
              systemNotificationListener.remove();
            } catch (e) {
              // Ignore errors if listener is already removed or invalid
            }
          }
          if (systemNotificationReceivedListener && typeof systemNotificationReceivedListener.remove === 'function') {
            try {
              systemNotificationReceivedListener.remove();
            } catch (e) {
              // Ignore errors if listener is already removed or invalid
            }
          }
        };

        logger.log('Firebase messaging handlers set up successfully', {
          component: 'components.NotificationHandler',
          action: 'setupMessaging'
        });
        
        // Log current permission status
        const authStatus = await messaging().hasPermission();
        logger.debug('Current messaging permission status', {
          component: 'components.NotificationHandler',
          action: 'setupMessaging',
          authStatus
        });
        
        // Log FCM token if available
        try {
          const token = await messaging().getToken();
          if (token) {
            logger.debug('FCM Token available', {
              component: 'components.NotificationHandler',
              action: 'setupMessaging',
              tokenPrefix: token.substring(0, 20)
            });
          } else {
            logger.warn('FCM Token not available', {
              component: 'components.NotificationHandler',
              action: 'setupMessaging'
            });
          }
        } catch (error) {
          logger.error('Error getting FCM token', {
            component: 'components.NotificationHandler',
            action: 'setupMessaging',
            error: error instanceof Error ? error.message : String(error),
            errorStack: error instanceof Error ? error.stack : undefined
          });
        }

      } catch (error) {
        logger.error('Error setting up Firebase messaging', {
          component: 'components.NotificationHandler',
          action: 'setupMessaging',
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
      }
    };

    setupMessaging();

        // Check for initial system notification (when app is opened from system notification)
        const checkInitialSystemNotification = async () => {
          try {
            // Firebase messaging handles initial notifications
            const initialNotification = await messaging().getInitialNotification();
        if (initialNotification) {
          logger.log('App opened from system notification (killed state)', {
            component: 'components.NotificationHandler',
            action: 'checkInitialSystemNotification',
            messageId: initialNotification.messageId,
            title: initialNotification.notification?.title || '',
            body: initialNotification.notification?.body || '',
            data: initialNotification.data,
            fullData: JSON.stringify(initialNotification.data, null, 2)
          });
          
          const data = initialNotification.data;
          
          // Check if we have navigation data (path, session data, or type)
          const pathValue = typeof data?.path === 'string' ? data.path : null;
          const hasValidPath = pathValue && !pathValue.includes('undefined') && pathValue.trim() !== '';
          const hasSessionData = data?.session_sessionId || data?.sessionId;
          const sessionId = data?.session_sessionId || data?.sessionId;
          const sessionType = data?.session_sessionType || data?.sessionType;
          const hasType = data?.type && typeof data.type === 'string';
          
          logger.log('Processing system notification for navigation', {
            component: 'components.NotificationHandler',
            action: 'checkInitialSystemNotification',
            hasValidPath,
            pathValue,
            hasSessionData,
            sessionId,
            sessionType,
            hasType,
            type: data?.type
          });
          
          // Navigate if we have any navigation data
          if (data && (hasValidPath || hasSessionData || hasType)) {
            // Mark as initialized immediately for killed state navigation
            isInitialized.current = true;
            
            // Use the Firebase message directly
            const mockRemoteMessage: any = initialNotification;
            
            logger.log('Navigating from system notification (killed state) - bypassing initialization delay', {
              component: 'components.NotificationHandler',
              action: 'checkInitialSystemNotification',
              pathValue,
              sessionId,
              type: data.type
            });
            
            // Use setTimeout to ensure navigation happens after app is fully mounted
            setTimeout(() => {
              logger.log('Executing navigation from system notification', {
                component: 'components.NotificationHandler',
                action: 'checkInitialSystemNotification.navigate',
                pathValue,
                sessionId,
                type: data.type
              });
              handleNotificationNavigation(mockRemoteMessage);
            }, 500); // Small delay to ensure router is ready
          } else {
            logger.warn('App opened from system notification but no valid navigation data', {
              component: 'components.NotificationHandler',
              action: 'checkInitialSystemNotification',
              hasData: !!data,
              hasType: hasType,
              hasSessionData: hasSessionData,
              hasValidPath: hasValidPath,
              fullData: JSON.stringify(data, null, 2)
            });
          }
        }
      } catch (error) {
        logger.error('Error checking initial system notification', {
          component: 'components.NotificationHandler',
          action: 'checkInitialSystemNotification',
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
      }
      };

      checkInitialSystemNotification();
      } catch (error) {
        logger.error('Error initializing notifications', {
          component: 'components.NotificationHandler',
          action: 'initializeNotifications',
          error: error instanceof Error ? error.message : String(error)
        });
      }
    };
    
    initializeNotifications();

    // Cleanup function
    return () => {
      logger.log('Cleaning up Firebase messaging handlers', {
        component: 'components.NotificationHandler',
        action: 'cleanup'
      });
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
      
      // Clean up duplicate check timeout
      if (duplicateCheckTimeout.current) {
        clearTimeout(duplicateCheckTimeout.current);
        duplicateCheckTimeout.current = null;
      }
      
      // Clean up initialization timeout
      if (initializationTimeout.current) {
        clearTimeout(initializationTimeout.current);
        initializationTimeout.current = null;
      }
      
      // Clear processed message IDs
      processedMessageIds.current.clear();
    };
  }, []);

  const handleNotificationPress = async () => {
    logger.debug('User tapped notification banner', {
      component: 'components.NotificationHandler',
      action: 'handleNotificationPress'
    });
    if (notification.data) {
      // Mark as read if notificationId is available
      if (notification.data.data?.notificationId) {
        try {
          await markAsRead(notification.data.data.notificationId);
        } catch (error) {
          logger.error('Error marking notification as read', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationPress',
            notificationId: notification.data.data.notificationId,
            error: error instanceof Error ? error.message : String(error),
            errorStack: error instanceof Error ? error.stack : undefined
          });
        }
      }
      handleNotificationNavigation(notification.data);
    }
    setNotification(prev => ({ ...prev, visible: false }));
  };

  const handleNotificationDismiss = () => {
    logger.debug('User dismissed notification banner', {
      component: 'components.NotificationHandler',
      action: 'handleNotificationDismiss'
    });
    setNotification(prev => ({ ...prev, visible: false }));
  };

  const handleNotificationNavigation = async (remoteMessage: any) => {
    // Debug logs for notification data and routing
    logger.debug('Starting notification navigation', {
      component: 'components.NotificationHandler',
      action: 'handleNotificationNavigation',
      messageId: remoteMessage.messageId,
      notificationType: remoteMessage.data?.type,
      fullRemoteMessage: JSON.stringify(remoteMessage, null, 2),
      notificationData: JSON.stringify(remoteMessage.data, null, 2)
    });
    
    logger.debug('Handling notification navigation', {
      component: 'components.NotificationHandler',
      action: 'handleNotificationNavigation',
      messageId: remoteMessage.messageId,
      data: remoteMessage.data
    });
    
    const data = remoteMessage.data;
    
    if (!data) {
      logger.warn('No data payload in notification, skipping navigation', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation'
      });
      logger.warn('No data payload in notification, skipping navigation', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation'
      });
      return; // Don't navigate anywhere if no data
    }

    // Check if we have session data (backend might be sending session_* fields instead of type)
    const hasSessionData = data.session_sessionId || data.sessionId;
    const sessionId = data.session_sessionId || data.sessionId;
    const sessionType = data.session_sessionType || data.sessionType; // "Text" or "Video"
    
    // First check if there's a specific path in the notification data
    // If a valid path is provided, respect it (backend knows where to navigate)
    // Only construct path from session data if no valid path is provided
    const pathValue = typeof data.path === 'string' ? data.path : null;
    
    // Only navigate if app is fully initialized
    // However, if we have valid navigation data (path, sessionId, or type), proceed anyway
    // This handles the case when app is opened from killed state
    const hasValidNavigationData = (pathValue && !pathValue.includes('undefined') && pathValue.trim() !== '') || 
                                    hasSessionData || 
                                    (data.type && typeof data.type === 'string');
    
    if (!isInitialized.current && !hasValidNavigationData) {
      logger.warn('App not fully initialized and no valid navigation data, skipping navigation', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation',
        isInitialized: isInitialized.current,
        hasValidNavigationData,
        hasPath: !!pathValue,
        hasSessionData,
        hasType: !!(data.type && typeof data.type === 'string')
      });
      return;
    }
    
    // If we have valid navigation data but app isn't initialized, mark it as initialized
    // This handles killed state navigation
    if (!isInitialized.current && hasValidNavigationData) {
      logger.log('App not initialized but has valid navigation data - marking as initialized and proceeding', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation',
        hasValidNavigationData,
        pathValue,
        sessionId,
        type: data.type
      });
      isInitialized.current = true;
    }
    if (pathValue && !pathValue.includes('undefined')) {
      // Valid path provided - use it, but still set up session/chat data if available
      logger.debug('Using direct path from notification', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation',
        path: pathValue
      });
      logger.debug('Using notification path', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation',
        path: pathValue
      });
      
      // Check if this is a transaction notification and append transactionId query param
      // First check direct data fields, then check metadata
      let transactionId = data.transaction_transactionId || data.transactionId;
      
      // If not found in direct fields, try parsing metadata
      if (!transactionId && data.metadata) {
        try {
          const metadata = typeof data.metadata === 'string' 
            ? JSON.parse(data.metadata) 
            : data.metadata;
          transactionId = metadata?.transactionId || metadata?.transaction_transactionId;
          
          logger.log('Extracted transactionId from metadata', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            transactionId: transactionId,
            metadata: metadata
          });
        } catch (parseError) {
          logger.debug('Error parsing metadata for transactionId', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            metadata: data.metadata,
            error: parseError instanceof Error ? parseError.message : String(parseError)
          });
        }
      }
      
      if (transactionId && pathValue.includes('/account/all-transactions')) {
        const separator = pathValue.includes('?') ? '&' : '?';
        const updatedPath = `${pathValue}${separator}transactionId=${encodeURIComponent(transactionId.toString())}`;
        logger.log('Appending transactionId to path', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          originalPath: pathValue,
          updatedPath: updatedPath,
          transactionId: transactionId,
          source: data.transaction_transactionId || data.transactionId ? 'direct' : 'metadata'
        });
        navigateToRoute('/account/wallet-transactions', { transactionId });
        return;
      }
      
      // If we have session data, set up selectedChat or currentSession before navigation
      if (hasSessionData && (sessionType === 'Text' || sessionType === 'text')) {
        // For Text sessions, set up selectedChat even if navigating to sessions page
        // This ensures chat data is available if user navigates to chat later
        try {
          let expertData: any = null;
          let clientData: any = null;
          
          if (data.session_expert && typeof data.session_expert === 'string') {
            try {
              expertData = JSON.parse(data.session_expert);
            } catch (e) {
              logger.warn('Failed to parse expert data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              error: e instanceof Error ? e.message : String(e)
            });
            }
          }
          
          if (data.session_client && typeof data.session_client === 'string') {
            try {
              clientData = JSON.parse(data.session_client);
            } catch (e) {
              logger.warn('Failed to parse client data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              error: e instanceof Error ? e.message : String(e)
            });
            }
          }
          
          // Helper function to safely convert to string
          const toString = (value: string | object | undefined): string => {
            if (value === undefined || value === null) return '';
            if (typeof value === 'string') return value;
            return String(value);
          };

          const toBoolean = (value: any): boolean => {
            if (typeof value === 'boolean') return value;
            if (typeof value === 'string') return value === 'true' || value === 'True';
            return false;
          };
          
          // Determine which user is the "other" user
          // Priority: Use session_otherUserId if available, otherwise fallback to comparing with currentUserId
          const sessionOtherUserId = data.session_otherUserId ? toString(data.session_otherUserId) : null;
          const currentUserId = userId || null;
          let otherUser: any = null;
          let otherUserName = '';
          let otherUserAvatar = '';
          let otherUserIsOnline = false;
          let otherUserIsVerified = false;
          
          // First, try to use session_otherUserId to find the correct user
          if (sessionOtherUserId) {
            // Check if expertData matches session_otherUserId
            if (expertData && expertData.userId?.toString() === sessionOtherUserId) {
              otherUser = expertData;
              otherUserName = `${expertData.firstName || ''} ${expertData.lastName || ''}`.trim();
              const profilePic = expertData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
              otherUserIsOnline = toBoolean(expertData.isOnline);
              // Check wisetalkVerifiedAt - only show badge if it's not null
              otherUserIsVerified = expertData.wisetalkVerifiedAt !== null && expertData.wisetalkVerifiedAt !== undefined;
            } 
            // Check if clientData matches session_otherUserId
            else if (clientData && clientData.userId?.toString() === sessionOtherUserId) {
              otherUser = clientData;
              otherUserName = `${clientData.firstName || ''} ${clientData.lastName || ''}`.trim();
              const profilePic = clientData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
              otherUserIsOnline = toBoolean(clientData.isOnline);
              // Check wisetalkVerifiedAt - only show badge if it's not null
              otherUserIsVerified = clientData.wisetalkVerifiedAt !== null && clientData.wisetalkVerifiedAt !== undefined;
            }
          }
          
          // Fallback: if session_otherUserId not available or didn't match, use currentUserId comparison
          if (!otherUser && currentUserId) {
            const currentUserIdStr = currentUserId.toString();
            if (expertData && expertData.userId?.toString() !== currentUserIdStr) {
              otherUser = expertData;
              otherUserName = `${expertData.firstName || ''} ${expertData.lastName || ''}`.trim();
              const profilePic = expertData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
              otherUserIsOnline = toBoolean(expertData.isOnline);
              // Check wisetalkVerifiedAt - only show badge if it's not null
              otherUserIsVerified = expertData.wisetalkVerifiedAt !== null && expertData.wisetalkVerifiedAt !== undefined;
            } else if (clientData && clientData.userId?.toString() !== currentUserIdStr) {
              otherUser = clientData;
              otherUserName = `${clientData.firstName || ''} ${clientData.lastName || ''}`.trim();
              const profilePic = clientData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
              otherUserIsOnline = toBoolean(clientData.isOnline);
              // Check wisetalkVerifiedAt - only show badge if it's not null
              otherUserIsVerified = clientData.wisetalkVerifiedAt !== null && clientData.wisetalkVerifiedAt !== undefined;
            }
          } else if (!otherUser) {
            // Final fallback: use expert if available, otherwise client
            otherUser = expertData || clientData;
            if (otherUser) {
              otherUserName = `${otherUser.firstName || ''} ${otherUser.lastName || ''}`.trim();
              const profilePic = otherUser.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
              otherUserIsOnline = toBoolean(otherUser.isOnline);
              // Check wisetalkVerifiedAt - only show badge if it's not null
              otherUserIsVerified = otherUser.wisetalkVerifiedAt !== null && otherUser.wisetalkVerifiedAt !== undefined;
            }
          }
          
          const roomCodeValue = typeof data.session_roomCode === 'string' ? data.session_roomCode : 
                                typeof data.roomCode === 'string' ? data.roomCode : 
                                `chat:${data.session_expertId || ''}-${data.session_clientId || ''}`;
          
          if (sessionId && otherUserName && roomCodeValue) {
            // Parse clientId and expertId from notification data
            const clientIdValue = data.session_clientId ? parseInt(toString(data.session_clientId)) : undefined;
            const expertIdValue = data.session_expertId ? parseInt(toString(data.session_expertId)) : undefined;
            const otherUserIdValue = sessionOtherUserId ? parseInt(sessionOtherUserId) : undefined;
            
            // Check if we're already on the same chat page - if so, skip navigation
            if (shouldSkipNavigationForSameChat(roomCodeValue)) {
              // Update selectedChat with latest data (name, avatar, online status) but don't navigate
              const chatItem: ChatItem = {
                id: `chat-${sessionId}`,
                name: otherUserName,
                avatar: otherUserAvatar || '',
                roomCode: roomCodeValue,
                sessionId: parseInt(sessionId.toString()),
                lastMessage: '',
                timestamp: new Date().toISOString(),
                isOnline: otherUserIsOnline,
                isVerified: otherUserIsVerified,
                clientId: clientIdValue,
                expertId: expertIdValue,
                otherUserId: otherUserIdValue,
              };
              dispatch(setSelectedChat(chatItem));
              return; // Skip navigation - socket will handle the new message
            }
            
            const chatItem: ChatItem = {
              id: `chat-${sessionId}`,
              name: otherUserName,
              avatar: otherUserAvatar || '',
              roomCode: roomCodeValue,
              sessionId: parseInt(sessionId.toString()),
              lastMessage: '',
              timestamp: new Date().toISOString(),
              isOnline: otherUserIsOnline,
              isVerified: otherUserIsVerified,
              clientId: clientIdValue,
              expertId: expertIdValue,
              otherUserId: otherUserIdValue,
            };
            
            logger.debug('Setting selectedChat before navigation', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            path: pathValue
          });
            dispatch(setSelectedChat(chatItem));
            
            // Don't clear selectedChat here - let the chat detail page handle it when user navigates away
            // Clearing it here causes skeleton loader to show while page is still loading
            // The chat detail page already has guards to prevent stale state after login
            // Only clear currentSession to prevent stale session state
            setTimeout(() => {
              dispatch(clearCurrentSession());
            }, 1000);
          }
        } catch (error) {
          logger.warn('Error setting up chat data', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            error: error instanceof Error ? error.message : String(error)
          });
        }
      } else if (hasSessionData && (sessionType === 'Video' || sessionType === 'video')) {
        // For Video sessions, set up currentSession
        try {
          let expertData: any = null;
          let clientData: any = null;
          
          if (data.session_expert && typeof data.session_expert === 'string') {
            try {
              expertData = JSON.parse(data.session_expert);
            } catch (e) {
              logger.warn('Failed to parse expert data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              error: e instanceof Error ? e.message : String(e)
            });
            }
          }
          
          if (data.session_client && typeof data.session_client === 'string') {
            try {
              clientData = JSON.parse(data.session_client);
            } catch (e) {
              logger.warn('Failed to parse client data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              error: e instanceof Error ? e.message : String(e)
            });
            }
          }
          
          const currentUserId = userId || null;
          let otherUser: any = null;
          let otherUserName = '';
          let otherUserAvatar = '';
          
          if (currentUserId) {
            const currentUserIdStr = currentUserId.toString();
            if (expertData && expertData.userId?.toString() !== currentUserIdStr) {
              otherUser = expertData;
              otherUserName = `${expertData.firstName || ''} ${expertData.lastName || ''}`.trim();
              const profilePic = expertData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
            } else if (clientData && clientData.userId?.toString() !== currentUserIdStr) {
              otherUser = clientData;
              otherUserName = `${clientData.firstName || ''} ${clientData.lastName || ''}`.trim();
              const profilePic = clientData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
            }
          } else {
            otherUser = expertData || clientData;
            if (otherUser) {
              otherUserName = `${otherUser.firstName || ''} ${otherUser.lastName || ''}`.trim();
              const profilePic = otherUser.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
            }
          }
          
          const toString = (value: string | object | undefined): string => {
            if (value === undefined || value === null) return '';
            if (typeof value === 'string') return value;
            return String(value);
          };
          
          const scheduledStartsAt = toString(data.session_scheduledStartsAt);
          const scheduledEndsAt = toString(data.session_scheduledEndsAt);
          const sessionStatus = toString(data.session_status) || 'Upcoming';
          
          if (sessionId && otherUserName) {
            const sessionMetaData: SessionMetaData = {
              id: sessionId.toString(),
              name: otherUserName,
              avatar: otherUserAvatar || 'https://randomuser.me/api/portraits/men/1.jpg',
              date: scheduledStartsAt ? new Date(scheduledStartsAt).toLocaleDateString() : '',
              time: scheduledStartsAt && scheduledEndsAt ? `${new Date(scheduledStartsAt).toLocaleTimeString()} - ${new Date(scheduledEndsAt).toLocaleTimeString()}` : '',
              type: 'Video Call',
              sessionId: sessionId.toString(),
              rating: 4.8,
              status: sessionStatus.toLowerCase() === 'upcoming' ? 'upcoming' : 'past',
              sessionStatus: sessionStatus,
              myId: currentUserId ? (typeof currentUserId === 'number' ? currentUserId : parseInt(String(currentUserId))) : undefined,
              otherUserId: otherUser?.userId ? (typeof otherUser.userId === 'number' ? otherUser.userId : parseInt(String(otherUser.userId))) : undefined,
              clientId: parseInt(toString(data.session_clientId) || '0'),
              expertId: parseInt(toString(data.session_expertId) || '0'),
            };
            
            logger.debug('Setting currentSession before navigation', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              path: pathValue
            });
            dispatch(setCurrentSession(sessionMetaData));
            
            // Clear state after successful navigation (prevent stale state after login with new number)
            setTimeout(() => {
              dispatch(clearSelectedChat());
              dispatch(clearCurrentSession());
            }, 1000);
          }
        } catch (error) {
          logger.warn('Error setting up session data', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            error: error instanceof Error ? error.message : String(error)
          });
        }
      }
      
      // Check for duplicate navigation
      const now = Date.now();
      const isDuplicateNavigation = 
        isNavigating.current || 
        (lastNavigationPath.current === pathValue && (now - lastNavigationTime.current) < 2000);
      
      if (isDuplicateNavigation) {
        logger.warn('Duplicate navigation detected, skipping', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          path: pathValue,
          isNavigating: isNavigating.current,
          lastPath: lastNavigationPath.current,
          timeSinceLastNav: now - lastNavigationTime.current
        });
        return;
      }
      
      // If this is a chat notification (path includes /chat/), check if we're already on the same chat page
      if (pathValue && pathValue.includes('/chat/') && hasSessionData && (sessionType === 'Text' || sessionType === 'text')) {
        const roomCodeValue = typeof data.session_roomCode === 'string' ? data.session_roomCode : 
                              typeof data.roomCode === 'string' ? data.roomCode : 
                              `chat:${data.session_expertId || ''}-${data.session_clientId || ''}`;
        
        if (roomCodeValue && shouldSkipNavigationForSameChat(roomCodeValue)) {
          logger.log('Already on same chat page - skipping navigation, socket will handle new message', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            path: pathValue,
            roomCode: roomCodeValue
          });
          return; // Skip navigation - socket will handle the new message
        }
      }
      
      // Set navigation flags
      isNavigating.current = true;
      lastNavigationPath.current = pathValue;
      lastNavigationTime.current = now;
      
      // Navigate to the path provided by backend
      logger.log('Navigating to path from notification', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation',
        path: pathValue
      });
      navigateToRoute(pathValue);
      
      // Reset navigation flag after a delay
      setTimeout(() => {
        isNavigating.current = false;
      }, 2000);
      
      return;
    } else if (pathValue && pathValue.includes('undefined')) {
      logger.debug('Path contains undefined, will construct from data', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation',
        path: pathValue
      });
      // Don't return - continue to process the data to construct proper path
    }
    
    // If no type but we have session data, determine route based on session_sessionType
    if ((!data.type || typeof data.type !== 'string') && hasSessionData) {
      logger.debug('No type field, but session data found', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation',
        session_sessionId: data.session_sessionId,
        sessionId: data.sessionId,
        session_sessionType: sessionType,
        session_roomCode: data.session_roomCode,
        hasSessionExpert: !!data.session_expert,
        hasSessionClient: !!data.session_client
      });
      
      // If session type is "Text", handle as chat notification
      if (sessionType === 'Text' || sessionType === 'text') {
        logger.debug('Session type is Text, treating as chat notification', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          sessionType: sessionType
        });
      
      // Handle as chat notification with session_* fields
      try {
        // Parse expert and client data (they come as JSON strings)
        let expertData: any = null;
        let clientData: any = null;
        
        if (data.session_expert && typeof data.session_expert === 'string') {
          try {
            expertData = JSON.parse(data.session_expert);
            logger.debug('Parsed expert data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              expertData: expertData
            });
          } catch (e) {
            logger.warn('Failed to parse expert data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              error: e instanceof Error ? e.message : String(e)
            });
          }
        }
        
        if (data.session_client && typeof data.session_client === 'string') {
          try {
            clientData = JSON.parse(data.session_client);
            logger.debug('Parsed client data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              clientData: clientData
            });
          } catch (e) {
            logger.warn('Failed to parse client data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              error: e instanceof Error ? e.message : String(e)
            });
          }
        }
        
          // Helper function to safely convert to string
          const toString = (value: string | object | undefined): string => {
            if (value === undefined || value === null) return '';
            if (typeof value === 'string') return value;
            return String(value);
          };

          // Helper function to safely convert to boolean
          const toBoolean = (value: any): boolean => {
            if (typeof value === 'boolean') return value;
            if (typeof value === 'string') return value === 'true' || value === 'True';
            return false;
          };

          // Determine which user is the "other" user
          // Priority: Use session_otherUserId if available, otherwise fallback to comparing with currentUserId
          const sessionOtherUserId = data.session_otherUserId ? toString(data.session_otherUserId) : null;
          const currentUserId = userId || null;
          let otherUser: any = null;
          let otherUserName = '';
          let otherUserAvatar = '';
          let otherUserIsOnline = false;
          let otherUserIsVerified = false;
          
          // First, try to use session_otherUserId to find the correct user
          if (sessionOtherUserId) {
            // Check if expertData matches session_otherUserId
            if (expertData && expertData.userId?.toString() === sessionOtherUserId) {
              otherUser = expertData;
              otherUserName = `${expertData.firstName || ''} ${expertData.lastName || ''}`.trim();
              const profilePic = expertData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
              otherUserIsOnline = toBoolean(expertData.isOnline);
              // Check wisetalkVerifiedAt - only show badge if it's not null
              otherUserIsVerified = expertData.wisetalkVerifiedAt !== null && expertData.wisetalkVerifiedAt !== undefined;
            } 
            // Check if clientData matches session_otherUserId
            else if (clientData && clientData.userId?.toString() === sessionOtherUserId) {
              otherUser = clientData;
              otherUserName = `${clientData.firstName || ''} ${clientData.lastName || ''}`.trim();
              const profilePic = clientData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
              otherUserIsOnline = toBoolean(clientData.isOnline);
              // Check wisetalkVerifiedAt - only show badge if it's not null
              otherUserIsVerified = clientData.wisetalkVerifiedAt !== null && clientData.wisetalkVerifiedAt !== undefined;
            }
          }
          
          // Fallback: if session_otherUserId not available or didn't match, use currentUserId comparison
          if (!otherUser && currentUserId) {
            const currentUserIdStr = currentUserId.toString();
            if (expertData && expertData.userId?.toString() !== currentUserIdStr) {
              otherUser = expertData;
              otherUserName = `${expertData.firstName || ''} ${expertData.lastName || ''}`.trim();
              const profilePic = expertData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
              otherUserIsOnline = toBoolean(expertData.isOnline);
              // Check wisetalkVerifiedAt - only show badge if it's not null
              otherUserIsVerified = expertData.wisetalkVerifiedAt !== null && expertData.wisetalkVerifiedAt !== undefined;
            } else if (clientData && clientData.userId?.toString() !== currentUserIdStr) {
              otherUser = clientData;
              otherUserName = `${clientData.firstName || ''} ${clientData.lastName || ''}`.trim();
              const profilePic = clientData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
              otherUserIsOnline = toBoolean(clientData.isOnline);
              // Check wisetalkVerifiedAt - only show badge if it's not null
              otherUserIsVerified = clientData.wisetalkVerifiedAt !== null && clientData.wisetalkVerifiedAt !== undefined;
            }
          } else if (!otherUser) {
            // Final fallback: use expert if available, otherwise client
            otherUser = expertData || clientData;
            if (otherUser) {
              otherUserName = `${otherUser.firstName || ''} ${otherUser.lastName || ''}`.trim();
              const profilePic = otherUser.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
              otherUserIsOnline = toBoolean(otherUser.isOnline);
              // Check wisetalkVerifiedAt - only show badge if it's not null
              otherUserIsVerified = otherUser.wisetalkVerifiedAt !== null && otherUser.wisetalkVerifiedAt !== undefined;
            }
          }
          
          logger.debug('Determined other user', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            name: otherUserName,
            hasAvatar: !!otherUserAvatar,
            avatar: otherUserAvatar,
            isOnline: otherUserIsOnline,
            isVerified: otherUserIsVerified
          });
        
        // Get roomCode - handle both string and object types
        const roomCodeValue = typeof data.session_roomCode === 'string' ? data.session_roomCode : 
                              typeof data.roomCode === 'string' ? data.roomCode : 
                              `chat:${data.session_expertId || ''}-${data.session_clientId || ''}`;
        const roomCode = roomCodeValue;
        
        logger.debug('Constructed chat data', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          sessionId: sessionId,
          otherUserName: otherUserName,
          roomCode: roomCode,
          hasAvatar: !!otherUserAvatar,
          isOnline: otherUserIsOnline,
          isVerified: otherUserIsVerified
        });
        
        if (sessionId && otherUserName && roomCode) {
          // Check if we're already on the same chat page - if so, skip navigation
          if (shouldSkipNavigationForSameChat(roomCode)) {
            // Update selectedChat with latest data (name, avatar, online status) but don't navigate
            const chatItem: ChatItem = {
              id: `chat-${sessionId}`,
              name: otherUserName,
              avatar: otherUserAvatar || '',
              roomCode: roomCode,
              sessionId: parseInt(sessionId.toString()),
              lastMessage: '',
              timestamp: new Date().toISOString(),
              isOnline: otherUserIsOnline,
              isVerified: otherUserIsVerified,
            };
            dispatch(setSelectedChat(chatItem));
            return; // Skip navigation - socket will handle the new message
          }
          
          // Construct ChatItem with avatar, isOnline, and isVerified
          const chatItem: ChatItem = {
            id: `chat-${sessionId}`,
            name: otherUserName,
            avatar: otherUserAvatar || '',
            roomCode: roomCode,
            sessionId: parseInt(sessionId.toString()),
            lastMessage: '',
            timestamp: new Date().toISOString(),
            isOnline: otherUserIsOnline,
            isVerified: otherUserIsVerified,
          };
          
          logger.debug('Setting selectedChat with avatar, isOnline, and isVerified', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            path: `/chat/${sessionId}`,
            avatar: chatItem.avatar,
            isOnline: chatItem.isOnline,
            isVerified: chatItem.isVerified
          });
          dispatch(setSelectedChat(chatItem));
          navigateToRoute(`/chat/${sessionId}`);
          
          // Don't clear selectedChat here - let the chat detail page handle it when user navigates away
          // Clearing it here causes skeleton loader to show while page is still loading
          // The chat detail page already has guards to prevent stale state after login
          // Only clear currentSession to prevent stale session state
          setTimeout(() => {
            dispatch(clearCurrentSession());
          }, 1000);
          return;
        } else {
          logger.warn('Missing required data for chat', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            hasSessionId: !!sessionId,
            hasOtherUserName: !!otherUserName,
            hasRoomCode: !!roomCode
          });
        }
      } catch (error) {
        logger.error('Error processing session data as chat', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
      }
      } else if (sessionType === 'Video' || sessionType === 'video') {
        // Handle as session notification for Video type
        logger.debug('Session type is Video, navigating to session detail page', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          sessionType: sessionType
        });
        
        try {
          // Helper function to safely convert to string
          const toString = (value: string | object | undefined): string => {
            if (value === undefined || value === null) return '';
            if (typeof value === 'string') return value;
            return String(value);
          };
          
          // Parse expert and client data
          let expertData: any = null;
          let clientData: any = null;
          
          if (data.session_expert && typeof data.session_expert === 'string') {
            try {
              expertData = JSON.parse(data.session_expert);
            } catch (e) {
              logger.warn('Failed to parse expert data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              error: e instanceof Error ? e.message : String(e)
            });
            }
          }
          
          if (data.session_client && typeof data.session_client === 'string') {
            try {
              clientData = JSON.parse(data.session_client);
            } catch (e) {
              logger.warn('Failed to parse client data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              error: e instanceof Error ? e.message : String(e)
            });
            }
          }
          
          // Determine current user and other user
          const currentUserId = userId || null;
          let otherUser: any = null;
          let otherUserName = '';
          let otherUserAvatar = '';
          
          if (currentUserId) {
            const currentUserIdStr = currentUserId.toString();
            if (expertData && expertData.userId?.toString() !== currentUserIdStr) {
              otherUser = expertData;
              otherUserName = `${expertData.firstName || ''} ${expertData.lastName || ''}`.trim();
              const profilePic = expertData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
            } else if (clientData && clientData.userId?.toString() !== currentUserIdStr) {
              otherUser = clientData;
              otherUserName = `${clientData.firstName || ''} ${clientData.lastName || ''}`.trim();
              const profilePic = clientData.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
            }
          } else {
            otherUser = expertData || clientData;
            if (otherUser) {
              otherUserName = `${otherUser.firstName || ''} ${otherUser.lastName || ''}`.trim();
              const profilePic = otherUser.profilePicture || '';
              otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
            }
          }
          
          // Get session dates - safely convert to string
          const scheduledStartsAt = toString(data.session_scheduledStartsAt);
          const scheduledEndsAt = toString(data.session_scheduledEndsAt);
          const sessionStatus = toString(data.session_status) || 'Upcoming';
          
          // Construct SessionMetaData for currentSession
          if (sessionId && otherUserName) {
            const sessionMetaData: SessionMetaData = {
              id: sessionId.toString(),
              name: otherUserName,
              avatar: otherUserAvatar || 'https://randomuser.me/api/portraits/men/1.jpg',
              date: scheduledStartsAt ? new Date(scheduledStartsAt).toLocaleDateString() : '',
              time: scheduledStartsAt && scheduledEndsAt ? `${new Date(scheduledStartsAt).toLocaleTimeString()} - ${new Date(scheduledEndsAt).toLocaleTimeString()}` : '',
              type: 'Video Call',
              sessionId: sessionId.toString(),
              rating: 4.8,
              status: sessionStatus.toLowerCase() === 'upcoming' ? 'upcoming' : 'past',
              sessionStatus: sessionStatus,
              myId: currentUserId ? (typeof currentUserId === 'number' ? currentUserId : parseInt(String(currentUserId))) : undefined,
              otherUserId: otherUser?.userId ? (typeof otherUser.userId === 'number' ? otherUser.userId : parseInt(String(otherUser.userId))) : undefined,
              clientId: parseInt(toString(data.session_clientId) || '0'),
              expertId: parseInt(toString(data.session_expertId) || '0'),
            };
            
            logger.debug('Setting currentSession and navigating to session detail', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              path: `/sessions/${sessionId}`,
              sessionId: sessionId,
              sessionType: sessionType
            });
            
            dispatch(setCurrentSession(sessionMetaData));
            navigateToRoute(`/sessions/${sessionId}`);
            
            // Clear state after successful navigation (prevent stale state after login with new number)
            setTimeout(() => {
              dispatch(clearSelectedChat());
              dispatch(clearCurrentSession());
            }, 1000);
            return;
          } else {
            logger.warn('Missing required data for session', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              hasSessionId: !!sessionId,
              hasOtherUserName: !!otherUserName
            });
          }
        } catch (error) {
          logger.error('Error processing session data', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            error: error instanceof Error ? error.message : String(error),
            errorStack: error instanceof Error ? error.stack : undefined
          });
        }
      } else {
        logger.warn('Unknown session type, defaulting to session detail page', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          sessionType: sessionType
        });
        // Default: navigate to session detail page
        if (sessionId) {
          router.push(`/sessions/${sessionId}`);
          return;
        }
      }
    }
    
    // Only navigate if we have a valid notification type
    if (!data.type || typeof data.type !== 'string') {
      logger.warn('No valid notification type, skipping navigation', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation',
        type: data.type
      });
      logger.warn('No valid notification type, skipping navigation', {
        component: 'components.NotificationHandler',
        action: 'handleNotificationNavigation'
      });
      return;
    }
    
    logger.debug('Valid notification type found', {
      component: 'components.NotificationHandler',
      action: 'handleNotificationNavigation',
      type: data.type
    });

    // Navigate based on notification type
    logger.debug('Processing notification type', {
      component: 'components.NotificationHandler',
      action: 'handleNotificationNavigation',
      type: data.type
    });
    switch (data.type) {
      case 'chat':
        logger.debug('Chat notification detected', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          sessionId: data.sessionId,
          otherUserName: data.otherUserName,
          roomCode: data.roomCode,
          otherUserAvatar: data.otherUserAvatar,
          lastMessage: data.lastMessage,
          unreadCount: data.unreadCount
        });
        logger.debug('Navigating to chat', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          sessionId: data.sessionId,
          hasOtherUserName: !!data.otherUserName,
          hasRoomCode: !!data.roomCode
        });
        if (data.sessionId) {
          // Check if we have the required chat data from backend
          if (data.otherUserName && data.roomCode) {
            try {
              // Get current user ID from Redux or JWT token
              let currentUserId: string | number | null = userId || null;
              
              // Fallback: decode from JWT if userId not in Redux
              if (!currentUserId && accessToken) {
                try {
                  const decodedToken = jwtDecode(accessToken) as any;
                  currentUserId = decodedToken.id || decodedToken.userId || null;
                } catch (error) {
                  logger.warn('Failed to decode JWT for current user ID', {
                    component: 'components.NotificationHandler',
                    action: 'handleNotificationNavigation',
                    error: error instanceof Error ? error.message : String(error)
                  });
                }
              }

              // Helper function to safely convert Firebase data values to strings
              const toString = (value: string | object | undefined): string => {
                if (value === undefined || value === null) return '';
                if (typeof value === 'string') return value;
                return String(value);
              };

              // Helper function to safely convert to boolean
              const toBoolean = (value: string | object | boolean | undefined): boolean => {
                if (typeof value === 'boolean') return value;
                if (typeof value === 'string') return value === 'true';
                return false;
              };

              // Get verified status from notification data
              // Check if verified status is present in notification data
              const hasVerifiedInNotification = data.isVerified !== undefined && data.isVerified !== null;
              let isVerified = hasVerifiedInNotification ? toBoolean(data.isVerified) : false;
              
              // If verified status is not in notification data, try to fetch from user details
              if (!hasVerifiedInNotification && data.sessionId && accessToken) {
                try {
                  // Try to get userId from roomCode or session data
                  const sessionIdNum = parseInt(toString(data.sessionId));
                  if (!isNaN(sessionIdNum)) {
                    // Get session details to find the other user's ID
                    const { getSessionsService } = await import('../services');
                    const sessionsService = getSessionsService();
                    const sessionResponse = await sessionsService.getSession(sessionIdNum, accessToken);
                    const session = sessionResponse?.getSession;
                    
                    if (session) {
                      // Determine other user ID
                      const otherUserId = currentUserId && currentUserId.toString() === session.clientId?.toString() 
                        ? session.expertId 
                        : session.clientId;
                      
                      if (otherUserId) {
                        const profileService = getProfileService();
                        const userDetailsResponse = await profileService.getUserDetails(otherUserId, accessToken);
                        const userDetails = userDetailsResponse?.getUserDetails;
                        
                        if (userDetails) {
                          isVerified = userDetails.wisetalkVerified || false;
                          logger.log('Fetched verified status from user details', {
                            component: 'components.NotificationHandler',
                            action: 'handleNotificationNavigation',
                            sessionId: sessionIdNum,
                            otherUserId: otherUserId,
                            isVerified: isVerified
                          });
                        }
                      }
                    }
                  }
                } catch (error) {
                  logger.debug('Error fetching user details for verified status, using notification data', {
                    component: 'components.NotificationHandler',
                    action: 'handleNotificationNavigation',
                    error: error instanceof Error ? error.message : String(error)
                  });
                  // Continue with notification data if fetch fails
                }
              }

              // Construct ChatItem from notification data
              const notificationRoomCode = toString(data.roomCode);
              
              // Check if we're already on the same chat page - if so, skip navigation
              if (shouldSkipNavigationForSameChat(notificationRoomCode)) {
                // Update selectedChat with latest data (name, avatar, online status) but don't navigate
                const chatItem: ChatItem = {
                  id: `chat-${toString(data.sessionId)}`,
                  name: toString(data.otherUserName),
                  avatar: toString(data.otherUserAvatar) || '',
                  roomCode: notificationRoomCode,
                  sessionId: parseInt(toString(data.sessionId)),
                  lastMessage: toString(data.lastMessage),
                  timestamp: toString(data.timestamp) || new Date().toISOString(),
                  unreadCount: data.unreadCount ? parseInt(toString(data.unreadCount)) : undefined,
                  isOnline: toBoolean(data.isOnline),
                  isVerified: isVerified,
                  isRead: toBoolean(data.isRead),
                  messageType: toString(data.messageType) as 'text' | 'image' | 'voice' | 'document' | undefined,
                  sender: data.sender ? toString(data.sender) : undefined,
                  receiver: data.receiver ? toString(data.receiver) : undefined,
                };
                dispatch(setSelectedChat(chatItem));
                return; // Skip navigation - socket will handle the new message
              }
              
              const chatItem: ChatItem = {
                id: `chat-${toString(data.sessionId)}`,
                name: toString(data.otherUserName),
                avatar: toString(data.otherUserAvatar) || '',
                roomCode: notificationRoomCode,
                sessionId: parseInt(toString(data.sessionId)),
                lastMessage: toString(data.lastMessage),
                timestamp: toString(data.timestamp) || new Date().toISOString(),
                unreadCount: data.unreadCount ? parseInt(toString(data.unreadCount)) : undefined,
                isOnline: toBoolean(data.isOnline),
                isVerified: isVerified,
                isRead: toBoolean(data.isRead),
                messageType: toString(data.messageType) as 'text' | 'image' | 'voice' | 'document' | undefined,
                sender: data.sender ? toString(data.sender) : undefined,
                receiver: data.receiver ? toString(data.receiver) : undefined,
              };

              logger.log('Setting selectedChat before navigation', {
                component: 'components.NotificationHandler',
                action: 'handleNotificationNavigation',
                chatItem: {
                  id: chatItem.id,
                  name: chatItem.name,
                  sessionId: chatItem.sessionId,
                  roomCode: chatItem.roomCode
                }
              });

              // Set selectedChat in Redux before navigation
              dispatch(setSelectedChat(chatItem));
              
              // Navigate to chat detail screen
              const chatRoute = `/chat/${data.sessionId}`;
              logger.debug('Navigating to chat route', {
                component: 'components.NotificationHandler',
                action: 'handleNotificationNavigation',
                chatRoute: chatRoute
              });
              navigateToRoute(chatRoute);
              
              // Don't clear selectedChat here - let the chat detail page handle it when user navigates away
              // Clearing it here causes skeleton loader to show while page is still loading
              // The chat detail page already has guards to prevent stale state after login
              // Only clear currentSession to prevent stale session state
              setTimeout(() => {
                dispatch(clearCurrentSession());
              }, 1000);
            } catch (error) {
              logger.error('Error setting up chat navigation', {
                component: 'components.NotificationHandler',
                action: 'handleNotificationNavigation',
                sessionId: data.sessionId,
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
              });
              // Fallback: navigate without setting selectedChat (will show loading state)
              const chatRouteFallback = `/chat/${data.sessionId}`;
              logger.warn('Error in chat setup, navigating to fallback', {
                component: 'components.NotificationHandler',
                action: 'handleNotificationNavigation',
                chatRouteFallback: chatRouteFallback
              });
              navigateToRoute(chatRouteFallback);
            }
          } else {
            // Missing required data - log warning and navigate anyway
            logger.warn('Chat notification missing required data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              hasOtherUserName: !!data.otherUserName,
              hasRoomCode: !!data.roomCode,
              hasOtherUserAvatar: !!data.otherUserAvatar
            });
            logger.warn('Chat notification missing required data, navigating without selectedChat', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              sessionId: data.sessionId,
              hasOtherUserName: !!data.otherUserName,
              hasRoomCode: !!data.roomCode,
              hasOtherUserAvatar: !!data.otherUserAvatar
            });
            const chatRouteMissing = `/chat/${data.sessionId}`;
            logger.debug('Navigating to chat (missing data)', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              chatRouteMissing: chatRouteMissing
            });
            navigateToRoute(chatRouteMissing);
          }
        } else {
          logger.debug('No sessionId, navigating to chat list', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation'
          });
          navigateToRoute('/chat');
        }
        break;
      case 'session':
        logger.debug('Session notification detected', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          sessionId: data.sessionId || data.session_sessionId,
          sessionType: data.sessionType || data.session_sessionType
        });
        logger.debug('Navigating to session', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          sessionId: data.sessionId || data.session_sessionId
        });
        
        // Check if we have session_* fields format
        const sessionNotificationId = data.session_sessionId || data.sessionId;
        const sessionNotificationType = data.session_sessionType || data.sessionType;
        
        if (sessionNotificationId) {
          // If we have session_* fields, parse and set currentSession
          if (data.session_expert || data.session_client) {
            try {
              let expertData: any = null;
              let clientData: any = null;
              
              if (data.session_expert && typeof data.session_expert === 'string') {
                try {
                  expertData = JSON.parse(data.session_expert);
                } catch (e) {
                  logger.warn('Failed to parse expert data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              error: e instanceof Error ? e.message : String(e)
            });
                }
              }
              
              if (data.session_client && typeof data.session_client === 'string') {
                try {
                  clientData = JSON.parse(data.session_client);
                } catch (e) {
                  logger.warn('Failed to parse client data', {
              component: 'components.NotificationHandler',
              action: 'handleNotificationNavigation',
              error: e instanceof Error ? e.message : String(e)
            });
                }
              }
              
              // Determine other user
              const currentUserId = userId || null;
              let otherUser: any = null;
              let otherUserName = '';
              let otherUserAvatar = '';
              
              if (currentUserId) {
                const currentUserIdStr = currentUserId.toString();
                if (expertData && expertData.userId?.toString() !== currentUserIdStr) {
                  otherUser = expertData;
                  otherUserName = `${expertData.firstName || ''} ${expertData.lastName || ''}`.trim();
                  const profilePic = expertData.profilePicture || '';
                  otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
                } else if (clientData && clientData.userId?.toString() !== currentUserIdStr) {
                  otherUser = clientData;
                  otherUserName = `${clientData.firstName || ''} ${clientData.lastName || ''}`.trim();
                  const profilePic = clientData.profilePicture || '';
                  otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
                }
              } else {
                otherUser = expertData || clientData;
                if (otherUser) {
                  otherUserName = `${otherUser.firstName || ''} ${otherUser.lastName || ''}`.trim();
                  const profilePic = otherUser.profilePicture || '';
                  otherUserAvatar = profilePic ? (profilePic.startsWith('http') ? profilePic : `https://wisetalk-dev.s3.ap-south-1.amazonaws.com/${profilePic}`) : '';
                }
              }
              
              // Helper function to safely convert to string
              const toString = (value: string | object | undefined): string => {
                if (value === undefined || value === null) return '';
                if (typeof value === 'string') return value;
                return String(value);
              };
              
              const scheduledStartsAt = toString(data.session_scheduledStartsAt);
              const scheduledEndsAt = toString(data.session_scheduledEndsAt);
              const sessionStatus = toString(data.session_status) || 'Upcoming';
              const sessionNotificationTypeStr = toString(sessionNotificationType);
              
              if (otherUserName) {
                const sessionMetaData: SessionMetaData = {
                  id: sessionNotificationId.toString(),
                  name: otherUserName,
                  avatar: otherUserAvatar || 'https://randomuser.me/api/portraits/men/1.jpg',
                  date: scheduledStartsAt ? new Date(scheduledStartsAt).toLocaleDateString() : '',
                  time: scheduledStartsAt && scheduledEndsAt ? `${new Date(scheduledStartsAt).toLocaleTimeString()} - ${new Date(scheduledEndsAt).toLocaleTimeString()}` : '',
                  type: sessionNotificationTypeStr === 'Text' ? 'Chat' : 'Video Call',
                  sessionId: sessionNotificationId.toString(),
                  rating: 4.8,
                  status: sessionStatus.toLowerCase() === 'upcoming' ? 'upcoming' : 'past',
                  sessionStatus: sessionStatus,
                  myId: currentUserId ? (typeof currentUserId === 'number' ? currentUserId : parseInt(String(currentUserId))) : undefined,
                  otherUserId: otherUser?.userId ? (typeof otherUser.userId === 'number' ? otherUser.userId : parseInt(String(otherUser.userId))) : undefined,
                  clientId: parseInt(toString(data.session_clientId) || '0'),
                  expertId: parseInt(toString(data.session_expertId) || '0'),
                };
                
                logger.debug('Setting currentSession with parsed data', {
                  component: 'components.NotificationHandler',
                  action: 'handleNotificationNavigation'
                });
                dispatch(setCurrentSession(sessionMetaData));
                
                // Clear state after successful navigation (prevent stale state after login with new number)
                setTimeout(() => {
                  dispatch(clearSelectedChat());
                  dispatch(clearCurrentSession());
                }, 1000);
              }
            } catch (error) {
              logger.error('Error parsing session data', {
                component: 'components.NotificationHandler',
                action: 'handleNotificationNavigation',
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
              });
            }
          }
          
          const sessionRoute = `/sessions/${sessionNotificationId}`;
          logger.debug('Navigating to session route', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            sessionRoute: sessionRoute
          });
          navigateToRoute(sessionRoute);
        } else {
          logger.debug('No sessionId, navigating to sessions list', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation'
          });
          navigateToRoute('/sessions');
        }
        break;
      case 'booking':
        logger.debug('Booking notification detected, navigating to sessions list', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation'
        });
        logger.debug('Navigating to sessions (booking)', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation'
        });
        router.push('/sessions');
        break;
      case 'payment':
        logger.debug('Payment notification detected, navigating to wallet', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation'
        });
        logger.debug('Navigating to wallet', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation'
        });
        navigateToRoute('/account/wallet');
        break;
      case 'notification':
        logger.debug('Notification list notification detected, navigating to notifications list', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation'
        });
        logger.debug('Navigating to notifications', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation'
        });
        navigateToRoute('/notifications');
        break;
      case 'expert_profile':
      case 'profile':
      case 'expert':
        logger.debug('Expert profile notification detected', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          userId: data.userId
        });
        if (data.userId) {
          const profileRoute = `/profile/view-details?userId=${data.userId}`;
          logger.debug('Navigating to expert profile route', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation',
            profileRoute: profileRoute
          });
          navigateToRoute(profileRoute);
        } else {
          logger.warn('No userId provided, navigating to own profile', {
            component: 'components.NotificationHandler',
            action: 'handleNotificationNavigation'
          });
          navigateToRoute('/profile');
        }
        break;
      default:
        logger.warn('Unknown notification type', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          type: data.type,
          fullData: JSON.stringify(data, null, 2)
        });
        logger.warn('Unknown notification type, skipping navigation', {
          component: 'components.NotificationHandler',
          action: 'handleNotificationNavigation',
          type: data.type
        });
        return; // Don't navigate for unknown types
    }
  };

  return <>{children}</>;
}; 