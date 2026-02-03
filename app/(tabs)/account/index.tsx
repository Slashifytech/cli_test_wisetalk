import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useDispatch, useSelector } from 'react-redux';
import {
  BadgeEditImage,
  BadgeImage
} from '../../../src/assets/icons';
import {
  AvailabilityImage,
  BlockImage,
  DeleteImage,
  FaqImage,
  LogoutImage,
  PolicyImage,
  PricingImage,
  ProfileImage,
  RefundImage,
  ReportImage,
  TalkImage,
  TermsImage,
  TicketImage,
  TransactionImage,
  TransferImage,
  WalletImage
} from '../../../src/assets/icons/account';
import LinearGradient from 'react-native-linear-gradient';
import LogoutConfirmationModal from '../../../src/components/ui/modal/LogoutConfirmationModal';
import { COLORS } from '../../../src/constants/Colors';
import { useToken } from '../../../src/hooks/useToken';
import { getProfileService } from '../../../src/services';
import { logoutUser } from '../../../src/store/slices/authSlice';
import { setUserData } from '../../../src/store/slices/userSlice';
import { AppDispatch, RootState } from '../../../src/store/store';
import logger from '../../../src/utils/logger';

interface MenuItemProps {
  icon: any;
  title: string;
  onPress: () => void;
  isLast?: boolean;
  debounceDelay?: number;
}

