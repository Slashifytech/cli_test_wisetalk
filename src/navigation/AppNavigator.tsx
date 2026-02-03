import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef } from './navigationRef';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Platform, View, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { Shadow } from 'react-native-shadow-2';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSelector } from 'react-redux';
import { COLORS } from '../constants/Colors';
import { RootState } from '../store/store';
import useAuth from '../hooks/useAuth';
import { HomeSkeleton } from '../components/ui/skeleton';
import { appVersionService } from '../services/appVersion.service';
import logger from '../utils/logger';

// Lazy load ALL screens to prevent any native module access at import time
const HomeScreen = React.lazy(() => import('../../app/(tabs)/index').then(m => ({ default: m.default })));
const AnalyticsScreen = React.lazy(() => import('../../app/(tabs)/analytics/index').then(m => ({ default: m.default })));
const SessionsScreen = React.lazy(() => import('../../app/(tabs)/sessions/index').then(m => ({ default: m.default })));
const ChatScreen = React.lazy(() => import('../../app/(tabs)/chat/index').then(m => ({ default: m.default })));
const AccountScreen = React.lazy(() => import('../../app/(tabs)/account/index').then(m => ({ default: m.default })));

// Wrapper components with Suspense to prevent inline function recreation
const LoadingFallback = () => (
  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
    <ActivityIndicator />
  </View>
);

const HomeScreenWrapper = React.memo((props: any) => (
  <React.Suspense fallback={<LoadingFallback />}>
    <HomeScreen {...props} />
  </React.Suspense>
));
HomeScreenWrapper.displayName = 'HomeScreenWrapper';

const AnalyticsScreenWrapper = React.memo((props: any) => (
  <React.Suspense fallback={<LoadingFallback />}>
    <AnalyticsScreen {...props} />
  </React.Suspense>
));
AnalyticsScreenWrapper.displayName = 'AnalyticsScreenWrapper';

const SessionsScreenWrapper = React.memo((props: any) => (
  <React.Suspense fallback={<LoadingFallback />}>
    <SessionsScreen {...props} />
  </React.Suspense>
));
SessionsScreenWrapper.displayName = 'SessionsScreenWrapper';

const ChatScreenWrapper = React.memo((props: any) => (
  <React.Suspense fallback={<LoadingFallback />}>
    <ChatScreen {...props} />
  </React.Suspense>
));
ChatScreenWrapper.displayName = 'ChatScreenWrapper';

const AccountScreenWrapper = React.memo((props: any) => (
  <React.Suspense fallback={<LoadingFallback />}>
    <AccountScreen {...props} />
  </React.Suspense>
));
AccountScreenWrapper.displayName = 'AccountScreenWrapper';

// Auth Screens
const LoginScreen = React.lazy(() => import('../../app/auth/login').then(m => ({ default: m.default })));
const SignupScreen = React.lazy(() => import('../../app/auth/signup').then(m => ({ default: m.default })));
const OTPScreen = React.lazy(() => import('../../app/auth/otp').then(m => ({ default: m.default })));

// Other Screens
const UpdateScreen = React.lazy(() => import('../../app/update').then(m => ({ default: m.default })));
const CallScreen = React.lazy(() => import('../../app/call/index').then(m => ({ default: m.default })));
const IncomingCallScreen = React.lazy(() => import('../../app/incoming-call/[id]').then(m => ({ default: m.default })));
const BookSlotScreen = React.lazy(() => import('../../app/book-session/book-slot').then(m => ({ default: m.default })));
const BookSessionChatScreen = React.lazy(() => import('../../app/book-session/chat/index').then(m => ({ default: m.default })));
const BookSessionVideoScreen = React.lazy(() => import('../../app/book-session/video/index').then(m => ({ default: m.default })));
const ExpertsScreen = React.lazy(() => import('../../app/experts/index').then(m => ({ default: m.default })));
const NotificationsScreen = React.lazy(() => import('../../app/notifications/index').then(m => ({ default: m.default })));
const ChatDetailScreen = React.lazy(() => import('../../app/chat/[id]').then(m => ({ default: m.default })));
const SessionDetailScreen = React.lazy(() => import('../../app/sessions/[id]').then(m => ({ default: m.default })));
const ProfileScreen = React.lazy(() => import('../../app/profile/index').then(m => ({ default: m.default })));
const ProfileEditScreen = React.lazy(() => import('../../app/profile/edit').then(m => ({ default: m.default })));
const ProfileViewDetailsScreen = React.lazy(() => import('../../app/profile/view-details').then(m => ({ default: m.default })));
const ProfileAllReviewsScreen = React.lazy(() => import('../../app/profile/all-reviews').then(m => ({ default: m.default })));
const ProfileWriteReviewScreen = React.lazy(() => import('../../app/profile/write-review').then(m => ({ default: m.default })));

