import { useState } from 'react';
import { Platform } from 'react-native';
import { getNotificationService } from '../services';
import { getDeviceId } from '../utils/device';
import { checkNotificationPermissions, debugFirebaseConfiguration, getFCMTokenWithRetry, initializeFirebase, requestNotificationPermissions } from '../utils/firebase';
import logger from '../utils/logger';

export const useNotifications = () => {
  const [fcmToken, setFcmToken] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<'granted' | 'denied' | 'undetermined' | null>(null);

  const initializeNotifications = async (accessToken?: string) => {
    try {
      logger.log('Initializing notifications for Wisetalk', {
        component: 'hooks.useNotifications',
        action: 'initializeNotifications',
        hasAccessToken: !!accessToken
      });
      
      // Run debug first to identify issues
      logger.debug('Running Firebase debug', {
        component: 'hooks.useNotifications',
        action: 'initializeNotifications'
      });
      const debugResult = await debugFirebaseConfiguration();
      if (!debugResult) {
        logger.warn('Firebase debug detected issues, but continuing', {
          component: 'hooks.useNotifications',
          action: 'initializeNotifications'
        });
      }
      
      // Initialize Firebase first
      const firebaseInitialized = initializeFirebase();
      if (!firebaseInitialized) {
        throw new Error('Failed to initialize Firebase');
      }

      // Request notification permissions first
      logger.log('Requesting notification permissions', {
        component: 'hooks.useNotifications',
        action: 'initializeNotifications'
      });
      const hasPermission = await requestNotificationPermissions();
      
      if (!hasPermission) {
        const errorMsg = 'Notification permissions not granted. FCM token cannot be generated without proper permissions.';
        logger.error('Notification permissions not granted', {
          component: 'hooks.useNotifications',
          action: 'initializeNotifications',
          error: errorMsg
        });
        setError(errorMsg);
        setPermissionStatus('denied');
        throw new Error(errorMsg);
      }
      
      setPermissionStatus('granted');
      logger.log('Notification permissions granted, proceeding with FCM token generation', {
        component: 'hooks.useNotifications',
        action: 'initializeNotifications'
      });

      // Get FCM token
      const token = await getFCMTokenWithRetry(3);
      if (!token) {
        const errorMsg = 'Failed to get FCM token. This may be due to missing notification permissions or Firebase configuration issues.';
        logger.error('Failed to get FCM token', {
          component: 'hooks.useNotifications',
          action: 'initializeNotifications',
          error: errorMsg
        });
        setError(errorMsg);
        throw new Error(errorMsg);
      }

      setFcmToken(token);
      logger.log('FCM token generated successfully', {
        component: 'hooks.useNotifications',
        action: 'initializeNotifications',
        tokenPrefix: token.substring(0, 20)
      });

      // If access token is provided, register the FCM token with the backend
      if (accessToken) {
        try {
          const notificationService = getNotificationService();
          const deviceId = await getDeviceId();
          const deviceType = Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
          
          await notificationService.registerFcmToken({
            token,
            deviceType,
            deviceId
          }, accessToken);
          logger.log('FCM token registered with backend', {
            component: 'hooks.useNotifications',
            action: 'initializeNotifications',
            deviceType
          });
        } catch (backendError) {
          logger.warn('Failed to register FCM token with backend', {
            component: 'hooks.useNotifications',
            action: 'initializeNotifications',
            error: backendError instanceof Error ? backendError.message : String(backendError),
            errorStack: backendError instanceof Error ? backendError.stack : undefined
          });
          // Don't throw here as the main functionality (getting FCM token) succeeded
        }
      }

      setIsInitialized(true);
      setError(null);
      return token;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      logger.error('Failed to initialize notifications', {
        component: 'hooks.useNotifications',
        action: 'initializeNotifications',
        error: errorMessage,
        errorStack: err instanceof Error ? err.stack : undefined
      });
      setError(errorMessage);
      setIsInitialized(false);
      throw err;
    }
  };

  const refreshFCMToken = async () => {
    try {
      // Check permissions again before refreshing token
      const hasPermission = await requestNotificationPermissions();
      if (!hasPermission) {
        logger.warn('Notification permissions not granted, cannot refresh FCM token', {
          component: 'hooks.useNotifications',
          action: 'refreshFCMToken'
        });
        return null;
      }
      
      const token = await getFCMTokenWithRetry(3);
      if (token) {
        setFcmToken(token);
        logger.log('FCM token refreshed successfully', {
          component: 'hooks.useNotifications',
          action: 'refreshFCMToken',
          tokenPrefix: token.substring(0, 20)
        });
        return token;
      }
      return null;
    } catch (err) {
      logger.error('Failed to refresh FCM token', {
        component: 'hooks.useNotifications',
        action: 'refreshFCMToken',
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
      return null;
    }
  };

  const requestPermissions = async () => {
    try {
      const hasPermission = await requestNotificationPermissions();
      setPermissionStatus(hasPermission ? 'granted' : 'denied');
      logger.debug('Notification permissions requested', {
        component: 'hooks.useNotifications',
        action: 'requestPermissions',
        hasPermission
      });
      return hasPermission;
    } catch (err) {
      logger.error('Failed to request permissions', {
        component: 'hooks.useNotifications',
        action: 'requestPermissions',
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
      setPermissionStatus('denied');
      return false;
    }
  };

  const checkCurrentPermissions = async () => {
    try {
      const status = await checkNotificationPermissions();
      setPermissionStatus(status);
      logger.debug('Notification permissions checked', {
        component: 'hooks.useNotifications',
        action: 'checkCurrentPermissions',
        status
      });
      return status;
    } catch (err) {
      logger.error('Failed to check permissions', {
        component: 'hooks.useNotifications',
        action: 'checkCurrentPermissions',
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
      setPermissionStatus('undetermined');
      return 'undetermined';
    }
  };

  return {
    fcmToken,
    isInitialized,
    error,
    permissionStatus,
    initializeNotifications,
    refreshFCMToken,
    requestPermissions,
    checkCurrentPermissions,
  };
}; 