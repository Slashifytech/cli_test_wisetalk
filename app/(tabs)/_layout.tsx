import Icon from 'react-native-vector-icons/Ionicons';
// This file is no longer used - navigation is handled by AppNavigator.tsx
// import { Redirect, Tabs, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import { Shadow } from 'react-native-shadow-2';
import { useSelector } from 'react-redux';
import { COLORS } from '../../src/constants/Colors';
import { HomeSkeleton } from '../../src/components/ui/skeleton';
import useAuth from '../../src/hooks/useAuth';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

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

// This file is no longer used - navigation is handled by AppNavigator.tsx
export default function TabsLayout() {
  return null;
  /* OLD CODE - No longer used
  const { isAuthenticated, loading } = useAuth();
  const router = useRouter();
  
  // Get isCompletingLogin from Redux - INSTANT, no polling needed!
  const isCompletingLogin = useSelector((state: RootState) => state.auth.isCompletingLogin);
  
  // Log when flag changes
  useEffect(() => {
    if (isCompletingLogin) {
      logger.debug('Login still completing, blocking tabs from rendering', {
        component: 'TabsLayout',
        action: 'useEffect',
        isCompletingLogin: true
      });
    } else {
      logger.debug('Login complete, allowing tabs to render', {
        component: 'TabsLayout',
        action: 'useEffect',
        isCompletingLogin: false
      });
    }
  }, [isCompletingLogin]);

  // Show skeleton UI while completing login (update check happens in OTP screen now)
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
  
  // Redirect to login if not authenticated (smooth, no loading screen)
  if (!isAuthenticated) {
    return <Redirect href="/auth/login" />;
  }

  return (
    <Tabs 
      screenOptions={{ 
        headerShown: false,
        lazy: true, // Enable lazy loading - tabs only mount when first focused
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
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => (
            <TabBarIcon 
              source={require('../../src/assets/tabs/home.png')} 
              focused={focused} 
            />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics/index"
        options={{
          title: 'Analytics',
          tabBarIcon: ({ focused }) => (
            <TabBarIcon 
              source={require('../../src/assets/tabs/analytics.png')} 
              focused={focused} 
            />
          ),
        }}
      />
      <Tabs.Screen
        name="sessions/index"
        options={{
          title: 'Sessions',
          tabBarIcon: ({ focused }) => (
            <TabBarIcon 
              source={require('../../src/assets/tabs/account.png')} 
              focused={focused} 
            />
          ),
        }}
      />
      <Tabs.Screen
        name="chat/index"
        options={{
          title: 'Chat',
          tabBarIcon: ({ focused }) => (
            <TabBarIcon 
              source={require('../../src/assets/tabs/chat.png')} 
              focused={focused} 
            />
          ),
        }}
      />
      <Tabs.Screen
        name="account/index"
        options={{
          title: 'Account',
          tabBarIcon: ({ focused }) => <ProfileIcon focused={focused} />,
        }}
      />
    </Tabs>
  );
  */
}

/* OLD CODE - No longer used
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
*/
