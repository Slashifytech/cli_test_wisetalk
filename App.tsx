/**
 * WiseTalk App Entry Point
 * Using React Navigation for navigation (not Expo Router)
 */
import 'react-native-gesture-handler'; // Must be imported first
import React, { useEffect, useState } from 'react';
import { View, LogBox, StatusBar, AppState } from 'react-native';
import { ApolloProvider } from '@apollo/client';
import { Provider } from 'react-redux';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
// Lazy load components to prevent native module access at import time
const NotificationHandler = React.lazy(() => import('./src/components/NotificationHandler').then(module => ({ default: module.NotificationHandler })));
const CallManagerProvider = React.lazy(() => import('./src/components/CallManager').then(module => ({ default: module.CallManagerProvider })));
import ErrorBoundary from './src/components/ErrorBoundary';
import { IncomingCallHandler } from './src/components/IncomingCallHandler';
import apolloClient from './src/config/apollo';
import { COLORS } from './src/constants/Colors';
import store from './src/store/store';
import { setStore } from './src/utils/authErrorHandler';
import AppNavigator from './src/navigation/AppNavigator';
import audioManager from './src/services/audioManager';

export default function App() {
  const [isReady, setIsReady] = React.useState(false);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Wait a bit to ensure native modules are ready
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // Use react-native-splash-screen instead of expo-splash-screen
        // Splash screen is handled natively, no need to import
        
        // Set store reference for auth error handler
        setStore(store);

        // Initialize audio manager for background playback
        await audioManager.initialize();

        // Suppress known harmless errors
        if (LogBox) {
          LogBox.ignoreLogs([
            /topSvgLayout/i,
            /Unsupported top level event type/i,
            /topSvgLayout.*dispatched/i,
            /js engine: hermes/i,
          ]);
        }

        setIsReady(true);

        // Hide splash screen after initialization (handled natively)
        // Splash screen will hide automatically when app is ready
      } catch (error) {
        console.warn('Error during app initialization:', error);
        setIsReady(true); // Still show app even if initialization fails
      }
    };

    initializeApp();
  }, []);

  // Listen for app state changes to check for pending notification actions
  useEffect(() => {
    let systemNotificationService: any = null;

    const handleAppStateChange = async (nextAppState: string) => {
      if (nextAppState === 'active') {
        console.log('🔵 App became active, checking for pending notification actions...');
        
        try {
          // Import service if not already imported
          if (!systemNotificationService) {
            const module = await import('./src/services/systemNotification.service');
            systemNotificationService = module.default;
          }

          // Check for pending actions when app becomes active
          // This handles the case when app launches from killed state
          if (systemNotificationService) {
            // Wait a bit for navigation to be ready
            setTimeout(async () => {
              console.log('🔍 Checking for pending actions...');
              await systemNotificationService.checkPendingActions();
              // Also start polling as backup
              systemNotificationService.startPendingActionPolling();
            }, 1000);
          }
        } catch (error) {
          console.error('❌ Error checking pending actions on app state change:', error);
        }
      }
    };

    // Check immediately when app mounts (in case it's launching from killed state)
    const checkOnMount = async () => {
      try {
        const module = await import('./src/services/systemNotification.service');
        systemNotificationService = module.default;
        
        // Wait for app to be ready
        setTimeout(async () => {
          console.log('🔍 Initial check for pending actions on app mount...');
          await systemNotificationService.checkPendingActions();
          systemNotificationService.startPendingActionPolling();
        }, 2000); // Wait 2 seconds for app to fully initialize
      } catch (error) {
        console.error('❌ Error checking pending actions on mount:', error);
      }
    };

    checkOnMount();

    // Listen for app state changes
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription?.remove();
    };
  }, []);

  if (!isReady) {
    return null; // Or a loading screen
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <ApolloProvider client={apolloClient}>
          <Provider store={store}>
            <React.Suspense fallback={null}>
              <NotificationHandler>
                <React.Suspense fallback={null}>
                  <CallManagerProvider>
                    <IncomingCallHandler>
                      <AppNavigator />
                    </IncomingCallHandler>
                  </CallManagerProvider>
                </React.Suspense>
              </NotificationHandler>
            </React.Suspense>
          </Provider>
        </ApolloProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}
