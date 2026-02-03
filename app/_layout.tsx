import { NotificationHandler } from '../src/components/NotificationHandler';
import { ApolloProvider } from '@apollo/client';
// This file is no longer used - navigation is handled by AppNavigator.tsx
// import { Stack } from 'expo-router';
// import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { Provider } from 'react-redux';
import { CallManagerProvider } from '../src/components/CallManager';
import ErrorBoundary from '../src/components/ErrorBoundary';
import { IncomingCallHandler } from '../src/components/IncomingCallHandler';
import apolloClient from '../src/config/apollo';
import { COLORS } from '../src/constants/Colors';
import store from '../src/store/store';
import { setStore } from '../src/utils/authErrorHandler';
// import { setLogsEnabled, setupGlobalLogger } from '../src/utils/logger';

// This file is no longer used - navigation is handled by AppNavigator.tsx
// Keep the splash screen visible while we fetch resources
// SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return null;
  /* OLD CODE - No longer used
  useEffect(() => {
    // Initialize logger and disable logs early for UI layer
    // setupGlobalLogger();
    // if (__DEV__) setLogsEnabled(false);

    // Services are now initialized when imported, no need to call initializeServices
    // SplashScreen.hideAsync();
    
    // Set store reference for auth error handler
    setStore(store);

    // Additional suppression for SVG layout errors at React level
    // This is a known harmless error from react-native-svg with Hermes
    try {
      const { LogBox } = require('react-native');
      if (LogBox) {
        LogBox.ignoreLogs([
          /topSvgLayout/i,
          /Unsupported top level event type/i,
          /topSvgLayout.*dispatched/i,
          /js engine: hermes/i,
        ]);
      }
    } catch (e) {
      // LogBox might not be available in production
    }
  }, []);

  return (
    <ErrorBoundary>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} translucent={false} />
      <ApolloProvider client={apolloClient}>
        <Provider store={store}>
          <NotificationHandler>
            <CallManagerProvider>
              <IncomingCallHandler>
                <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen
                  name="index"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="(tabs)"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="call/index"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="incoming-call/index"
                  options={{ headerShown: false, presentation: 'modal' }}
                />
                <Stack.Screen
                  name="auth"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="update"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="book-session/book-slot"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="book-session/chat/index"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="book-session/video/index"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="experts/index"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="notifications/index"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="chat/[id]"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="sessions/[id]"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="profile/index"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="profile/edit"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="profile/view-details"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="profile/all-reviews"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="profile/write-review"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/add-badge-verification"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/add-bank-details"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/add-money"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/add-slot"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/blocked-users"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/all-transactions"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/delete-account"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/faq"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/raise-query"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/refund-request"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/report-bugs"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/set-availability"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/set-pricing"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/talk-to-team"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/view-all-bugs"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/view-all-tickets"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/wallet-transactions"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/wallet"
                  options={{ headerShown: false }}
                />
                <Stack.Screen
                  name="account/withdraw-money"
                  options={{ headerShown: false }}
                />
              </Stack>
              </IncomingCallHandler>
            </CallManagerProvider>
          </NotificationHandler>
        </Provider>
      </ApolloProvider>
    </ErrorBoundary>
  );
  */
}
