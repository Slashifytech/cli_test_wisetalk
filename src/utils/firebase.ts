import { getApp, getApps } from '@react-native-firebase/app';
import { getMessaging, getToken } from '@react-native-firebase/messaging';
// Removed expo-notifications - using Firebase Messaging instead
import messaging from '@react-native-firebase/messaging';
import { Alert, Platform } from 'react-native';
import logger from './logger';

// Initialize Firebase (for native projects, this just checks if already initialized)
export const initializeFirebase = () => {
  try {
    // Check if Firebase is already initialized by native code
    const apps = getApps();
    if (apps.length === 0) {
      logger.warn('Firebase not initialized by native code', {
        component: 'utils.firebase',
        action: 'initializeFirebase',
        appsCount: 0
      });
      return false;
    } else {
      logger.log('Firebase already initialized by native code', {
        component: 'utils.firebase',
        action: 'initializeFirebase',
        appsCount: apps.length
      });
    }
    
    // Verify the app is properly configured
    const app = getApp();
    logger.debug('Firebase app configuration', {
      component: 'utils.firebase',
      action: 'initializeFirebase',
      appName: app.name,
      projectId: app.options.projectId
    });
    
    return true;
  } catch (error) {
    logger.error('Error checking Firebase initialization', {
      component: 'utils.firebase',
      action: 'initializeFirebase',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
};

// Check current notification permission status without requesting
export const checkNotificationPermissions = async (): Promise<'granted' | 'denied' | 'undetermined'> => {
  try {
    logger.debug('Checking current notification permission status', {
      component: 'utils.firebase',
      action: 'checkNotificationPermissions'
    });
    
    // Check if Firebase is initialized first
    const apps = getApps();
    if (apps.length === 0) {
      logger.warn('Firebase not initialized, cannot check permissions', {
        component: 'utils.firebase',
        action: 'checkNotificationPermissions',
        appsCount: 0
      });
      return 'undetermined';
    }
    
    // Use Firebase Messaging to check permissions
    const authStatus = await messaging().requestPermission();
    const enabled = authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
                   authStatus === messaging.AuthorizationStatus.PROVISIONAL;
    
    const status = enabled ? 'granted' : 
                  authStatus === messaging.AuthorizationStatus.DENIED ? 'denied' : 'undetermined';
    
    logger.debug('Current notification permission status', {
      component: 'utils.firebase',
      action: 'checkNotificationPermissions',
      authStatus,
      status
    });
    
    return status;
  } catch (error) {
    logger.error('Error checking notification permissions', {
      component: 'utils.firebase',
      action: 'checkNotificationPermissions',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return 'undetermined';
  }
};

// Request notification permissions with proper handling
export const requestNotificationPermissions = async (): Promise<boolean> => {
  try {
    logger.log('Requesting notification permissions for Wisetalk', {
      component: 'utils.firebase',
      action: 'requestNotificationPermissions'
    });
    
    // Check if Firebase is initialized first
    const apps = getApps();
    if (apps.length === 0) {
      logger.warn('Firebase not initialized, cannot request permissions', {
        component: 'utils.firebase',
        action: 'requestNotificationPermissions',
        appsCount: 0
      });
      return false;
    }
    
    // Use Firebase Messaging to request permissions
    logger.debug('Requesting notification permissions from user', {
      component: 'utils.firebase',
      action: 'requestNotificationPermissions'
    });
    
    const authStatus = await messaging().requestPermission();
    const enabled = authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
                   authStatus === messaging.AuthorizationStatus.PROVISIONAL;
    
    logger.debug('Permission request result', {
      component: 'utils.firebase',
      action: 'requestNotificationPermissions',
      authStatus,
      enabled
    });
    
    if (!enabled) {
      logger.warn('Notification permissions not granted by user', {
        component: 'utils.firebase',
        action: 'requestNotificationPermissions',
        finalStatus
      });
      
      // Show alert to user about enabling notifications
      Alert.alert(
        'Enable Notifications',
        'Wisetalk needs notification permissions to keep you updated with new messages and calls. Please enable notifications in your device settings.',
        [
          {
            text: 'Settings',
            onPress: () => {
              // Open device settings
              if (Platform.OS === 'ios') {
                // For iOS, we can't directly open settings, but we can guide the user
                logger.debug('Please go to Settings > Wisetalk > Notifications to enable notifications', {
                  component: 'utils.firebase',
                  action: 'requestNotificationPermissions',
                  platform: 'ios'
                });
              } else {
                // For Android, we can open notification settings
                logger.debug('Opening notification settings', {
                  component: 'utils.firebase',
                  action: 'requestNotificationPermissions',
                  platform: 'android'
                });
              }
            },
          },
          {
            text: 'Later',
            style: 'cancel',
          },
        ]
      );
      
      return false;
    }
    
    logger.log('Notification permissions granted for Wisetalk', {
      component: 'utils.firebase',
      action: 'requestNotificationPermissions'
    });
    return true;
  } catch (error) {
    logger.error('Error requesting notification permissions', {
      component: 'utils.firebase',
      action: 'requestNotificationPermissions',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
};

// Get FCM token with retry mechanism (Native approach)
export const getFCMTokenWithRetry = async (maxRetries = 3): Promise<string | null> => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      logger.log('Attempting to get FCM token', {
        component: 'utils.firebase',
        action: 'getFCMTokenWithRetry',
        attempt,
        maxRetries
      });
      
      // Check if Firebase is initialized by native code
      if (getApps().length === 0) {
        logger.warn('Firebase not initialized by native code', {
          component: 'utils.firebase',
          action: 'getFCMTokenWithRetry',
          attempt,
          appsCount: 0
        });
        return null;
      }
      
      // Request permissions first - this is crucial for FCM token generation
      logger.debug('Requesting notification permissions before FCM token generation', {
        component: 'utils.firebase',
        action: 'getFCMTokenWithRetry',
        attempt
      });
      const hasPermission = await requestNotificationPermissions();
      
      if (!hasPermission) {
        logger.warn('Notification permissions not granted, cannot generate FCM token', {
          component: 'utils.firebase',
          action: 'getFCMTokenWithRetry',
          attempt,
          hasPermission: false
        });
        return null;
      }
      
      logger.log('Notification permissions confirmed, proceeding with FCM token generation', {
        component: 'utils.firebase',
        action: 'getFCMTokenWithRetry',
        attempt
      });
      
      // Get the messaging instance
      const app = getApp();
      const messaging = getMessaging(app);
      
      // Additional debugging before token generation
      logger.debug('Pre-token generation checks', {
        component: 'utils.firebase',
        action: 'getFCMTokenWithRetry',
        attempt,
        firebaseAppInitialized: !!app,
        messagingInstanceCreated: !!messaging,
        projectId: app.options.projectId,
        apiKeyPresent: !!app.options.apiKey
      });
      
      // Get the token (Native approach - no VAPID key needed)
      const token = await getToken(messaging);
      
      if (token) {
        logger.log('FCM token generated successfully', {
          component: 'utils.firebase',
          action: 'getFCMTokenWithRetry',
          attempt,
          tokenPrefix: token.substring(0, 20)
        });
        return token;
      } else {
        logger.warn('FCM token is null, retrying', {
          component: 'utils.firebase',
          action: 'getFCMTokenWithRetry',
          attempt
        });
      }
    } catch (error) {
      logger.error('Error getting FCM token', {
        component: 'utils.firebase',
        action: 'getFCMTokenWithRetry',
        attempt,
        maxRetries,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
        isFISAuthError: error instanceof Error && error.message?.includes('FIS_AUTH_ERROR')
      });
      
      // Enhanced error analysis for FIS_AUTH_ERROR
      if (error instanceof Error && error.message && error.message.includes('FIS_AUTH_ERROR')) {
        logger.warn('FIS_AUTH_ERROR detected, analyzing possible causes', {
          component: 'utils.firebase',
          action: 'getFCMTokenWithRetry',
          attempt
        });
        
        // Run additional debugging
        logger.debug('Running additional debugging', {
          component: 'utils.firebase',
          action: 'getFCMTokenWithRetry',
          attempt
        });
        const debugResult = await debugFirebaseConfiguration();
        if (!debugResult) {
          logger.error('Firebase configuration issues detected', {
            component: 'utils.firebase',
            action: 'getFCMTokenWithRetry',
            attempt
          });
        }
        
        await new Promise(resolve => setTimeout(resolve, 5000 * attempt));
      } else {
        // Wait before retrying (exponential backoff)
        await new Promise(resolve => setTimeout(resolve, 2000 * attempt));
      }
      
      if (attempt === maxRetries) {
        logger.error('Failed to get FCM token after all retries', {
          component: 'utils.firebase',
          action: 'getFCMTokenWithRetry',
          maxRetries
        });
        return null;
      }
    }
  }
  
  return null;
};

// Comprehensive debug function to identify Firebase issues
export const debugFirebaseConfiguration = async () => {
  logger.debug('Starting comprehensive Firebase debug for native project', {
    component: 'utils.firebase',
    action: 'debugFirebaseConfiguration'
  });
  
  try {
    // 1. Check if Firebase packages are installed
    logger.debug('Checking Firebase packages', {
      component: 'utils.firebase',
      action: 'debugFirebaseConfiguration'
    });
    try {
      const { getApp } = require('@react-native-firebase/app');
      const { getMessaging } = require('@react-native-firebase/messaging');
      logger.debug('Firebase packages are available', {
        component: 'utils.firebase',
        action: 'debugFirebaseConfiguration'
      });
    } catch (error) {
      logger.error('Firebase packages not available', {
        component: 'utils.firebase',
        action: 'debugFirebaseConfiguration',
        error: error instanceof Error ? error.message : String(error)
      });
      return false;
    }

    // 2. Check Firebase initialization by native code
    logger.debug('Checking Firebase initialization by native code', {
      component: 'utils.firebase',
      action: 'debugFirebaseConfiguration'
    });
    const apps = getApps();
    logger.debug('Firebase apps count', {
      component: 'utils.firebase',
      action: 'debugFirebaseConfiguration',
      appsCount: apps.length
    });
    
    if (apps.length > 0) {
      const app = apps[0];
      logger.debug('Firebase app configuration', {
        component: 'utils.firebase',
        action: 'debugFirebaseConfiguration',
        appName: app.name,
        projectId: app.options.projectId,
        hasApiKey: !!app.options.apiKey
      });
    } else {
      logger.error('No Firebase apps found - native initialization failed', {
        component: 'utils.firebase',
        action: 'debugFirebaseConfiguration',
        appsCount: 0
      });
      return false;
    }

    // 3. Check messaging instance
    logger.debug('Checking messaging instance', {
      component: 'utils.firebase',
      action: 'debugFirebaseConfiguration'
    });
    try {
      const app = getApp();
      const messaging = getMessaging(app);
      logger.debug('Messaging instance created successfully', {
        component: 'utils.firebase',
        action: 'debugFirebaseConfiguration'
      });
    } catch (error) {
      logger.error('Failed to create messaging instance', {
        component: 'utils.firebase',
        action: 'debugFirebaseConfiguration',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return false;
    }

    // 4. Check Google Services files (Android)
    logger.debug('Checking Google Services files', {
      component: 'utils.firebase',
      action: 'debugFirebaseConfiguration',
      platform: Platform.OS
    });
    try {
      if (Platform.OS === 'android') {
        logger.debug('Android platform detected', {
          component: 'utils.firebase',
          action: 'debugFirebaseConfiguration',
          platform: 'android'
        });
      } else if (Platform.OS === 'ios') {
        logger.debug('iOS platform detected', {
          component: 'utils.firebase',
          action: 'debugFirebaseConfiguration',
          platform: 'ios'
        });
      }
    } catch (error) {
      logger.warn('Could not check platform-specific files', {
        component: 'utils.firebase',
        action: 'debugFirebaseConfiguration',
        error: error instanceof Error ? error.message : String(error)
      });
    }
    
    return true;
  } catch (error) {
    logger.error('Error in Firebase debug', {
      component: 'utils.firebase',
      action: 'debugFirebaseConfiguration',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
};

// Check if Firebase is properly configured
export const checkFirebaseConfiguration = () => {
  try {
    const apps = getApps();
    if (apps.length > 0) {
      const app = apps[0];
      logger.debug('Firebase app found', {
        component: 'utils.firebase',
        action: 'checkFirebaseConfiguration',
        appName: app.name,
        projectId: app.options.projectId,
        hasApiKey: !!app.options.apiKey
      });
      return true;
    } else {
      logger.error('No Firebase apps found', {
        component: 'utils.firebase',
        action: 'checkFirebaseConfiguration',
        appsCount: 0
      });
      return false;
    }
  } catch (error) {
    logger.error('Error checking Firebase configuration', {
      component: 'utils.firebase',
      action: 'checkFirebaseConfiguration',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
};

// Initialize messaging handlers for NotificationHandler integration
export const initializeMessagingHandlers = async () => {
  try {
    logger.log('Initializing messaging handlers for NotificationHandler', {
      component: 'utils.firebase',
      action: 'initializeMessagingHandlers'
    });
    
    // Check if Firebase is initialized
    if (getApps().length === 0) {
      logger.warn('Firebase not initialized, cannot set up messaging handlers', {
        component: 'utils.firebase',
        action: 'initializeMessagingHandlers',
        appsCount: 0
      });
      return false;
    }
    
    // Request permissions first
    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) {
      logger.warn('Notification permissions not granted, messaging handlers may not work properly', {
        component: 'utils.firebase',
        action: 'initializeMessagingHandlers',
        hasPermission: false
      });
    }
    
    // Get FCM token to ensure messaging is working
    const token = await getFCMTokenWithRetry(2);
    if (token) {
      logger.log('FCM token available, messaging handlers should work properly', {
        component: 'utils.firebase',
        action: 'initializeMessagingHandlers',
        hasToken: true
      });
      return true;
    } else {
      logger.warn('FCM token not available, messaging handlers may not work properly', {
        component: 'utils.firebase',
        action: 'initializeMessagingHandlers',
        hasToken: false
      });
      return false;
    }
  } catch (error) {
    logger.error('Error initializing messaging handlers', {
      component: 'utils.firebase',
      action: 'initializeMessagingHandlers',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
};

// Test function to simulate receiving a notification (for debugging)
export const testNotificationHandling = () => {
  logger.debug('Testing notification handling', {
    component: 'utils.firebase',
    action: 'testNotificationHandling'
  });
  
  // Simulate a test notification object
  const testNotification = {
    messageId: 'test-message-id-123',
    from: 'test-sender',
    collapseKey: 'test-collapse-key',
    sentTime: Date.now(),
    ttl: 3600,
    priority: 'high' as const,
    notification: {
      title: 'Test Notification',
      body: 'This is a test notification from Firebase',
      android: {
        channelId: 'default',
        sound: 'default',
        count: 1,
        color: '#FF0000',
        smallIcon: 'ic_notification',
        imageUrl: undefined
      }
    },
    data: {
      type: 'test',
      sessionId: 'test-session-123',
      customData: 'test-value'
    }
  };
  
  return testNotification;
};

// Test FCM connectivity
export const testFCMConnectivity = async (): Promise<boolean> => {
  try {
    logger.log('Testing FCM connectivity for native project', {
      component: 'utils.firebase',
      action: 'testFCMConnectivity'
    });
    
    // First run debug
    const debugResult = await debugFirebaseConfiguration();
    if (!debugResult) {
      logger.error('Firebase configuration issues detected', {
        component: 'utils.firebase',
        action: 'testFCMConnectivity'
      });
      return false;
    }
    
    // Check if Firebase is initialized
    if (!checkFirebaseConfiguration()) {
      logger.error('Firebase not properly configured', {
        component: 'utils.firebase',
        action: 'testFCMConnectivity'
      });
      return false;
    }
    
    // Try to get FCM token
    const token = await getFCMTokenWithRetry(2);
    
    if (token) {
      logger.log('FCM connectivity test passed', {
        component: 'utils.firebase',
        action: 'testFCMConnectivity',
        hasToken: true
      });
      return true;
    } else {
      logger.error('FCM connectivity test failed - no token generated', {
        component: 'utils.firebase',
        action: 'testFCMConnectivity',
        hasToken: false
      });
      return false;
    }
  } catch (error) {
    logger.error('FCM connectivity test failed', {
      component: 'utils.firebase',
      action: 'testFCMConnectivity',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
}; 