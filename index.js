/**
 * @format
 * WiseTalk App Entry Point
 * Using React Navigation (not Expo Router)
 */
import 'react-native-gesture-handler'; // Must be imported first, before any other imports
import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

// Register background handler - MUST be called before AppRegistry.registerComponent
// This handles notifications when app is in background or killed
// Only set up if Firebase is properly configured
try {
  const messaging = require('@react-native-firebase/messaging').default;
  const { getApps } = require('@react-native-firebase/app');
  
  // Check if Firebase is initialized (requires google-services.json)
  const apps = getApps();
  if (apps.length > 0) {
    // Firebase is initialized, set up background handler
    messaging().setBackgroundMessageHandler(async (remoteMessage) => {
      // ========== CONSOLE LOG: BACKGROUND MESSAGE HANDLER ==========
      console.log('========================================');
      console.log('📱 BACKGROUND MESSAGE HANDLER (APP KILLED)');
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
      
      // Use systemNotificationService to show notification with Accept/Decline buttons
      // This ensures notifications have actions even when app is killed
      try {
        // Dynamic import to avoid issues with module initialization
        const systemNotificationServiceModule = require('./src/services/systemNotification.service');
        const systemNotificationService = systemNotificationServiceModule.default || systemNotificationServiceModule.systemNotificationService;
        
        if (systemNotificationService && typeof systemNotificationService.showFirebaseNotification === 'function') {
          await systemNotificationService.showFirebaseNotification(remoteMessage);
          console.log('✅ Background notification shown with actions via systemNotificationService');
        } else {
          console.warn('⚠️ systemNotificationService not available or showFirebaseNotification not found');
          // Fallback: Firebase will show the notification automatically (but without custom actions)
        }
      } catch (error) {
        console.error('❌ Error showing background notification:', error);
        console.error('Error details:', error.message, error.stack);
        // Fallback: Firebase will show the notification automatically (but without custom actions)
      }
    });
    console.log('Firebase background message handler registered');
  } else {
    console.warn('Firebase not initialized - background message handler not set up. Please add google-services.json to android/app/');
  }
} catch (error) {
  // Firebase not configured or not available - app will still work
  // but push notifications won't work until google-services.json is added
  console.warn('Firebase messaging not available:', error.message);
  console.warn('To enable push notifications, add google-services.json to android/app/');
}

AppRegistry.registerComponent(appName, () => App);