// Account Screens
const AddBadgeVerificationScreen = React.lazy(() => import('../../app/account/add-badge-verification').then(m => ({ default: m.default })));
const AddBankDetailsScreen = React.lazy(() => import('../../app/account/add-bank-details').then(m => ({ default: m.default })));
const AddMoneyScreen = React.lazy(() => import('../../app/account/add-money').then(m => ({ default: m.default })));
const AddSlotScreen = React.lazy(() => import('../../app/account/add-slot').then(m => ({ default: m.default })));
const BlockedUsersScreen = React.lazy(() => import('../../app/account/blocked-users').then(m => ({ default: m.default })));
const AllTransactionsScreen = React.lazy(() => import('../../app/account/all-transactions').then(m => ({ default: m.default })));
const DeleteAccountScreen = React.lazy(() => import('../../app/account/delete-account').then(m => ({ default: m.default })));
const FAQScreen = React.lazy(() => import('../../app/account/faq').then(m => ({ default: m.default })));
const RaiseQueryScreen = React.lazy(() => import('../../app/account/raise-query').then(m => ({ default: m.default })));
const RefundRequestScreen = React.lazy(() => import('../../app/account/refund-request').then(m => ({ default: m.default })));
const ReportBugsScreen = React.lazy(() => import('../../app/account/report-bugs').then(m => ({ default: m.default })));
const SetAvailabilityScreen = React.lazy(() => import('../../app/account/set-availability').then(m => ({ default: m.default })));
const SetPricingScreen = React.lazy(() => import('../../app/account/set-pricing').then(m => ({ default: m.default })));
const TalkToTeamScreen = React.lazy(() => import('../../app/account/talk-to-team').then(m => ({ default: m.default })));
const ViewAllBugsScreen = React.lazy(() => import('../../app/account/view-all-bugs').then(m => ({ default: m.default })));
const ViewAllTicketsScreen = React.lazy(() => import('../../app/account/view-all-tickets').then(m => ({ default: m.default })));
const WalletTransactionsScreen = React.lazy(() => import('../../app/account/wallet-transactions').then(m => ({ default: m.default })));
const WalletScreen = React.lazy(() => import('../../app/account/wallet').then(m => ({ default: m.default })));
const WithdrawMoneyScreen = React.lazy(() => import('../../app/account/withdraw-money').then(m => ({ default: m.default })));

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Custom Tab Bar Icon Component
const TabBarIcon = ({ source, focused }: { source: any; focused: boolean }) => {
  return (
    <View style={styles.tabIconContainer}>
      <Image 
        source={source} 
        style={[
          styles.tabIcon, 
          { tintColor: focused ? '#5539CC' : COLORS.supportText }
        ]} 
      />
    </View>
  );
};

// Profile Icon Component with user's profile picture
const ProfileIcon = ({ focused }: { focused: boolean }) => {
  const { profilePicture } = useSelector((state: RootState) => state.user);
  
  return (
    <View style={styles.tabIconContainer}>
      {profilePicture?.url ? (
        <Image 
          source={{ uri: profilePicture.url }} 
          style={[styles.profileIcon, focused && styles.profileIconActive]} 
        />
      ) : (
        <View style={[styles.profileIconPlaceholder, focused && styles.profileIconActive]}>
          <Icon name="person" size={24} color={focused ? '#5539CC' : COLORS.supportText} />
        </View>
      )}
    </View>
  );
};