const MenuItem: React.FC<MenuItemProps> = ({ icon, title, onPress, isLast = false, debounceDelay = 500 }) => {
  const isProcessingRef = useRef(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handlePress = useCallback(() => {
    if (isProcessingRef.current) {
      logger.debug('Menu item press debounced, skipping', {
        component: 'Account.MenuItem',
        action: 'handlePress',
        title
      });
      return;
    }

    isProcessingRef.current = true;
    
    // Clear any existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Execute the press handler
    onPress();

    // Reset after debounce delay
    timeoutRef.current = setTimeout(() => {
      isProcessingRef.current = false;
    }, debounceDelay);
  }, [onPress, debounceDelay, title]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <TouchableOpacity style={[styles.menuItem, isLast && styles.lastMenuItem]} onPress={handlePress}>
      <View style={styles.menuItemContent}>
        <Image source={icon} style={styles.menuIcon} />
        <Text style={styles.menuText}>{title}</Text>
      </View>
    </TouchableOpacity>
  );
};

interface MenuSectionProps {
  title: string;
  children: React.ReactNode;
}

const MenuSection: React.FC<MenuSectionProps> = ({ title, children }) => (
  <View style={styles.menuSection}>
    <Text style={styles.sectionTitle}>{title}</Text>
    <View style={styles.menuContainer}>
      {children}
    </View>
  </View>
);

interface ChipItemProps {
  icon: any;
  title: string;
  onPress: () => void;
  debounceDelay?: number;
}

const ChipItem: React.FC<ChipItemProps> = ({ icon, title, onPress, debounceDelay = 500 }) => {
  const isProcessingRef = useRef(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handlePress = useCallback(() => {
    if (isProcessingRef.current) {
      logger.debug('Chip item press debounced, skipping', {
        component: 'Account.ChipItem',
        action: 'handlePress',
        title
      });
      return;
    }

    isProcessingRef.current = true;
    
    // Clear any existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Execute the press handler
    onPress();

    // Reset after debounce delay
    timeoutRef.current = setTimeout(() => {
      isProcessingRef.current = false;
    }, debounceDelay);
  }, [onPress, debounceDelay, title]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <TouchableOpacity style={styles.chipItem} onPress={handlePress}>
      <Image source={icon} style={styles.chipIcon} />
      <Text style={styles.chipText}>{title}</Text>
    </TouchableOpacity>
  );
};

export default function Account() {
  const navigation = useNavigation();
  const dispatch = useDispatch<AppDispatch>();
  const profileService = getProfileService();
  const userState = useSelector((state: RootState) => state.user);
  const { accessToken, validateAccessToken, isLoading: tokenLoading } = useToken();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [screenData, setScreenData] = useState(Dimensions.get('window'));
  const [lastRefreshTime, setLastRefreshTime] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Debounce refs for all clickable elements
  const isNavigatingRef = useRef(false);
  const isProcessingRef = useRef(false);
  
  // Debounce helper function
  const debouncePress = useCallback((callback: () => void, delay: number = 500) => {
    return () => {
      if (isProcessingRef.current) {
        logger.debug('Press debounced, skipping', {
          component: 'Account.index',
          action: 'debouncePress'
        });
        return;
      }

      isProcessingRef.current = true;
      callback();

      setTimeout(() => {
        isProcessingRef.current = false;
      }, delay);
    };
  }, []);
  
  // Listen for dimension changes (orientation changes, etc.)
  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setScreenData(window);
    });

    return () => subscription?.remove();
  }, []);
  
  // Calculate responsive dimensions
  const svgHeight = Math.min(screenData.height * 0.35, 320); // 35% of screen height, max 320px
  const svgWidth = screenData.width;

  const refreshUserProfile = async () => {
    try {
      // CRITICAL: Force refresh token from AsyncStorage to avoid stale cache
      // This ensures we always use the latest token, especially after login
      const { tokenManager } = await import('../../../src/services/tokenManager.service');
      await tokenManager.refreshCache();
      
      // Get fresh token from TokenManager (bypasses useToken hook cache)
      const freshToken = await tokenManager.getAccessToken(true);
      
      // Use fresh token if available, otherwise fall back to accessToken from hook
      const tokenToUse = freshToken || accessToken;
      
      if (!tokenToUse) {
        logger.debug('No access token available, skipping profile refresh', {
          component: 'Account.index',
          action: 'refreshUserProfile',
          hasAccessToken: false,
          hasFreshToken: !!freshToken
        });
        return;
      }

      // Validate token before making API call
      const validation = validateAccessToken(tokenToUse);
      if (!validation.isValid) {
        logger.debug('Access token is invalid, skipping profile refresh', {
          component: 'Account.index',
          action: 'refreshUserProfile',
          hasAccessToken: true,
          isValid: false,
          usingFreshToken: !!freshToken
        });
        return;
      }

      // Decode token to get userId from token itself
      let tokenUserId: number | null = null;
      try {
        const { getTokenPayload } = await import('../../../src/utils/jwt');
        const tokenPayload = getTokenPayload(tokenToUse);
        tokenUserId = tokenPayload?.id || tokenPayload?.userId || null;
      } catch (error) {
        logger.warn('Could not decode token to get userId', {
          component: 'Account.index',
          action: 'refreshUserProfile',
          error: error instanceof Error ? error.message : String(error)
        });
      }
      
      logger.log('Refreshing user profile data from account page', {
        component: 'Account.index',
        action: 'refreshUserProfile',
        hasAccessToken: true,
        isValid: true,
        tokenUserId: tokenUserId || 'null',
        tokenLength: tokenToUse.length,
        tokenPreview: tokenToUse.substring(0, 20) + '...',
        usingFreshToken: !!freshToken,
        hookTokenLength: accessToken?.length || 0,
        freshTokenLength: freshToken?.length || 0,
        tokensMatch: freshToken === accessToken
      });
      const userData = await profileService.getUserProfile(tokenToUse);
      
      logger.log('Account page - API Response received', {
        component: 'Account.index',
        action: 'refreshUserProfile',
        apiUserId: userData?.me?.userId || 'null',
        apiFirstName: userData?.me?.firstName || 'null',
        tokenUserId: tokenUserId || 'null',
        userIdMatches: tokenUserId && userData?.me?.userId ? (Number(userData.me.userId) === Number(tokenUserId)) : 'unknown'
      });
      
      // CRITICAL: Verify API userId matches token userId
      if (userData?.me && tokenUserId) {
        const apiUserId = userData.me.userId;
        const apiUserIdNumber = typeof apiUserId === 'string' ? parseInt(apiUserId, 10) : (typeof apiUserId === 'number' ? apiUserId : null);
        if (apiUserIdNumber && apiUserIdNumber !== tokenUserId) {
          logger.error('🚨 CRITICAL: Account page - API returned different user than token!', {
            component: 'Account.index',
            action: 'refreshUserProfile',
            tokenUserId,
            apiUserId: apiUserIdNumber,
            apiUserIdOriginal: apiUserId,
            apiFirstName: userData.me.firstName,
            apiEmail: userData.me.email
          });
          // Don't update Redux with wrong user data - this is a security issue
          return;
        }
      }
      
      if (userData?.me) {
        dispatch(setUserData({
          userId: userData.me.userId || '',
          firstName: userData.me.firstName || '',
          lastName: userData.me.lastName || '',
          dateOfBirth: userData.me.dateOfBirth || '',
          gender: userData.me.gender || '',
          email: userData.me.email || '',
          bio: userData.me.bio || '',
          cityId: userData.me.cityId || null,
          stateId: userData.me.stateId || null,
          countryId: userData.me.countryId || null,
          designation: userData.me.designation || '',
          yearsOfExperience: userData.me.yearsOfExperience || 0,
          currentOrganization: userData.me.currentOrganization || '',
          expertise: userData.me.expertise || null,
          linkedinLink: userData.me.linkedinLink || '',
          websiteLink: userData.me.websiteLink || '',
          xLink: userData.me.xLink || '',
          youtubeLink: userData.me.youtubeLink || '',
          instagramLink: userData.me.instagramLink || '',
          facebookLink: userData.me.facebookLink || '',
          chatRate: userData.me.chatRate || 0,
          videoRate: userData.me.videoRate || 0,
          wisetalkVerified: userData.me.wisetalkVerified || false,
          profileCompletion: userData.me.profileCompletion || null,
          completeProfilePath: userData.me.completeProfilePath || null,
          wallet: userData.me.wallet || null,
          profilePicture: userData.me.profilePicture || null,
        }));
        logger.log('User profile refreshed successfully from account page', {
          component: 'Account.index',
          action: 'refreshUserProfile',
          userId: userData.me.userId || 'unknown'
        });
      }
    } catch (error) {
      logger.error('Error refreshing user profile from account page', {
        component: 'Account.index',
        action: 'refreshUserProfile',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  // Refresh data when screen comes into focus (but only if we have user data already)
  // Add throttling to prevent excessive API calls and flickering
  useFocusEffect(
    useCallback(() => {
      // Only refresh if we already have user data (meaning this is not the first load)
      if (!userState.firstName || !userState.email || !accessToken) {
        logger.debug('Skipping refresh - waiting for initial data load', {
          component: 'Account.index',
          action: 'useFocusEffect',
          hasUserData: !!(userState.firstName && userState.email),
          hasAccessToken: !!accessToken
        });
        return;
      }

      // Throttle refreshes to prevent flickering (minimum 10 seconds between refreshes)
      const now = Date.now();
      const timeSinceLastRefresh = now - lastRefreshTime;
      const minRefreshInterval = 10000; // 10 seconds minimum between refreshes
      
      if (isRefreshing || timeSinceLastRefresh < minRefreshInterval) {
        logger.debug('Skipping refresh - too soon or already refreshing', {
          component: 'Account.index',
          action: 'useFocusEffect',
          isRefreshing,
          timeSinceLastRefresh
        });
        return;
      }

      logger.log('Account page focused - refreshing user data (throttled)', {
        component: 'Account.index',
        action: 'useFocusEffect',
        hasUserData: true,
        hasAccessToken: true
      });
      
      setIsRefreshing(true);
      setLastRefreshTime(now);
      refreshUserProfile().finally(() => {
        setIsRefreshing(false);
      });
    }, [accessToken, userState.firstName, userState.email, lastRefreshTime, isRefreshing])
  );

  const handleLogout = useCallback(async () => {
    try {
      logger.log('Starting logout process', {
        component: 'Account.index',
        action: 'handleLogout'
      });
      await dispatch(logoutUser()).unwrap();
      // Don't manually navigate - let the (tabs)/_layout.tsx handle automatic redirect
      // This prevents double navigation that causes login screen to render twice
      logger.log('Logout completed, waiting for automatic redirect', {
        component: 'Account.index',
        action: 'handleLogout'
      });
    } catch (error) {
      logger.error('Error during logout', {
        component: 'Account.index',
        action: 'handleLogout',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  }, [dispatch]);

  const handleLogoutPress = useCallback(() => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    setShowLogoutModal(true);
    setTimeout(() => {
      isProcessingRef.current = false;
    }, 500);
  }, []);

  const handleLogoutConfirm = useCallback(() => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    setShowLogoutModal(false);
    handleLogout();
    setTimeout(() => {
      isProcessingRef.current = false;
    }, 500);
  }, [handleLogout]);

  const handleLogoutCancel = useCallback(() => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    setShowLogoutModal(false);
    setTimeout(() => {
      isProcessingRef.current = false;
    }, 500);
  }, []);

  const handleDeleteAccountPress = useCallback(() => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping delete account press', {
        component: 'Account.index',
        action: 'handleDeleteAccountPress'
      });
      return;
    }
    isNavigatingRef.current = true;
    navigation.navigate('DeleteAccount');
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  }, [navigation]);

  const handleVerificationBadgePress = useCallback(() => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping verification badge press', {
        component: 'Account.index',
        action: 'handleVerificationBadgePress'
      });
      return;
    }
    isNavigatingRef.current = true;
    navigation.navigate('AddBadgeVerification');
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  }, [navigation]);

  const handleWalletPress = useCallback(() => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping wallet press', {
        component: 'Account.index',
        action: 'handleWalletPress'
      });
      return;
    }
    isNavigatingRef.current = true;
    navigation.navigate('Wallet');
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  }, [navigation]);

  const handleBlockedUsersPress = useCallback(() => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping blocked users press', {
        component: 'Account.index',
        action: 'handleBlockedUsersPress'
      });
      return;
    }
    isNavigatingRef.current = true;
    navigation.navigate('BlockedUsers');
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  }, [navigation]);

  // Navigation handlers with debounce
  const handleProfilePress = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigation.navigate('Profile');
    setTimeout(() => { isNavigatingRef.current = false; }, 1000);
  }, [navigation]);

  const handleSetAvailabilityPress = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigation.navigate('SetAvailability');
    setTimeout(() => { isNavigatingRef.current = false; }, 1000);
  }, [navigation]);

  const handleSetPricingPress = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigation.navigate('SetPricing');
    setTimeout(() => { isNavigatingRef.current = false; }, 1000);
  }, [navigation]);

  const handleAllTransactionsPress = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigation.navigate('AllTransactions');
    setTimeout(() => { isNavigatingRef.current = false; }, 1000);
  }, [navigation]);

  const handlePrivacyPolicyPress = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigation.navigate('PrivacyPolicy');
    setTimeout(() => { isNavigatingRef.current = false; }, 1000);
  }, [navigation]);

  const handleTermsPress = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigation.navigate('TermsOfService');
    setTimeout(() => { isNavigatingRef.current = false; }, 1000);
  }, [navigation]);

  const handleRefundPolicyPress = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigation.navigate('RefundPolicy');
    setTimeout(() => { isNavigatingRef.current = false; }, 1000);
  }, [navigation]);

  const handleFaqPress = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigation.navigate('FAQ');
    setTimeout(() => { isNavigatingRef.current = false; }, 1000);
  }, [navigation]);

  const handleTalkToTeamPress = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigation.navigate('TalkToTeam');
    setTimeout(() => { isNavigatingRef.current = false; }, 1000);
  }, [navigation]);

  const handleViewAllTicketsPress = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigation.navigate('ViewAllTickets');
    setTimeout(() => { isNavigatingRef.current = false; }, 1000);
  }, [navigation]);

  const handleViewAllBugsPress = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    navigation.navigate('ViewAllBugs');
    setTimeout(() => { isNavigatingRef.current = false; }, 1000);
  }, [navigation]);

  // Capitalize helper
  function capitalize(str: string) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={styles.pageBackground}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Purple Curved Background */}
          <View style={[styles.svgContainer, { height: svgHeight }]}>
          <LinearGradient
            colors={['#5539CC', '#5539CC']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={[styles.backgroundSvg, { width: svgWidth, height: svgHeight }]}
          >
            <View style={styles.curvedBottom} />
          </LinearGradient>
          
          {/* Profile Header - Inside SVG Background */}
          <View style={[styles.profileHeader, { height: svgHeight }]}>
          <View style={styles.avatarContainer}>
            {/* Circular Progress Indicator */}
            <Svg width={90} height={90} style={styles.progressSvg}>
              <Circle
                cx={45}
                cy={45}
                r={40}
                stroke="white"
                strokeWidth={5}
                fill="transparent"
                opacity={0.3}
              />
              <Circle
                cx={45}
                cy={45}
                r={40}
                stroke="white"
                strokeWidth={5}
                fill="transparent"
                strokeDasharray={251.2}
                strokeDashoffset={251.2 - ((userState.profileCompletion || 0) / 100) * 251.2}
                strokeLinecap="round"
                transform="rotate(45 45 45)"
              />
            </Svg>
            {/* Avatar */}
            <View style={styles.avatarOverlay}>
              {userState?.profilePicture?.url ? (
                <Image source={{ uri: userState.profilePicture.url }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.buttonBackground }]}> 
                  <Icon name="person" size={42} color={COLORS.textWhite} />
                </View>
              )}
            </View>
            {/* Percentage Text */}
            <View style={styles.percentageContainer}>
              <Text style={styles.percentageText}>{userState.profileCompletion || 0}%</Text>
            </View>
          </View>
          <View style={styles.profileNameContainer}>
            <Text style={styles.profileName}>
              {userState.firstName && userState.lastName 
                ? `${capitalize(userState.firstName)} ${capitalize(userState.lastName)}` 
                : 'No Name'}
            </Text>
            {userState.wisetalkVerified && (
              <Image source={BadgeImage} style={styles.verifiedBadge} />
            )}
          </View>
          <Text style={styles.profileRole}>
            {userState.designation || 'Expert'} | Exp - {userState.yearsOfExperience || 0} yrs
          </Text>
          {!userState.wisetalkVerified && (
            <TouchableOpacity 
              style={styles.verificationBadge}
              onPress={handleVerificationBadgePress}
            >
              <Image source={BadgeEditImage} style={styles.badgeIcon} />
              <Text style={styles.verificationText}>Add Verification Badge</Text>
            </TouchableOpacity>
          )}
          </View>
        </View>

        {/* Content Area - Below the curves */}
        <View style={[styles.contentContainer, { marginTop: svgHeight }]}>
          
          {/* Account Settings */}
          <MenuSection title="Account Settings">
            <MenuItem 
              icon={ProfileImage} 
              title="My Profile" 
              onPress={handleProfilePress} 
            />
            <MenuItem 
              icon={AvailabilityImage} 
              title="Set Availability" 
              onPress={handleSetAvailabilityPress} 
            />
            <MenuItem 
              icon={PricingImage} 
              title="Set Pricing" 
              onPress={handleSetPricingPress} 
              isLast
            />
          </MenuSection>

          {/* Wallet Amount */}
          <View style={styles.walletSection}>
            <View style={styles.walletHeader}>
              <View style={{flexDirection: 'row', alignItems: 'center', gap: 2}}>
                <Image source={WalletImage} style={styles.walletIcon} />
                <Text style={styles.walletTitle}>Wallet Amount</Text>
              </View>
              <TouchableOpacity 
                style={styles.walletAmountContainer}
                onPress={handleWalletPress}
              >
                <Text style={styles.walletAmount}>₹ {userState.wallet?.[0]?.amount || 0}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Payment & Transactions */}
          <MenuSection title="Payment & Transactions">
            <MenuItem 
              icon={TransactionImage} 
              title="All Transactions" 
              onPress={handleAllTransactionsPress} 
            />
            <MenuItem 
              icon={TransferImage} 
              title="Add/Withdraw Money" 
              onPress={handleWalletPress}
              isLast
            />
          </MenuSection>

          {/* Legal Policies */}
          <MenuSection title="Legal Policies">
            <MenuItem 
              icon={PolicyImage} 
              title="Privacy Policy" 
              onPress={handlePrivacyPolicyPress} 
            />
            <MenuItem 
              icon={TermsImage} 
              title="Terms & Conditions" 
              onPress={handleTermsPress} 
            />
            <MenuItem 
              icon={RefundImage} 
              title="Refund & Cancellation Policy" 
              onPress={handleRefundPolicyPress} 
              isLast
            />
          </MenuSection>

          {/* Help & Support Card */}
          <View style={styles.helpSection}>
            <View style={styles.helpCard}>
              <View style={styles.helpCardHeader}>
                  <Text style={styles.sectionTitle}>Help & Support</Text>
                  <View style={styles.helpDivider} />
              </View>
              <View style={styles.chipsContainer}>
                               <ChipItem 
                 icon={FaqImage} 
                 title="FAQ's" 
                 onPress={handleFaqPress} 
               />
                <ChipItem 
                  icon={TalkImage} 
                  title="Talk to the Team" 
                  onPress={handleTalkToTeamPress} 
                />
                <ChipItem 
                  icon={TicketImage} 
                  title="Ticket Support" 
                  onPress={handleViewAllTicketsPress} 
                />
                <ChipItem 
                  icon={ReportImage} 
                  title="Report & Bugs" 
                  onPress={handleViewAllBugsPress} 
                />
              </View>
            </View>
          </View>

          {/* Single Menu Items */}
          <View style={styles.singleItemSection}>
            <TouchableOpacity 
              style={styles.individualItem}
              onPress={handleBlockedUsersPress}
            >
              <Image source={BlockImage} style={styles.menuIcon} />
              <Text style={styles.menuText}>Blocked Users</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.singleItemSection}>
            <TouchableOpacity style={styles.individualItem} onPress={handleDeleteAccountPress}>
              <Image source={DeleteImage} style={styles.menuIcon} />
              <Text style={styles.menuText}>Delete Account</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.singleItemSection, { marginBottom: 80 }]}>
            <TouchableOpacity style={styles.individualItem} onPress={handleLogoutPress}>
              <Image source={LogoutImage} style={styles.menuIcon} />
              <Text style={styles.menuText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>
        </ScrollView>
      </View>
      <LogoutConfirmationModal
        visible={showLogoutModal}
        onClose={handleLogoutCancel}
        onLogout={handleLogoutConfirm}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.buttonBackground,
  },
  pageBackground: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  svgContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    width: '100%',
    zIndex: 1
  },
  backgroundSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  curvedBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 30,
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  profileHeader: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    zIndex: 2,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  contentContainer: {
    backgroundColor: COLORS.background,
    paddingTop: 20,
    zIndex: 3,
    position: 'relative',
  },
  avatarContainer: {
    borderRadius: 50,
    marginBottom: 16,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  avatarOverlay: {
    position: 'relative',
    top: 5,
    left: 5,
    right: 5,
    bottom: 5,
    borderRadius: 35,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  progressSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  percentageContainer: {
    position: 'absolute',
    bottom: -8,
    right: -8,
    backgroundColor: '#5539CC',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 30,
    alignItems: 'center',
  },
  percentageText: {
    color: COLORS.textWhite,
    fontSize: 10,
    fontWeight: 'bold',
  },
  profileNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.titleWhite,
  },
  verifiedBadge: {
    width: 16,
    height: 16,
    marginLeft: 8,
    tintColor: COLORS.textValue
  },
  profileRole: {
    fontSize: 14,
    color: COLORS.supportText,
    marginBottom: 12,
    textAlign: 'center',
  },
  verificationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#231759',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#AC99FFCC',
  },
  badgeIcon: {
    width: 16,
    height: 16,
    marginRight: 8,
    tintColor: COLORS.buttonTextWhite,
  },
  verificationText: {
    fontSize: 14,
    color: '#E3DDFD',
    fontWeight: '500',
  },
  menuSection: {
    marginHorizontal: 20,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.titleWhite,
    marginBottom: 12,
  },
  menuContainer: {
    backgroundColor: '#130B34',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.border,
  },
  individualItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 8,
    backgroundColor: '#130B34',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  lastMenuItem: {
    borderBottomWidth: 0,
  },
  menuItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIcon: {
    width: 18,
    height: 18,
    marginRight: 12,
  },
  menuText: {
    fontSize: 16,
    color: '#E3DDFD',
    fontWeight: '500',
  },
  walletSection: {
    marginHorizontal: 20,
    marginBottom: 24,
  },
  walletHeader: {
    backgroundColor: '#130B34',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  walletIcon: {
    width: 20,
    height: 14,
    marginRight: 8,
  },
  walletTitle: {
    fontSize: 16,
    color: COLORS.textWhite,
    fontWeight: '400',
    paddingTop: -4,
  },
  walletAmountContainer: {
    backgroundColor: COLORS.ratingBackground,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 6,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: COLORS.buttonBackground,
  },
  walletAmount: {
    fontSize: 18,
    color: '#130E2B',
    fontWeight: '600',
  },
  singleItemSection: {
    marginHorizontal: 20,
    marginBottom: 12,
  },
  helpSection: {
    marginHorizontal: 20,
    marginBottom: 24,
  },
  helpCard: {
    backgroundColor: '#130B34',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  helpCardHeader: {
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  helpDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginBottom: 12,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    padding: 16,
    paddingTop: 0,
  },
  chipItem: {
    backgroundColor: COLORS.chipBackground,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.chipBorder,
    padding: 12,
    marginBottom: 12,
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  chipIcon: {
    width: 16,
    height: 16,
    marginRight: 8,
    tintColor: COLORS.supportText,
  },
  chipText: {
    color: COLORS.buttonTextWhite,
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
}); 