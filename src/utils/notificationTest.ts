import AsyncStorage from '@react-native-async-storage/async-storage';
// Removed expo-notifications - using Firebase Messaging instead
import messaging from '@react-native-firebase/messaging';
import { checkFirebaseConfiguration, requestNotificationPermissions, testFCMConnectivity } from './firebase';
import logger from './logger';

export const testFcmIntegration = async () => {
  try {
    logger.log('Testing FCM Integration for Wisetalk', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration'
    });
    
    // Test Firebase configuration
    logger.debug('Testing Firebase Configuration', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration'
    });
    const firebaseConfigured = checkFirebaseConfiguration();
    logger.debug('Firebase Configuration result', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration',
      firebaseConfigured
    });
    
    // Test notification permissions
    logger.debug('Testing Notification Permissions', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration'
    });
    // Use Firebase Messaging to check permissions
    const authStatus = await messaging().requestPermission();
    const permissionStatus = authStatus === messaging.AuthorizationStatus.AUTHORIZED || 
                            authStatus === messaging.AuthorizationStatus.PROVISIONAL ? 'granted' : 'denied';
    logger.debug('Permission Status', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration',
      permissionStatus
    });
    
    if (permissionStatus !== 'granted') {
      logger.warn('Notification permissions not granted, requesting', {
        component: 'utils.notificationTest',
        action: 'testFcmIntegration',
        permissionStatus
      });
      const hasPermission = await requestNotificationPermissions();
      logger.debug('Permission Request Result', {
        component: 'utils.notificationTest',
        action: 'testFcmIntegration',
        hasPermission
      });
    } else {
      logger.log('Notification permissions already granted', {
        component: 'utils.notificationTest',
        action: 'testFcmIntegration'
      });
    }
    
    // Test FCM connectivity
    logger.debug('Testing FCM Connectivity', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration'
    });
    const fcmConnected = await testFCMConnectivity();
    logger.debug('FCM Connectivity result', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration',
      fcmConnected
    });
    
    // Get stored FCM token
    const fcmToken = await AsyncStorage.getItem('fcmToken');
    logger.debug('FCM Token status', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration',
      hasFcmToken: !!fcmToken,
      tokenPrefix: fcmToken ? fcmToken.substring(0, 20) : null
    });
    
    // Get device ID
    const deviceId = await AsyncStorage.getItem('deviceId');
    logger.debug('Device ID status', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration',
      hasDeviceId: !!deviceId
    });
    
    // Check if token is registered
    const isRegistered = await AsyncStorage.getItem('fcmTokenRegistered');
    logger.debug('Token Registration status', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration',
      isRegistered: isRegistered === 'true'
    });
    
    // Get access token
    const accessToken = await AsyncStorage.getItem('accessToken');
    logger.debug('Access Token status', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration',
      hasAccessToken: !!accessToken
    });
    
    // Summary
    logger.log('Integration Summary', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration',
      firebaseConfigured,
      permissionStatus,
      fcmConnected,
      hasFcmToken: !!fcmToken,
      hasDeviceId: !!deviceId,
      hasAccessToken: !!accessToken,
      isRegistered: isRegistered === 'true'
    });
    
    // FIS_AUTH_ERROR specific debugging
    if (!fcmConnected || !fcmToken) {
      logger.warn('FIS_AUTH_ERROR Debugging - possible causes', {
        component: 'utils.notificationTest',
        action: 'testFcmIntegration',
        fcmConnected,
        hasFcmToken: !!fcmToken
      });
    }
    
    return {
      firebaseConfigured,
      permissionStatus,
      fcmConnected,
      fcmToken: !!fcmToken,
      deviceId: !!deviceId,
      accessToken: !!accessToken,
      isRegistered: isRegistered === 'true'
    };
  } catch (error) {
    logger.error('Error testing FCM integration', {
      component: 'utils.notificationTest',
      action: 'testFcmIntegration',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return null;
  }
};

export const testNotificationPermissions = async () => {
  try {
    logger.log('Testing Notification Permissions', {
      component: 'utils.notificationTest',
      action: 'testNotificationPermissions'
    });
    
    // Use Firebase Messaging to check and request permissions
    const authStatus = await messaging().requestPermission();
    const enabled = authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
                   authStatus === messaging.AuthorizationStatus.PROVISIONAL;
    
    logger.debug('Current Permission Status', {
      component: 'utils.notificationTest',
      action: 'testNotificationPermissions',
      authStatus,
      enabled
    });
    
    return enabled;
    
    return true;
  } catch (error) {
    logger.error('Error testing notification permissions', {
      component: 'utils.notificationTest',
      action: 'testNotificationPermissions',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
};

export const simulateNotification = async () => {
  try {
    const fcmToken = await AsyncStorage.getItem('fcmToken');
    if (!fcmToken) {
      logger.error('No FCM token available for testing', {
        component: 'utils.notificationTest',
        action: 'simulateNotification',
        hasFcmToken: false
      });
      return false;
    }
    
    logger.log('Simulating notification to token', {
      component: 'utils.notificationTest',
      action: 'simulateNotification',
      tokenPrefix: fcmToken.substring(0, 20)
    });
    
    logger.debug('FCM API testing instructions', {
      component: 'utils.notificationTest',
      action: 'simulateNotification',
      instructions: 'Use Firebase Console or FCM HTTP v1 API to send test notifications'
    });
    
    return true;
  } catch (error) {
    logger.error('Error simulating notification', {
      component: 'utils.notificationTest',
      action: 'simulateNotification',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
};

export const clearNotificationData = async () => {
  try {
    logger.log('Clearing notification data', {
      component: 'utils.notificationTest',
      action: 'clearNotificationData'
    });
    
    await AsyncStorage.multiRemove([
      'fcmToken',
      'fcmTokenRegistered',
      'deviceId'
    ]);
    
    logger.log('Notification data cleared successfully', {
      component: 'utils.notificationTest',
      action: 'clearNotificationData'
    });
    return true;
  } catch (error) {
    logger.error('Error clearing notification data', {
      component: 'utils.notificationTest',
      action: 'clearNotificationData',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
};

export const debugFISAuthError = async () => {
  logger.log('Comprehensive FIS_AUTH_ERROR Debugging for Wisetalk', {
    component: 'utils.notificationTest',
    action: 'debugFISAuthError'
  });
  
  try {
    // 1. Check notification permissions
    logger.debug('Checking Notification Permissions', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      step: 1
    });
    // Use Firebase Messaging to check permissions
    const authStatus = await messaging().requestPermission();
    const permissionStatus = authStatus === messaging.AuthorizationStatus.AUTHORIZED || 
                            authStatus === messaging.AuthorizationStatus.PROVISIONAL ? 'granted' : 'denied';
    logger.debug('Permission Status result', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      permissionStatus,
      isGranted: permissionStatus === 'granted'
    });
    
    // 2. Check Firebase configuration
    logger.debug('Checking Firebase Configuration', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      step: 2
    });
    const firebaseConfigured = checkFirebaseConfiguration();
    logger.debug('Firebase Configuration result', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      firebaseConfigured
    });
    
    // 3. Check if running in development build
    logger.debug('Checking Build Environment', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      step: 3
    });
    const isDevelopmentBuild = __DEV__;
    logger.debug('Build Environment result', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      isDevelopmentBuild
    });
    
    // 4. Check Expo environment
    logger.debug('Checking Expo Environment', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      step: 4
    });
    // Removed Expo Go check - not using Expo anymore
    logger.debug('Environment check skipped - not using Expo', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError'
    });
    
    // 5. Check platform-specific files
    logger.debug('Checking Platform Configuration', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      step: 5
    });
    const { Platform } = require('react-native');
    logger.debug('Platform Configuration', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      platform: Platform.OS,
      expectedPackage: 'com.wisetalk.app',
      expectedProjectId: 'devwisetalk-87f3e'
    });
    
    // 6. Check Firebase project settings
    logger.debug('Checking Firebase Project Settings', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      step: 6,
      expectedProjectId: 'devwisetalk-87f3e'
    });
    
    // 7. Check app configuration
    logger.debug('Checking App Configuration', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      step: 7,
      appName: 'Wisetalk',
      androidPackage: 'com.wisetalk.app',
      iosBundleId: 'com.wisetalk.app'
    });
    
    // 8. Recommendations based on findings
    logger.debug('Analysis Complete', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      firebaseConfigured,
      isDevelopmentBuild
    });
    
    if (!firebaseConfigured) {
      logger.error('Issue: Firebase not properly configured', {
        component: 'utils.notificationTest',
        action: 'debugFISAuthError',
        solution: 'Check Google Services files and Firebase project settings'
      });
      return {
        issue: 'firebase_config',
        solution: 'Verify Google Services files and Firebase project configuration'
      };
    }
    
    if (isDevelopmentBuild) {
      logger.log('Environment looks correct', {
        component: 'utils.notificationTest',
        action: 'debugFISAuthError',
        mostLikelyIssue: 'Google Services files not properly configured'
      });
      
      return {
        issue: 'google_services_files',
        solution: 'Download and properly configure Google Services files'
      };
    }
    
    return {
      issue: 'unknown',
      solution: 'Run comprehensive debugging to identify the issue'
    };
    
  } catch (error) {
    logger.error('Error debugging FIS_AUTH_ERROR', {
      component: 'utils.notificationTest',
      action: 'debugFISAuthError',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return {
      issue: 'debug_error',
      solution: 'Check console for specific error details'
    };
  }
};

export const checkGoogleServicesFiles = async () => {
  logger.log('Checking Google Services Files Configuration', {
    component: 'utils.notificationTest',
    action: 'checkGoogleServicesFiles'
  });
  
  try {
    const { Platform } = require('react-native');
    
    if (Platform.OS === 'android') {
      logger.debug('Android Configuration details', {
        component: 'utils.notificationTest',
        action: 'checkGoogleServicesFiles',
        platform: 'android',
        requiredFile: 'android/app/google-services.json',
        expectedPackageName: 'com.wisetalk.app',
        expectedProjectId: 'devwisetalk-87f3e'
      });
      
    } else if (Platform.OS === 'ios') {
      logger.debug('iOS Configuration details', {
        component: 'utils.notificationTest',
        action: 'checkGoogleServicesFiles',
        platform: 'ios',
        requiredFile: 'ios/GoogleService-Info.plist',
        expectedBundleId: 'com.wisetalk.app',
        expectedProjectId: 'devwisetalk-87f3e'
      });
    }
    
    logger.debug('Common Issues and Solutions', {
      component: 'utils.notificationTest',
      action: 'checkGoogleServicesFiles',
      commonIssues: [
        'Files missing from correct directories',
        'Package name/bundle ID mismatch',
        'Project ID mismatch',
        'Files corrupted or incomplete',
        'Files not included in build'
      ]
    });
    
  } catch (error) {
    logger.error('Error checking Google Services files', {
      component: 'utils.notificationTest',
      action: 'checkGoogleServicesFiles',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
  }
};

// Test different notification types
export const testNotificationTypes = () => {
  logger.log('Testing Different Notification Types', {
    component: 'utils.notificationTest',
    action: 'testNotificationTypes'
  });
  
  const notificationExamples = {
    chat: {
      title: "New Message",
      body: "John Doe sent you a message",
      data: {
        type: "chat",
        sessionId: "123",
        senderId: "456",
        senderName: "John Doe"
      }
    },
    session: {
      title: "Session Reminder",
      body: "Your session with John starts in 10 minutes",
      data: {
        type: "session",
        sessionId: "789",
        expertName: "John Doe",
        startTime: "2024-01-15T10:00:00Z"
      }
    },
    booking: {
      title: "Session Booked",
      body: "Your session with Sarah has been confirmed",
      data: {
        type: "booking",
        expertId: "101",
        expertName: "Sarah Smith"
      }
    },
    payment: {
      title: "Payment Received",
      body: "You received ₹500 for your session",
      data: {
        type: "payment",
        amount: "500",
        currency: "INR",
        transactionId: "TXN123456"
      }
    },
    notification: {
      title: "Account Update",
      body: "Your profile has been verified",
      data: {
        type: "notification",
        category: "account",
        action: "verification_complete"
      }
    }
  };
  
  logger.debug('Notification Type Examples', {
    component: 'utils.notificationTest',
    action: 'testNotificationTypes',
    types: Object.keys(notificationExamples)
  });
  
  Object.entries(notificationExamples).forEach(([type, example]) => {
    // Show navigation path
    let navigationPath = '';
    switch (example.data.type) {
      case 'chat':
        navigationPath = (example.data as any).sessionId ? `/chat/${(example.data as any).sessionId}` : '/chat';
        break;
      case 'session':
        navigationPath = (example.data as any).sessionId ? `/sessions/${(example.data as any).sessionId}` : '/sessions';
        break;
      case 'booking':
        navigationPath = '/sessions';
        break;
      case 'payment':
        navigationPath = '/account/wallet';
        break;
      case 'notification':
        navigationPath = '/notifications';
        break;
    }
    
    logger.debug('Notification example', {
      component: 'utils.notificationTest',
      action: 'testNotificationTypes',
      type: type.toUpperCase(),
      title: example.title,
      body: example.body,
      data: example.data,
      navigationPath
    });
  });
  
  return notificationExamples;
};

// Generate FCM API calls for testing
export const generateFCMApiCalls = async () => {
  const fcmToken = await AsyncStorage.getItem('fcmToken');
  if (!fcmToken) {
    logger.error('No FCM token available', {
      component: 'utils.notificationTest',
      action: 'generateFCMApiCalls',
      hasFcmToken: false
    });
    return;
  }
  
  logger.log('FCM API Call Examples', {
    component: 'utils.notificationTest',
    action: 'generateFCMApiCalls',
    hasFcmToken: true
  });
  
  const examples = [
    {
      name: 'Chat Notification',
      data: {
        type: 'chat',
        sessionId: '123',
        senderId: '456'
      }
    },
    {
      name: 'Session Notification',
      data: {
        type: 'session',
        sessionId: '789',
        expertName: 'John Doe'
      }
    },
    {
      name: 'Payment Notification',
      data: {
        type: 'payment',
        amount: '500',
        currency: 'INR'
      }
    }
  ];
  
  examples.forEach((example, index) => {
    logger.debug('FCM API call example', {
      component: 'utils.notificationTest',
      action: 'generateFCMApiCalls',
      index: index + 1,
      name: example.name,
      data: example.data
    });
  });
}; 