const TabNavigator = React.memo(() => {
  const { isAuthenticated, loading } = useAuth();
  const isCompletingLogin = useSelector((state: RootState) => state.auth.isCompletingLogin);

  // Show skeleton UI while completing login
  if (isCompletingLogin) {
    return (
      <View style={{ 
        flex: 1, 
        backgroundColor: COLORS.background 
      }}>
        <HomeSkeleton />
      </View>
    );
  }

  if (!isAuthenticated) {
    return null; // Will be handled by Stack navigator
  }

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        lazy: true,
        tabBarStyle: {
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: COLORS.background,
          borderTopWidth: 0,
          paddingTop: 15,
          paddingBottom: 30,
          height: Platform.OS === 'ios' ? 90 : 70,
          borderWidth: 0,
          elevation: 0,
        },
        tabBarBackground: () => (
          <Shadow
            distance={12}
            startColor={COLORS.buttonBackground + '40'}
            endColor={COLORS.buttonBackground + '00'}
            offset={[0, 0]}
            paintInside={false}
            sides={{ top: true }}
            corners={{ topStart: true, topEnd: true }}
            style={{
              backgroundColor: COLORS.background,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              height: '100%',
              width: '100%',
            }}
          />
        ),
        tabBarShowLabel: false,
        tabBarActiveTintColor: COLORS.textWhite,
        tabBarInactiveTintColor: COLORS.supportText,
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreenWrapper}
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => (
            <TabBarIcon 
              source={require('../assets/tabs/home.png')} 
              focused={focused} 
            />
          ),
        }}
      />
      <Tab.Screen
        name="Analytics"
        component={AnalyticsScreenWrapper}
        options={{
          title: 'Analytics',
          tabBarIcon: ({ focused }) => (
            <TabBarIcon 
              source={require('../assets/tabs/analytics.png')} 
              focused={focused} 
            />
          ),
        }}
      />
      <Tab.Screen
        name="Sessions"
        component={SessionsScreenWrapper}
        options={{
          title: 'Sessions',
          tabBarIcon: ({ focused }) => (
            <TabBarIcon 
              source={require('../assets/tabs/account.png')} 
              focused={focused} 
            />
          ),
        }}
      />
      <Tab.Screen
        name="Chat"
        component={ChatScreenWrapper}
        options={{
          title: 'Chat',
          tabBarIcon: ({ focused }) => (
            <TabBarIcon 
              source={require('../assets/tabs/chat.png')} 
              focused={focused} 
            />
          ),
        }}
      />
      <Tab.Screen
        name="Account"
        component={AccountScreenWrapper}
        options={{
          title: 'Account',
          tabBarIcon: ({ focused }) => <ProfileIcon focused={focused} />,
        }}
      />
    </Tab.Navigator>
  );
});
TabNavigator.displayName = 'TabNavigator';

export default function AppNavigator() {
  const { isAuthenticated, loading, profileComplete } = useAuth();
  const [updateCheckComplete, setUpdateCheckComplete] = useState(false);
  const [updateRequired, setUpdateRequired] = useState(false);
  const [initialRoute, setInitialRoute] = useState<string | null>(null);

  // Check for app updates
  useEffect(() => {
    const checkForUpdates = async () => {
      try {
        const { updateRequired: isUpdateRequired } = await appVersionService.checkForUpdate();
        setUpdateRequired(isUpdateRequired);
        setUpdateCheckComplete(true);
      } catch (error) {
        logger.error('Failed to check for updates', { error });
        setUpdateRequired(false);
        setUpdateCheckComplete(true);
      }
    };
    checkForUpdates();
  }, []);

  // Determine initial route based on auth status
  useEffect(() => {
    if (!loading && updateCheckComplete) {
      if (updateRequired) {
        setInitialRoute('Update');
      } else if (isAuthenticated && profileComplete) {
        setInitialRoute('MainTabs');
      } else {
        setInitialRoute('Auth');
      }
    }
  }, [isAuthenticated, loading, profileComplete, updateRequired, updateCheckComplete]);

  // Check for pending navigations when navigation becomes ready
  // IMPORTANT: This must be called before any conditional returns to avoid hooks errors
  useEffect(() => {
    if (navigationRef.isReady()) {
      // Import and check pending navigations
      import('./navigationRef').then(({ checkPendingNavigations }) => {
        checkPendingNavigations();
      });
      
      // Also check for pending notification actions
      import('../services/systemNotification.service').then(({ default: systemNotificationService }) => {
        // Start aggressive polling to ensure actions are processed
        systemNotificationService.startPendingActionPolling();
      });
    }
  }, [initialRoute]);

  // Show loading screen
  if (initialRoute === null || !updateCheckComplete) {
    return (
      <View style={{ 
        flex: 1, 
        justifyContent: 'center', 
        alignItems: 'center', 
        backgroundColor: COLORS.background 
      }}>
        <ActivityIndicator size="large" color={COLORS.buttonBackground} />
      </View>
    );
  }

  return (
    <NavigationContainer 
      ref={navigationRef}
      onReady={() => {
        // Check for pending navigations when navigation container is ready
        import('./navigationRef').then(({ checkPendingNavigations }) => {
          checkPendingNavigations();
        });
      }}
    >
      <Stack.Navigator
        screenOptions={{ headerShown: false }}
        initialRouteName={initialRoute}
      >
        {/* Auth Stack */}
        <Stack.Screen name="Auth" component={AuthStack} />
        
        {/* Main Tabs */}
        <Stack.Screen name="MainTabs" component={TabNavigator} />
        
        {/* Update Screen */}
        <Stack.Screen name="Update">
          {(props: any) => (
            <React.Suspense fallback={<View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator /></View>}>
              <UpdateScreen {...props} />
            </React.Suspense>
          )}
        </Stack.Screen>
        
        {/* Call Screens - Lazy loaded to prevent native module access at import time */}
        <Stack.Screen name="Call">
          {(props: any) => (
            <React.Suspense fallback={<View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator /></View>}>
              <CallScreen {...props} />
            </React.Suspense>
          )}
        </Stack.Screen>
        <Stack.Screen 
          name="IncomingCall"
          options={{ presentation: 'modal' }}
        >
          {(props: any) => (
            <React.Suspense fallback={<View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator /></View>}>
              <IncomingCallScreen {...props} />
            </React.Suspense>
          )}
        </Stack.Screen>
        
        {/* Book Session Screens */}
        <Stack.Screen name="BookSlot" component={BookSlotScreen} />
        <Stack.Screen name="BookSessionChat" component={BookSessionChatScreen} />
        <Stack.Screen name="BookSessionVideo" component={BookSessionVideoScreen} />
        
        {/* Other Screens */}
        <Stack.Screen name="Experts" component={ExpertsScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="ChatDetail" component={ChatDetailScreen} />
        <Stack.Screen name="SessionDetail" component={SessionDetailScreen} />
        
        {/* Profile Screens */}
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="ProfileEdit" component={ProfileEditScreen} />
        <Stack.Screen name="ProfileViewDetails" component={ProfileViewDetailsScreen} />
        <Stack.Screen name="ProfileAllReviews" component={ProfileAllReviewsScreen} />
        <Stack.Screen name="ProfileWriteReview" component={ProfileWriteReviewScreen} />
        
        {/* Account Screens */}
        <Stack.Screen name="AddBadgeVerification" component={AddBadgeVerificationScreen} />
        <Stack.Screen name="AddBankDetails" component={AddBankDetailsScreen} />
        <Stack.Screen name="AddMoney" component={AddMoneyScreen} />
        <Stack.Screen name="AddSlot" component={AddSlotScreen} />
        <Stack.Screen name="BlockedUsers" component={BlockedUsersScreen} />
        <Stack.Screen name="AllTransactions" component={AllTransactionsScreen} />
        <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} />
        <Stack.Screen name="FAQ" component={FAQScreen} />
        <Stack.Screen name="RaiseQuery" component={RaiseQueryScreen} />
        <Stack.Screen name="RefundRequest" component={RefundRequestScreen} />
        <Stack.Screen name="ReportBugs" component={ReportBugsScreen} />
        <Stack.Screen name="SetAvailability" component={SetAvailabilityScreen} />
        <Stack.Screen name="SetPricing" component={SetPricingScreen} />
        <Stack.Screen name="TalkToTeam" component={TalkToTeamScreen} />
        <Stack.Screen name="ViewAllBugs" component={ViewAllBugsScreen} />
        <Stack.Screen name="ViewAllTickets" component={ViewAllTicketsScreen} />
        <Stack.Screen name="WalletTransactions" component={WalletTransactionsScreen} />
        <Stack.Screen name="Wallet" component={WalletScreen} />
        <Stack.Screen name="WithdrawMoney" component={WithdrawMoneyScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// Auth Stack Navigator
const AuthStackNavigator = createNativeStackNavigator();

function AuthStack() {
  const { isAuthenticated, profileComplete } = useAuth();

  useEffect(() => {
    // Navigation will be handled by main navigator
  }, [isAuthenticated, profileComplete]);

  return (
    <AuthStackNavigator.Navigator screenOptions={{ headerShown: false }}>
      <AuthStackNavigator.Screen name="Login">
        {(props: any) => (
          <React.Suspense fallback={<View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator /></View>}>
            <LoginScreen {...props} />
          </React.Suspense>
        )}
      </AuthStackNavigator.Screen>
      <AuthStackNavigator.Screen name="Signup">
        {(props: any) => (
          <React.Suspense fallback={<View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator /></View>}>
            <SignupScreen {...props} />
          </React.Suspense>
        )}
      </AuthStackNavigator.Screen>
      <AuthStackNavigator.Screen name="OTP">
        {(props: any) => (
          <React.Suspense fallback={<View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator /></View>}>
            <OTPScreen {...props} />
          </React.Suspense>
        )}
      </AuthStackNavigator.Screen>
    </AuthStackNavigator.Navigator>
  );
}

const styles = StyleSheet.create({
  tabIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    minHeight: 50,
  },
  tabIcon: {
    width: 24,
    height: 24,
    marginBottom: 4,
  },
  profileIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.supportText,
    marginBottom: 4,
  },
  profileIconActive: {
    borderColor: '#5539CC',
  },
  profileIconPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.supportText,
    marginBottom: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
});

