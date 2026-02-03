import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useDispatch, useSelector } from 'react-redux';
import { NotificationImage } from '../../src/assets/icons';
import ExpertCard from '../../src/components/ui/cards/ExpertCard';
import UpcomingSessions from '../../src/components/ui/cards/SessionCard';
import Chip from '../../src/components/ui/chips/Chip';
import ExpertiseListModal from '../../src/components/ui/modal/ExpertiseListModal';
import FilterModal from '../../src/components/ui/modal/FilterModal';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import SearchBar from '../../src/components/ui/SearchBar';
import { ExpertCardSkeleton, HomeSkeleton, Shimmer } from '../../src/components/ui/skeleton';
import { setStore } from '../../src/config/apollo';
import { COLORS } from '../../src/constants/Colors';
import { useNotificationStore } from '../../src/hooks/useNotificationStore';
import { useToken } from '../../src/hooks/useToken';
import { Expertise, FilterOptions, NoticeState, UserProfile } from '../../src/interfaces/profile.interface';
import { getProfileService } from '../../src/services';
import { chatSocketService } from '../../src/socketService';
import { clearUserData, setUserData } from '../../src/store/slices/userSlice';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

const Home = () => {
  const navigation = useNavigation();
  const userState = useSelector((state: RootState) => state.user) as UserProfile;
  // const { accessToken: reduxAccessToken } = useSelector((state: RootState) => state.auth);
  
  // Use centralized token management
  const { accessToken, validateAccessToken, isLoading: tokenLoading } = useToken();
  const dispatch = useDispatch();
  
  // Add navigation guard for notification icon to prevent double clicks
  const isNavigatingToNotifications = React.useRef(false);
  
  // Log userState changes to track data source
  // useEffect(() => {
  //   logger.log('🔍 Home component - userState from Redux', {
  //     component: 'Home.index',
  //     action: 'userStateChange',
  //     userId: userState?.userId || 'null',
  //     firstName: userState?.firstName || 'null',
  //     lastName: userState?.lastName || 'null',
  //     email: userState?.email || 'null',
  //     hasProfilePicture: !!userState?.profilePicture,
  //     userStateKeys: Object.keys(userState || {}),
  //     userStateFull: JSON.stringify(userState)
  //   });
  // }, [userState?.userId, userState?.firstName]);
  
  // Set store in Apollo client for token rotation
  useEffect(() => {
    setStore({ dispatch });
  }, [dispatch]);
  const profileService = getProfileService();
  const { unseenCount, fetchNotifications } = useNotificationStore();
  
  // All state declarations
  const [notice, setNotice] = useState<NoticeState>({visible: false, message: ''});
  const [filterVisible, setFilterVisible] = useState(false);
  const [expertiseModalVisible, setExpertiseModalVisible] = useState(false);
  // Removed localAccessToken - always use accessToken directly from useToken hook
  const [expertiseList, setExpertiseList] = useState<Expertise[]>([]);
  const [filters, setFilters] = useState<FilterOptions>({
    ageRange: { min: 0, max: 100 },
    priceRange: { min: 0, max: 10000 },
    yearsOfExperienceRange: { min: 0, max: 50 },
    wisetalkVerified: undefined,
    expertise: [],
    sort: undefined
  });

  // Add new state to track if we're using filtered results
  const [isUsingFilters, setIsUsingFilters] = useState(false);
  const [loadingExpertise, setLoadingExpertise] = useState(false);
  const [loadingDefaultUsers, setLoadingDefaultUsers] = useState(false);
  const [loadingFilteredUsers, setLoadingFilteredUsers] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [defaultUserData, setDefaultUserData] = useState<any>(null);
  const [filteredUserData, setFilteredUserData] = useState<any>(null);
  const [hasMore, setHasMore] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  

  
  // Add state to track last reload time to prevent excessive reloading
  const [lastReloadTime, setLastReloadTime] = useState<number>(0);
  const [isReloading, setIsReloading] = useState(false);
  const [initialDataLoaded, setInitialDataLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sessionsRefreshTrigger, setSessionsRefreshTrigger] = useState<number>(0);
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  
  // Log component mount and initial state
  useEffect(() => {
    logger.log('🏠 Home component mounted/updated', {
      component: 'Home.index',
      action: 'componentMount',
      userState: {
        userId: userState?.userId || 'null',
        firstName: userState?.firstName || 'null',
        lastName: userState?.lastName || 'null',
        email: userState?.email || 'null'
      },
      hasAccessToken: !!accessToken,
      tokenLoading,
      initialDataLoaded
    });
  }, []); // Only on mount
  
  // Log token changes
  useEffect(() => {
    logger.log('🔑 Token state changed', {
      component: 'Home.index',
      action: 'tokenChange',
      hasAccessToken: !!accessToken,
      tokenLoading,
      accessTokenLength: accessToken?.length || 0,
      tokenPreview: accessToken ? accessToken.substring(0, 20) + '...' : 'null'
    });
  }, [accessToken, tokenLoading]);

  // Connect to chat socket when token is available (early connection for chat screen)
  useEffect(() => {
    const connectToChatSocket = async () => {
      // Always use accessToken directly
      const token = accessToken;
      
      // Skip if no token or token is still loading
      if (!token || tokenLoading) {
        return;
      }
      
      // Skip if already connected
      if (chatSocketService.isConnected()) {
        logger.debug('Chat socket already connected, skipping connection attempt', {
          component: 'Home.index',
          action: 'connectToChatSocket',
          socketId: chatSocketService.getSocketId()
        });
        return;
      }
      
      try {
        logger.log('Starting chat socket connection from homepage', {
          component: 'Home.index',
          action: 'connectToChatSocket',
          hasToken: !!token
        });
        await chatSocketService.connectToChatSocket(token);
        logger.log('Chat socket connected successfully from homepage', {
          component: 'Home.index',
          action: 'connectToChatSocket',
          socketId: chatSocketService.getSocketId()
        });
      } catch (error) {
        logger.error('Failed to connect to chat socket from homepage', {
          component: 'Home.index',
          action: 'connectToChatSocket',
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
      }
    };
    
    // Connect when we have a valid token
    connectToChatSocket();
  }, [accessToken, tokenLoading]); // Connect when token becomes available

  // Fetch expertise list (only once on mount)
  useEffect(() => {
    const fetchExpertise = async () => {
      try {
        setLoadingExpertise(true);
        const data = await profileService.getExpertise();
        if (data?.getExpertise) {
          setExpertiseList(data.getExpertise);
        }
      } catch (error) {
        logger.error('Error fetching expertise', {
          component: 'Home.index',
          action: 'fetchExpertise',
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
        
        // Create detailed error message for expertise
        let errorMessage = 'Failed to fetch expertise options. ';
        let errorTitle = 'Expertise Error';
        
        if (error instanceof Error) {
          if (error.message.includes('Network Error') || error.message.includes('fetch')) {
            errorMessage += 'Network connection failed. Please check your internet connection and try again.';
            errorTitle = 'Network Error';
          } else if (error.message.includes('401') || error.message.includes('Unauthorized')) {
            errorMessage += 'Authentication failed. Please log in again.';
            errorTitle = 'Authentication Error';
          } else if (error.message.includes('403') || error.message.includes('Forbidden')) {
            errorMessage += 'Access denied. You may not have permission to view this data.';
            errorTitle = 'Access Denied';
          } else if (error.message.includes('500') || error.message.includes('Internal Server Error')) {
            errorMessage += 'Server error occurred. Please try again later.';
            errorTitle = 'Server Error';
          } else if (error.message.includes('timeout') || error.message.includes('Timeout')) {
            errorMessage += 'Request timed out. Please check your connection and try again.';
            errorTitle = 'Timeout Error';
          } else {
            errorMessage += `Error: ${error.message}`;
          }
        } else if (typeof error === 'string') {
          errorMessage += error;
        } else if (error && typeof error === 'object' && 'message' in error) {
          errorMessage += (error as any).message;
        } else {
          errorMessage += 'An unexpected error occurred. Please try again.';
        }
        
        setNotice({
          visible: true,
          message: errorMessage,
          type: 'error',
          title: errorTitle
        });
      } finally {
        setLoadingExpertise(false);
      }
    };
    fetchExpertise();
  }, []);

  // Track previous token to detect token changes (for logout/login scenarios)
  // This is more reliable than tracking userId because token changes immediately on login
  const [previousToken, setPreviousToken] = useState<string | null>(accessToken || null);
  
  // Reset initialDataLoaded and clear user state when token changes (new user logged in)
  useEffect(() => {
    const currentToken = accessToken;
    
    // Case 1: Token changed (new user logged in or token refreshed)
    if (previousToken !== null && currentToken && currentToken !== previousToken) {
      logger.log('🔄 Token changed - clearing user state and resetting initialDataLoaded', {
        component: 'Home.index',
        action: 'tokenChange',
        previousTokenLength: previousToken.length,
        currentTokenLength: currentToken.length,
        previousTokenPreview: previousToken.substring(0, 20) + '...',
        currentTokenPreview: currentToken.substring(0, 20) + '...',
        currentUserId: userState?.userId || 'null',
        currentFirstName: userState?.firstName || 'null',
        wasInitialDataLoaded: initialDataLoaded
      });
      
      // Clear user state from Redux when token changes
      dispatch(clearUserData());
      logger.log('🧹 Cleared user data from Redux due to token change', {
        component: 'Home.index',
        action: 'tokenChange'
      });
      
      setInitialDataLoaded(false);
      setPreviousToken(currentToken);
    }
    // Case 2: Token became null (user logged out)
    else if (previousToken !== null && !currentToken) {
      logger.log('🚪 Token removed - user logged out', {
        component: 'Home.index',
        action: 'tokenRemoved',
        wasInitialDataLoaded: initialDataLoaded
      });
      setInitialDataLoaded(false);
      setPreviousToken(null);
    }
    // Case 3: First time setting token (new login)
    else if (previousToken === null && currentToken) {
      logger.log('🔑 First time setting token', {
        component: 'Home.index',
        action: 'firstToken',
        tokenLength: currentToken.length
      });
      setPreviousToken(currentToken);
    }
  }, [accessToken, previousToken, initialDataLoaded, dispatch, userState?.userId, userState?.firstName]);

  // Fetch user profile - ALWAYS use accessToken directly (like account page does)
  useEffect(() => {
    const fetchUserProfile = async () => {
      // Always use accessToken directly from useToken hook (not localAccessToken)
      // This ensures we always use the latest token, especially after login
      if (!accessToken) {
        logger.debug('⏭️ Skipping fetchUserProfile - no accessToken', {
          component: 'Home.index',
          action: 'fetchUserProfile',
          hasAccessToken: !!accessToken,
          tokenLoading
        });
        return;
      }
      
      // Validate token before making API call (like account page does)
      const validation = validateAccessToken();
      if (!validation.isValid) {
        logger.debug('⏭️ Skipping fetchUserProfile - token invalid', {
          component: 'Home.index',
          action: 'fetchUserProfile',
          hasAccessToken: true,
          isValid: false
        });
        return;
      }
      
      // Decode token to get userId from token itself
      let tokenUserId: number | null = null;
      try {
        const { getTokenPayload } = await import('../../src/utils/jwt');
        const tokenPayload = getTokenPayload(accessToken);
        tokenUserId = tokenPayload?.id || tokenPayload?.userId || null;
      } catch (error) {
        logger.warn('Could not decode token to get userId', {
          component: 'Home.index',
          action: 'fetchUserProfile',
          error: error instanceof Error ? error.message : String(error)
        });
      }
      
      logger.log('📥 Starting fetchUserProfile', {
        component: 'Home.index',
        action: 'fetchUserProfile',
        hasToken: !!accessToken,
        tokenLength: accessToken.length,
        tokenPreview: accessToken.substring(0, 20) + '...',
        tokenUserId: tokenUserId || 'null',
        currentReduxUserId: userState?.userId || 'null',
        currentFirstName: userState?.firstName || 'null',
        initialDataLoaded,
        tokenValid: validation.isValid,
        userIdMismatch: tokenUserId && userState?.userId ? (Number(tokenUserId) !== Number(userState.userId)) : false
      });
      
      // CRITICAL: If token userId doesn't match Redux userId, clear Redux and force refetch
      const reduxUserIdNumber = userState?.userId ? Number(userState.userId) : null;
      if (tokenUserId && reduxUserIdNumber && tokenUserId !== reduxUserIdNumber) {
        logger.warn('🚨 TOKEN USER ID MISMATCH - Clearing Redux user data', {
          component: 'Home.index',
          action: 'fetchUserProfile',
          tokenUserId,
          reduxUserId: reduxUserIdNumber,
          reduxUserIdString: userState.userId,
          reduxFirstName: userState.firstName
        });
        // Clear user data from Redux - token is for different user
        dispatch(clearUserData());
        logger.log('🧹 Cleared Redux user data due to token/user mismatch', {
          component: 'Home.index',
          action: 'fetchUserProfile'
        });
      }
      
      try {
        const data = await profileService.getUserProfile(accessToken);
        
        logger.log('📥 API Response received for getUserProfile', {
          component: 'Home.index',
          action: 'fetchUserProfile',
          hasData: !!data,
          hasMe: !!data?.me,
          apiUserId: data?.me?.userId || 'null',
          apiFirstName: data?.me?.firstName || 'null',
          apiLastName: data?.me?.lastName || 'null',
          apiEmail: data?.me?.email || 'null',
          tokenUserId: tokenUserId || 'null',
          currentReduxUserId: userState?.userId || 'null',
          userIdMatchesToken: tokenUserId && data?.me?.userId ? (Number(data.me.userId) === Number(tokenUserId)) : 'unknown',
          userIdMatchesRedux: data?.me?.userId && userState?.userId ? (Number(data.me.userId) === Number(userState.userId)) : false
        });
        
        // CRITICAL: Verify API userId matches token userId
        if (data?.me) {
          const apiUserId = data.me.userId;
          const apiUserIdNumber = typeof apiUserId === 'string' ? parseInt(apiUserId, 10) : (typeof apiUserId === 'number' ? apiUserId : null);
          if (tokenUserId && apiUserIdNumber && apiUserIdNumber !== tokenUserId) {
            logger.error('🚨 CRITICAL: API returned different user than token!', {
              component: 'Home.index',
              action: 'fetchUserProfile',
              tokenUserId,
              apiUserId: apiUserIdNumber,
              apiUserIdOriginal: apiUserId,
              apiFirstName: data.me.firstName,
              apiEmail: data.me.email
            });
            // Don't update Redux with wrong user data - this is a security issue
            setNotice({
              visible: true,
              message: 'Authentication error: Token and user data mismatch. Please log in again.',
              type: 'error',
              title: 'Authentication Error'
            });
            return;
          }
        }
        
        if (data?.me) {
          const newUserData = {
            userId: data.me.userId || '',
            firstName: data.me.firstName || '',
            lastName: data.me.lastName || '',
            dateOfBirth: data.me.dateOfBirth || '',
            gender: data.me.gender || '',
            email: data.me.email || '',
            bio: data.me.bio || '',
            city: data.me.city || null,
            state: data.me.state || null,
            country: data.me.country || null,
            cityId: data.me.cityId || null,
            stateId: data.me.stateId || null,
            countryId: data.me.countryId || null,
            designation: data.me.designation || '',
            yearsOfExperience: data.me.yearsOfExperience || 0,
            currentOrganization: data.me.currentOrganization || '',
            expertise: data.me.expertise || null,
            linkedinLink: data.me.linkedinLink || '',
            websiteLink: data.me.websiteLink || '',
            xLink: data.me.xLink || '',
            youtubeLink: data.me.youtubeLink || '',
            instagramLink: data.me.instagramLink || '',
            facebookLink: data.me.facebookLink || '',
            chatRate: data.me.chatRate || 0,
            videoRate: data.me.videoRate || 0,
            wisetalkVerified: data.me.wisetalkVerified || false,
            profileCompletion: data.me.profileCompletion || null,
            completeProfilePath: data.me.completeProfilePath || null,
            wallet: data.me.wallet || null,
            profilePicture: data.me.profilePicture || null,
          };
          
          logger.log('📤 Dispatching setUserData to Redux', {
            component: 'Home.index',
            action: 'fetchUserProfile',
            userId: newUserData.userId,
            firstName: newUserData.firstName,
            lastName: newUserData.lastName,
            email: newUserData.email,
            previousUserId: userState?.userId || 'null',
            previousFirstName: userState?.firstName || 'null'
          });
          
          dispatch(setUserData(newUserData));
          
          logger.log('✅ setUserData dispatched successfully', {
            component: 'Home.index',
            action: 'fetchUserProfile',
            userId: newUserData.userId,
            firstName: newUserData.firstName
          });
        } else {
          logger.warn('⚠️ No user data in API response', {
            component: 'Home.index',
            action: 'fetchUserProfile',
            dataKeys: data ? Object.keys(data) : 'null'
          });
        }
      } catch (error) {
        logger.error('❌ Error fetching user data', {
          component: 'Home.index',
          action: 'fetchUserProfile',
          hasAccessToken: !!accessToken,
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
        
        // Create detailed error message
        let errorMessage = 'Failed to fetch user data. ';
        let errorTitle = 'Profile Error';
        
        if (error instanceof Error) {
          // Handle specific error types
          if (error.message.includes('Network Error') || error.message.includes('fetch')) {
            errorMessage += 'Network connection failed. Please check your internet connection and try again.';
            errorTitle = 'Network Error';
          } else if (error.message.includes('401') || error.message.includes('Unauthorized')) {
            errorMessage += 'Authentication failed. Please log in again.';
            errorTitle = 'Authentication Error';
          } else if (error.message.includes('403') || error.message.includes('Forbidden')) {
            errorMessage += 'Access denied. You may not have permission to view this data.';
            errorTitle = 'Access Denied';
          } else if (error.message.includes('500') || error.message.includes('Internal Server Error')) {
            errorMessage += 'Server error occurred. Please try again later.';
            errorTitle = 'Server Error';
          } else if (error.message.includes('timeout') || error.message.includes('Timeout')) {
            errorMessage += 'Request timed out. Please check your connection and try again.';
            errorTitle = 'Timeout Error';
          } else {
            // Generic error with details
            errorMessage += `Error: ${error.message}`;
          }
        } else if (typeof error === 'string') {
          errorMessage += error;
        } else if (error && typeof error === 'object' && 'message' in error) {
          errorMessage += (error as any).message;
        } else {
          errorMessage += 'An unexpected error occurred. Please try again.';
        }
        
        setNotice({
          visible: true,
          message: errorMessage,
          type: 'error',
          title: errorTitle
        });
      }
    };
    
    // Fetch if we have a valid token and either:
    // 1. Haven't loaded initial data yet, OR
    // 2. Token changed (new user logged in)
    const tokenChanged = previousToken !== null && accessToken && accessToken !== previousToken;
    const shouldFetch = accessToken && 
                       (!initialDataLoaded || tokenChanged);
    
    logger.log('🔍 Checking if should fetch user profile', {
      component: 'Home.index',
      action: 'fetchUserProfile-check',
      hasAccessToken: !!accessToken,
      initialDataLoaded,
      currentUserId: userState?.userId || 'null',
      previousTokenLength: previousToken?.length || 0,
      currentTokenLength: accessToken?.length || 0,
      tokenChanged,
      shouldFetch
    });
    
    if (shouldFetch) {
      fetchUserProfile();
      if (!initialDataLoaded) {
        setInitialDataLoaded(true);
      }
    }
  }, [accessToken, dispatch, initialDataLoaded, userState?.userId, previousToken, validateAccessToken]);

  // Fetch default user list (only when token changes or filter state changes)
  useEffect(() => {
    const fetchDefaultUsers = async (silent: boolean = false) => {
      // Always use accessToken directly
      const token = accessToken;
      if (isUsingFilters || !token) return;
      try {
        // Only set loading state if not silent (initial load) and we don't have data yet
        if (!silent && !defaultUserData) {
          setLoadingDefaultUsers(true);
        }
        const data = await profileService.getUserList(token, 1, 10);
        setDefaultUserData(data);
        setCurrentPage(1);
        setHasMore(data?.getUserListing?.page * data?.getUserListing?.pageSize < data?.getUserListing?.total);
      } catch (error) {
        logger.error('Error fetching user listing', {
          component: 'Home.index',
          action: 'fetchDefaultUsers',
          hasToken: !!token,
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
        
        // Create detailed error message for user listing
        let errorMessage = 'Failed to fetch experts. ';
        let errorTitle = 'Expert List Error';
        
        if (error instanceof Error) {
          if (error.message.includes('Network Error') || error.message.includes('fetch')) {
            errorMessage += 'Network connection failed. Please check your internet connection and try again.';
            errorTitle = 'Network Error';
          } else if (error.message.includes('401') || error.message.includes('Unauthorized')) {
            errorMessage += 'Authentication failed. Please log in again.';
            errorTitle = 'Authentication Error';
          } else if (error.message.includes('403') || error.message.includes('Forbidden')) {
            errorMessage += 'Access denied. You may not have permission to view this data.';
            errorTitle = 'Access Denied';
          } else if (error.message.includes('500') || error.message.includes('Internal Server Error')) {
            errorMessage += 'Server error occurred. Please try again later.';
            errorTitle = 'Server Error';
          } else if (error.message.includes('timeout') || error.message.includes('Timeout')) {
            errorMessage += 'Request timed out. Please check your connection and try again.';
            errorTitle = 'Timeout Error';
          } else {
            errorMessage += `Error: ${error.message}`;
          }
        } else if (typeof error === 'string') {
          errorMessage += error;
        } else if (error && typeof error === 'object' && 'message' in error) {
          errorMessage += (error as any).message;
        } else {
          errorMessage += 'An unexpected error occurred. Please try again.';
        }
        
        setNotice({
          visible: true,
          message: errorMessage,
          type: 'error',
          title: errorTitle
        });
      } finally {
        // Only clear loading state if we set it
        if (!silent || !defaultUserData) {
          setLoadingDefaultUsers(false);
        }
      }
    };
    
    // Only fetch if we have a valid token, not using filters, and haven't loaded initial data
    if (accessToken && !isUsingFilters) {
      if (!initialDataLoaded) {
        fetchDefaultUsers(false); // Initial load - show loading
      } else if (!defaultUserData) {
        // If initialDataLoaded is true but we don't have data, fetch it
        fetchDefaultUsers(false); // Show loading since no data exists
      }
    }
  }, [accessToken, isUsingFilters, initialDataLoaded, defaultUserData]);

  // Fetch filtered user list (only when filters change)
  useEffect(() => {
    const fetchFilteredUsers = async (silent: boolean = false) => {
      // Always use accessToken directly
      const token = accessToken;
      if (!isUsingFilters || !token) return;
      try {
        // Only set loading state if not silent and we don't have filtered data yet
        if (!silent && !filteredUserData) {
          setLoadingFilteredUsers(true);
        }
        const data = await profileService.getExpertList(token, filters);
        setFilteredUserData(data);
      } catch (error) {
        logger.error('Error fetching filtered user listing', {
          component: 'Home.index',
          action: 'fetchFilteredUsers',
          hasToken: !!token,
          filters,
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
        
        // Create detailed error message for filtered user listing
        let errorMessage = 'Failed to fetch filtered experts. ';
        let errorTitle = 'Filtered Expert List Error';
        
        if (error instanceof Error) {
          if (error.message.includes('Network Error') || error.message.includes('fetch')) {
            errorMessage += 'Network connection failed. Please check your internet connection and try again.';
            errorTitle = 'Network Error';
          } else if (error.message.includes('401') || error.message.includes('Unauthorized')) {
            errorMessage += 'Authentication failed. Please log in again.';
            errorTitle = 'Authentication Error';
          } else if (error.message.includes('403') || error.message.includes('Forbidden')) {
            errorMessage += 'Access denied. You may not have permission to view this data.';
            errorTitle = 'Access Denied';
          } else if (error.message.includes('500') || error.message.includes('Internal Server Error')) {
            errorMessage += 'Server error occurred. Please try again later.';
            errorTitle = 'Server Error';
          } else if (error.message.includes('timeout') || error.message.includes('Timeout')) {
            errorMessage += 'Request timed out. Please check your connection and try again.';
            errorTitle = 'Timeout Error';
          } else {
            errorMessage += `Error: ${error.message}`;
          }
        } else if (typeof error === 'string') {
          errorMessage += error;
        } else if (error && typeof error === 'object' && 'message' in error) {
          errorMessage += (error as any).message;
        } else {
          errorMessage += 'An unexpected error occurred. Please try again.';
        }
        
        setNotice({
          visible: true,
          message: errorMessage,
          type: 'error',
          title: errorTitle
        });
      } finally {
        // Only clear loading state if we set it
        if (!silent || !filteredUserData) {
          setLoadingFilteredUsers(false);
        }
      }
    };
    
    // Only fetch if we have a valid token and using filters
    if (accessToken && isUsingFilters) {
      fetchFilteredUsers();
    }
  }, [accessToken, isUsingFilters, filters]);

  // Remove localAccessToken - we'll always use accessToken directly from useToken hook
  // This ensures we always have the latest token, especially after login

  // Fetch notifications effect (only once on mount, not on every token change)
  useEffect(() => {
    if (accessToken) {
      fetchNotifications();
    }
  }, []); // Empty dependency array - only run once on mount

  // Token validation effect (SILENT - rotation handled by Apollo client)
  useEffect(() => {
    // Just validate silently, Apollo client handles rotation automatically
    if (accessToken) {
      validateAccessToken();
    }
  }, [accessToken, validateAccessToken]);

    // Background reload when page comes into focus (only if initial data was already loaded)
  useFocusEffect(
    useCallback(() => {
      // On first app open, don't do background refresh - let initial load handle it
      if (!initialDataLoaded) {
        logger.debug('Skipping background refresh - initial data not loaded yet', {
          component: 'Home.index',
          action: 'useFocusEffect',
          initialDataLoaded
        });
        return;
      }

      const now = Date.now();
      const timeSinceLastReload = now - lastReloadTime;
      const minReloadInterval = 60000; // 60 seconds minimum between reloads
      
      // Prevent excessive reloading
      if (isReloading || timeSinceLastReload < minReloadInterval) {
        logger.debug('Skipping background reload - too soon or already reloading', {
          component: 'Home.index',
          action: 'useFocusEffect',
          isReloading,
          timeSinceLastReload
        });
        return;
      }
      
      logger.log('Home page focused - background refresh (keeping UI stable)', {
        component: 'Home.index',
        action: 'useFocusEffect',
        initialDataLoaded
      });
      
      const backgroundReload = async () => {
        setIsReloading(true);
        setLastReloadTime(now);
        
        try {
          const token = accessToken;
          if (!token) {
            logger.debug('No token available for background refresh', {
            component: 'Home.index',
              action: 'backgroundReload'
          });
            return;
          }

          // Background refresh: fetch data without showing loading states
          // This keeps the UI stable with memoized data
          logger.log('Starting background refresh - fetching data silently', {
            component: 'Home.index',
            action: 'backgroundReload'
          });

          // Fetch notifications in background
          fetchNotifications(true);

          // Fetch expert list in background (silent - don't set loading states)
          if (!isUsingFilters) {
            try {
              // Use silent fetch to prevent flickering
              const userData = await profileService.getUserList(token, 1, 10);
              // Only update state when new data arrives (silent update - no loading state)
              setDefaultUserData(userData);
              setCurrentPage(1);
              setHasMore(userData?.getUserListing?.page * userData?.getUserListing?.pageSize < userData?.getUserListing?.total);
              logger.log('Expert list refreshed in background (silent)', {
                component: 'Home.index',
                action: 'backgroundReload',
                expertsCount: userData?.getUserListing?.users?.length || 0
          });
        } catch (error) {
              logger.error('Error refreshing expert list in background', {
            component: 'Home.index',
                action: 'backgroundReload',
                error: error instanceof Error ? error.message : String(error)
              });
            }
          } else {
            try {
              const filteredData = await profileService.getExpertList(token, filters);
              setFilteredUserData(filteredData);
              logger.log('Filtered expert list refreshed in background', {
                component: 'Home.index',
                action: 'backgroundReload'
              });
            } catch (error) {
              logger.error('Error refreshing filtered expert list in background', {
                component: 'Home.index',
                action: 'backgroundReload',
                error: error instanceof Error ? error.message : String(error)
              });
            }
          }

          // Trigger sessions refresh (UpcomingSessions component will handle it)
          setSessionsRefreshTrigger(prev => prev + 1);
          logger.log('Sessions refresh triggered in background', {
            component: 'Home.index',
            action: 'backgroundReload'
          });

        } catch (error) {
          logger.error('Error in background reload', {
            component: 'Home.index',
            action: 'backgroundReload',
            error: error instanceof Error ? error.message : String(error),
            errorStack: error instanceof Error ? error.stack : undefined
          });
        } finally {
          setIsReloading(false);
        }
      };

      // Execute background reload when page comes into focus (only if initial data loaded)
      backgroundReload();
    }, [lastReloadTime, isReloading, initialDataLoaded, accessToken, isUsingFilters, filters, profileService, fetchNotifications])
  );

  // Update the FilterModal to handle filter changes
  const handleFilterChange = (newFilters: FilterOptions) => {
    setFilters(newFilters);
    setIsUsingFilters(true); // Enable filtered results
  };

  // Add a function to reset filters
  const handleResetFilters = () => {
    setFilters({
      ageRange: { min: 0, max: 100 },
      priceRange: { min: 0, max: 10000 },
      yearsOfExperienceRange: { min: 0, max: 50 },
      wisetalkVerified: undefined,
      expertise: [],
      sort: undefined
    });
    setSelectedExpertise([]); // Clear selected expertise chips
    setIsUsingFilters(false); // Disable filtered results
  };

  // Search handler
  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  // Expertise chip click handler
  const handleExpertiseChipClick = (expertiseId: number) => {
    setSelectedExpertise(prev => {
      if (prev.includes(expertiseId)) {
        // Remove expertise if already selected
        const newSelection = prev.filter(id => id !== expertiseId);
        // Update filters and trigger filtered search
        const updatedFilters = {
          ...filters,
          expertise: newSelection
        };
        setFilters(updatedFilters);
        setIsUsingFilters(newSelection.length > 0);
        return newSelection;
      } else {
        // Add expertise if not selected
        const newSelection = [...prev, expertiseId];
        // Update filters and trigger filtered search
        const updatedFilters = {
          ...filters,
          expertise: newSelection
        };
        setFilters(updatedFilters);
        setIsUsingFilters(true);
        return newSelection;
      }
    });
  };

  // Load more handler for infinite scrolling
  const handleLoadMore = async () => {
    // Don't load more if:
    // - Already loading
    // - No more data to load
    // - Using filters (filtered results don't support pagination)
    if (loadingMore || !hasMore || isUsingFilters) {
      return;
    }
    
    // Always use accessToken directly
    const token = accessToken;
    if (!token) return;
    
    try {
      setLoadingMore(true);
      const nextPage = currentPage + 1;
      
      logger.log('Loading more experts', {
        component: 'Home.index',
        action: 'handleLoadMore',
        currentPage,
        nextPage,
        hasMore
      });
      
      const data = await profileService.getUserList(token, nextPage, 10);
      
      if (data?.getUserListing?.users) {
        const previousCount = defaultUserData?.getUserListing?.users?.length || 0;
        
        setDefaultUserData((prev: any) => ({
          getUserListing: {
            ...data.getUserListing,
            users: [...(prev?.getUserListing?.users || []), ...data.getUserListing.users]
          }
        }));
        setCurrentPage(nextPage);
        setHasMore(data.getUserListing.page * data.getUserListing.pageSize < data.getUserListing.total);
        
        logger.log('Successfully loaded more experts', {
          component: 'Home.index',
          action: 'handleLoadMore',
          newExpertsCount: data.getUserListing.users.length,
          totalExpertsLoaded: previousCount + data.getUserListing.users.length,
          hasMoreAfterLoad: data.getUserListing.page * data.getUserListing.pageSize < data.getUserListing.total
        });
      }
    } catch (error) {
      logger.error('Error loading more experts', {
        component: 'Home.index',
        action: 'handleLoadMore',
        currentPage,
        hasMore,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    } finally {
      setLoadingMore(false);
    }
  };

  // Pull to refresh handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      logger.log('Starting pull-to-refresh', {
        component: 'Home.index',
        action: 'onRefresh'
      });
      
      // Refresh notifications
      await fetchNotifications();
      logger.log('Notifications refreshed', {
        component: 'Home.index',
        action: 'onRefresh'
      });
      
      // Refresh user data if needed - always use accessToken directly
      const token = accessToken;
      if (token) {
        // Refresh user profile
        try {
          const data = await profileService.getUserProfile(token);
          if (data?.me) {
            dispatch(setUserData({
              userId: data.me.userId || '',
              firstName: data.me.firstName || '',
              lastName: data.me.lastName || '',
              email: data.me.email || '',
              dateOfBirth: data.me.dateOfBirth || '',
              gender: data.me.gender || '',
              bio: data.me.bio || '',
              cityId: data.me.cityId || null,
              stateId: data.me.stateId || null,
              countryId: data.me.countryId || null,
              city: data.me.city || null,
              state: data.me.state || null,
              country: data.me.country || null,
              designation: data.me.designation || '',
              yearsOfExperience: data.me.yearsOfExperience || 0,
              currentOrganization: data.me.currentOrganization || '',
              expertise: data.me.expertise || null,
              linkedinLink: data.me.linkedinLink || '',
              websiteLink: data.me.websiteLink || '',
              xLink: data.me.xLink || '',
              youtubeLink: data.me.youtubeLink || '',
              instagramLink: data.me.instagramLink || '',
              facebookLink: data.me.facebookLink || '',
              chatRate: data.me.chatRate || 0,
              videoRate: data.me.videoRate || 0,
              totalReviews: data.me.totalReviews || 0,
              wisetalkVerified: data.me.wisetalkVerified || false,
              profileCompletion: data.me.profileCompletion || null,
              completeProfilePath: data.me.completeProfilePath || null,
              profilePicture: data.me.profilePicture || null,
              wallet: data.me.wallet || null,
            }));
            logger.log('User profile refreshed', {
              component: 'Home.index',
              action: 'onRefresh',
              userId: data.me.userId || 'unknown'
            });
          } else {
            logger.warn('No user profile data received during refresh', {
              component: 'Home.index',
              action: 'onRefresh'
            });
            setNotice({
              visible: true,
              message: 'No user profile data received during refresh. Please try again.',
              type: 'info',
              title: 'Profile Info'
            });
          }
        } catch (profileError) {
          logger.error('Failed to refresh user profile', {
            component: 'Home.index',
            action: 'onRefresh',
            error: profileError instanceof Error ? profileError.message : String(profileError),
            errorStack: profileError instanceof Error ? profileError.stack : undefined
          });
          
          // Create detailed error message for profile refresh
          let errorMessage = 'Failed to refresh user profile. ';
          let errorTitle = 'Profile Refresh Error';
          
          if (profileError instanceof Error) {
            if (profileError.message.includes('Network Error') || profileError.message.includes('fetch')) {
              errorMessage += 'Network connection failed. Please check your internet connection.';
              errorTitle = 'Network Error';
            } else if (profileError.message.includes('401') || profileError.message.includes('Unauthorized')) {
              errorMessage += 'Authentication failed. Please log in again.';
              errorTitle = 'Authentication Error';
            } else if (profileError.message.includes('403') || profileError.message.includes('Forbidden')) {
              errorMessage += 'Access denied. You may not have permission to view this data.';
              errorTitle = 'Access Denied';
            } else if (profileError.message.includes('500') || profileError.message.includes('Internal Server Error')) {
              errorMessage += 'Server error occurred. Please try again later.';
              errorTitle = 'Server Error';
            } else if (profileError.message.includes('timeout') || profileError.message.includes('Timeout')) {
              errorMessage += 'Request timed out. Please check your connection.';
              errorTitle = 'Timeout Error';
            } else {
              errorMessage += `Error: ${profileError}`;
            }
          } else if (typeof profileError === 'string') {
            errorMessage += profileError;
          } else if (profileError && typeof profileError === 'object' && 'message' in profileError) {
            errorMessage += (profileError as any).message;
          } else {
            errorMessage += 'An unexpected error occurred. Please try again.';
          }
          
          setNotice({
            visible: true,
            message: errorMessage,
            type: 'error',
            title: errorTitle
          });
        }
        
        // Refresh expertise list (chips data)
        try {
          const expertiseData = await profileService.getExpertise();
          if (expertiseData?.getExpertise) {
            setExpertiseList(expertiseData.getExpertise);
            logger.log('Expertise chips refreshed', {
              component: 'Home.index',
              action: 'onRefresh',
              expertiseCount: expertiseData.getExpertise.length
            });
          } else {
            logger.warn('No expertise data received during refresh', {
              component: 'Home.index',
              action: 'onRefresh'
            });
            setNotice({
              visible: true,
              message: 'No expertise data received during refresh. Please try again.',
              type: 'info',
              title: 'Expertise Info'
            });
          }
        } catch (expertiseError) {
          logger.error('Error refreshing expertise', {
            component: 'Home.index',
            action: 'onRefresh',
            error: expertiseError instanceof Error ? expertiseError.message : String(expertiseError),
            errorStack: expertiseError instanceof Error ? expertiseError.stack : undefined
          });
          
          // Create detailed error message for expertise refresh
          let errorMessage = 'Failed to refresh expertise options. ';
          let errorTitle = 'Expertise Refresh Error';
          
          if (expertiseError instanceof Error) {
            if (expertiseError.message.includes('Network Error') || expertiseError.message.includes('fetch')) {
              errorMessage += 'Network connection failed. Please check your internet connection.';
              errorTitle = 'Network Error';
            } else if (expertiseError.message.includes('401') || expertiseError.message.includes('Unauthorized')) {
              errorMessage += 'Authentication failed. Please log in again.';
              errorTitle = 'Authentication Error';
            } else if (expertiseError.message.includes('403') || expertiseError.message.includes('Forbidden')) {
              errorMessage += 'Access denied. You may not have permission to view this data.';
              errorTitle = 'Access Denied';
            } else if (expertiseError.message.includes('500') || expertiseError.message.includes('Internal Server Error')) {
              errorMessage += 'Server error occurred. Please try again later.';
              errorTitle = 'Server Error';
            } else if (expertiseError.message.includes('timeout') || expertiseError.message.includes('Timeout')) {
              errorMessage += 'Request timed out. Please check your connection.';
              errorTitle = 'Timeout Error';
            } else {
              errorMessage += `Error: ${expertiseError.message}`;
            }
          } else if (typeof expertiseError === 'string') {
            errorMessage += expertiseError;
          } else if (expertiseError && typeof expertiseError === 'object' && 'message' in expertiseError) {
            errorMessage += (expertiseError as any).message;
          } else {
            errorMessage += 'An unexpected error occurred. Please try again.';
          }
          
          setNotice({
            visible: true,
            message: errorMessage,
            type: 'error',
            title: errorTitle
          });
        }
        
        // Refresh expert list
        if (!isUsingFilters) {
          setLoadingDefaultUsers(true);
          try {
            const userData = await profileService.getUserList(token, 1, 10);
            setDefaultUserData(userData);
            setCurrentPage(1);
            setHasMore(userData?.getUserListing?.page * userData?.getUserListing?.pageSize < userData?.getUserListing?.total);
            logger.log('Default expert list refreshed', {
              component: 'Home.index',
              action: 'onRefresh',
              expertsCount: userData?.getUserListing?.users?.length || 0
            });
          } finally {
            setLoadingDefaultUsers(false);
          }
        } else {
          setLoadingFilteredUsers(true);
          try {
            const filteredData = await profileService.getExpertList(token, filters);
            setFilteredUserData(filteredData);
            logger.log('Filtered expert list refreshed', {
              component: 'Home.index',
              action: 'onRefresh',
              expertsCount: (filteredData as any)?.getUserListing?.users?.length || 0
            });
          } finally {
            setLoadingFilteredUsers(false);
          }
        }
      }
      
      // Trigger sessions refresh
      setSessionsRefreshTrigger(prev => prev + 1);
      logger.log('Sessions refresh triggered', {
        component: 'Home.index',
        action: 'onRefresh'
      });
      
      logger.log('Pull-to-refresh completed successfully', {
        component: 'Home.index',
        action: 'onRefresh'
      });
    } catch (error) {
      logger.error('Error refreshing data', {
        component: 'Home.index',
        action: 'onRefresh',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      setNotice({
        visible: true,
        message: 'Failed to refresh data. Please try again.',
        type: 'error',
        title: 'Error'
      });
    } finally {
      setRefreshing(false);
    }
  }, [accessToken, isUsingFilters, filters, fetchNotifications, profileService, dispatch]);

  // Transform the user listing data for the expert cards
  // Use useMemo to keep data stable during background refresh (prevents UI flashing)
  const allExperts = useMemo(() => {
    return (isUsingFilters ? filteredUserData?.getUserListing?.users : defaultUserData?.getUserListing?.users)?.map((user: any, index: number) => ({
    id: user.userId,
    name: `${user.firstName} ${user.lastName}`,
    avatar: user?.profilePicture?.url || '',
    rating: user.rating || 0,
    designation: `${user.designation ? user.designation : ''} ${user.yearsOfExperience ? `(Exp. ~ ${user.yearsOfExperience}yrs)` : '0 years of experience'}`,
    location: `${user.city}, ${user.state}`,
    expertise: user.expertise,
    wisetalkVerified: user.wisetalkVerified,
    uniqueId: `${user.expertise[0]?.expertiseId || 0}-${index}` // Add a unique identifier
  })) || [];
  }, [isUsingFilters, filteredUserData, defaultUserData]);

  // Filter experts based on search query
  const expertList = allExperts.filter((expert: any) => {
    if (!searchQuery.trim()) return true;
    
    const query = searchQuery.toLowerCase().trim();
    const searchableText = [
      expert.name.toLowerCase(),
      expert.designation.toLowerCase(),
      expert.location.toLowerCase(),
      ...expert.expertise?.map((exp: any) => exp.name.toLowerCase()) || []
    ].join(' ');
    
    return searchableText.includes(query);
  });

  // Determine if we should show skeleton for Browse Best Experts section
  // Only show skeleton if:
  // 1. Loading AND no data exists (initial load)
  // 2. No data exists AND we have a token (waiting for initial fetch)
  // Don't show skeleton if data exists (prevents flickering during background refresh)
  const shouldShowExpertSkeleton = 
    ((loadingDefaultUsers && !defaultUserData) || (loadingFilteredUsers && !filteredUserData)) ||
    (expertList.length === 0 && accessToken && !tokenLoading && 
     ((!isUsingFilters && !defaultUserData) || (isUsingFilters && !filteredUserData)));

  // Capitalize helper
  function capitalize(str: string) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  // Add state to control banner visibility
  const [bannerVisible, setBannerVisible] = useState(true);
  
  // Add state to track selected expertise chips
  const [selectedExpertise, setSelectedExpertise] = useState<number[]>([]);

  // Profile Completion Banner Component
  const ProfileCompletionBanner = () => {
    const profileCompletion = userState.profileCompletion || 0;
    const isCompleted = profileCompletion === 100;
    
    const size = 60;
    const strokeWidth = 3;
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const strokeDashoffset = circumference - (profileCompletion / 100) * circumference;

    return (
      <View style={styles.profileCompletionBanner}>
        {/* Close Button */}
        { profileCompletion === 100 && (
          <TouchableOpacity 
            style={styles.closeBannerButton}
            onPress={() => setBannerVisible(false)}
          >
            <Icon name="close" size={20} color={COLORS.background} />
          </TouchableOpacity>
        )}

        <View style={styles.bannerContent}>
          <View style={styles.avatarContainer}>
            {/* Circular Progress Indicator */}
            <Svg width={80} height={80} style={styles.progressSvg}>
              <Circle
                cx={40}
                cy={40}
                r={35}
                stroke="white"
                strokeWidth={5}
                fill="transparent"
                opacity={0.3}
              />
              <Circle
                cx={40}
                cy={40}
                r={35}
                stroke="white"
                strokeWidth={5}
                fill="transparent"
                strokeDasharray={219.8}
                strokeDashoffset={219.8 - ((userState.profileCompletion || 0) / 100) * 219.8}
                strokeLinecap="round"
                transform="rotate(45 40 40)"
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
          <View style={styles.bannerTextContainer}>
            {isCompleted ? (
              <>
                <Text style={styles.bannerTitle}>Profile Complete!</Text>
                <Text style={styles.bannerSubtitle}>If you want to become an expert set your pricing and shine as a WiseTalk expert.</Text>
              </>
            ) : (
              <>
                {/* <Text style={styles.bannerTitle}>Your profile is your first impression</Text> */}
                <Text style={styles.bannerSubtitle}>Your profile is your first impression complete it and get verified. If you want to become an expert set your pricing and shine as a WiseTalk expert.</Text>
              </>
            )}
            {!isCompleted && (
              <TouchableOpacity 
                style={styles.continueButton}
                onPress={() => {
                  logger.log('Continue button pressed, navigating to profile edit', {
                    component: 'Home.index',
                    action: 'handleContinuePress',
                    completeProfilePath: userState.completeProfilePath || '/profile/edit'
                  });
                  navigation.navigate('ProfileEdit');
                }}
              >
                <Text style={styles.continueButtonText}>Continue</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  };

  // Show skeleton loader if token is still loading
  if (tokenLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <HomeSkeleton />
      </SafeAreaView>
    );
  }

  // Single return statement with loading check
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>
        {!userState ? (
          <HomeSkeleton />
        ) : (
          <>
            <View style={styles.topContainer}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                {userState.firstName ? (
                  <Text style={styles.greetingText}>Hii {userState.firstName},</Text>
                ) : (
                  <View style={styles.greetingSkeleton}>
                    <Shimmer width={180} height={28} borderRadius={4} />
                  </View>
                )}
                {/* Debug logging for rendered name */}
                {(() => {
                  logger.log('🎨 Rendering greeting with userState', {
                    component: 'Home.index',
                    action: 'render-greeting',
                    displayedName: userState.firstName || 'User',
                    userId: userState?.userId || 'null',
                    firstName: userState?.firstName || 'null',
                    lastName: userState?.lastName || 'null',
                    timestamp: new Date().toISOString()
                  });
                  return null;
                })()}
                <TouchableOpacity 
                  style={styles.bellContainer} 
                  onPress={() => {
                    // Prevent multiple rapid clicks
                    if (isNavigatingToNotifications.current) {
                      logger.debug('Navigation to notifications already in progress, ignoring click', {
                        component: 'Home.index',
                        action: 'notificationIconPress'
                      });
                      return;
                    }
                    
                    isNavigatingToNotifications.current = true;
                    logger.log('Navigating to notifications page', {
                      component: 'Home.index',
                      action: 'notificationIconPress'
                    });
                    
                    navigation.navigate('Notifications');
                    
                    // Reset flag after navigation
                    setTimeout(() => {
                      isNavigatingToNotifications.current = false;
                    }, 1000);
                  }}
                  disabled={isNavigatingToNotifications.current}
                >
                  <Image source={NotificationImage} style={styles.notificationIcon} />
                  {unseenCount > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{unseenCount > 99 ? '99+' : unseenCount.toString()}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
              <SearchBar 
                onFilterPress={() => setFilterVisible(true)} 
                onChangeText={handleSearch}
                placeholder="Search experts..."
                value={searchQuery}
              />
            </View>

            <NoticeModal 
              visible={notice.visible} 
              onClose={() => setNotice({visible: false, message: ''})} 
              message={notice.message} 
              type={notice.type} 
              title={notice.title} 
            />

            <FilterModal 
              visible={filterVisible} 
              onClose={() => setFilterVisible(false)} 
              expertiseList={expertiseList}
              filters={filters}
              onFilterChange={handleFilterChange}
              onReset={handleResetFilters}
            />

            <ExpertiseListModal
              visible={expertiseModalVisible}
              onClose={() => setExpertiseModalVisible(false)}
              expertiseList={expertiseList}
              selectedExpertise={selectedExpertise}
              onExpertiseClick={handleExpertiseChipClick}
            />

            <FlatList
              data={expertList}
              keyExtractor={item => item.uniqueId}
              renderItem={({ item, index }) => (
                <View>
                  <ExpertCard 
                    expert={item}
                    capitalize={capitalize}
                  />
                </View>
              )}
              ListEmptyComponent={() => {
                // Show skeleton if loading or haven't fetched data yet, otherwise show empty state
                if (shouldShowExpertSkeleton || (refreshing && expertList.length === 0)) {
                  return (
                    <View style={{ paddingHorizontal: 20 }}>
                      <ExpertCardSkeleton count={3} />
                    </View>
                  );
                }
                return (
                  <View style={styles.emptyContainer}>
                    <Text style={styles.emptyTitle}>
                      {searchQuery.trim() ? 'No Experts Found' : 'No Experts Available'}
                    </Text>
                    <Text style={styles.emptyMessage}>
                      {searchQuery.trim() 
                        ? `No experts found for "${searchQuery}". Try different keywords or check your spelling.`
                        : isUsingFilters 
                          ? "No experts match your current filters. Try adjusting your search criteria."
                          : "There are currently no experts available. Please check back later."
                      }
                    </Text>
                  </View>
                );
              }}
              ListFooterComponent={() => {
                // Show skeleton in footer when loading more data
                if (loadingMore && expertList.length > 0 && !isUsingFilters) {
                  return (
                    <View style={{ paddingVertical: 10 }}>
                      <ActivityIndicator size="small" color={COLORS.buttonBackground} />
                    </View>
                  );
                }
                // Show skeleton when refreshing with existing data
                if ((loadingDefaultUsers || loadingFilteredUsers) && expertList.length > 0) {
                  return <ExpertCardSkeleton count={2} />;
                }
                return null;
              }}
              onEndReached={handleLoadMore}
              onEndReachedThreshold={0.3}
              contentContainerStyle={{ 
                paddingBottom: 80, 
                paddingHorizontal: 20,
                flexGrow: expertList.length === 0 ? 1 : undefined
              }}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={COLORS.textValue}
                  colors={[COLORS.textValue]}
                  progressBackgroundColor={COLORS.background}
                />
              }
              ListHeaderComponent={
                <View>
                  {/* Profile Completion Banner - Show if banner is visible and profile completion is defined */}
                  {bannerVisible && userState.profileCompletion !== null && userState.profileCompletion !== undefined && (
                    <ProfileCompletionBanner />
                  )}
                  <View style={{ marginTop: 4 }}>
                    <View style={styles.sectionHeaderRowTop}>
                      <Text style={styles.sectionTitle}>Browse the Expertise</Text>
                      <TouchableOpacity onPress={() => setExpertiseModalVisible(true)}>
                        <Text style={styles.viewAllText}>View all</Text>
                      </TouchableOpacity>
                    </View>
                    <View>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ paddingVertical: 4, paddingRight: 20 }}
                      >
                        {expertiseList.map((item) => {
                          const isSelected = selectedExpertise.includes(item.expertiseId);
                          return (
                            <TouchableOpacity
                              key={`expertise-${item.expertiseId}`}
                              onPress={() => handleExpertiseChipClick(item.expertiseId)}
                            >
                              <Chip
                                label={item.name}
                                style={{ 
                                  marginRight: 10,
                                  marginTop: 8,
                                  borderRadius: 8,
                                  backgroundColor: isSelected ? COLORS.buttonBackground : 'transparent',
                                  borderColor: isSelected ? COLORS.buttonBackground : COLORS.border,
                                  borderWidth: 1,
                                }}
                                textStyle={{
                                  fontSize: 12,
                                  fontWeight: '300',
                                  color: isSelected ? COLORS.textWhite : COLORS.textValue,
                                }}
                              />
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  </View>
                  <View>
                    <View style={{ marginTop: 14 }}>
                      <View style={styles.sectionHeaderRow}>
                        <Text style={styles.sectionTitle}>Upcoming Sessions</Text>
                        <TouchableOpacity onPress={() => navigation.navigate('Sessions')}>
                          <Text style={styles.viewAllText}>View all</Text>
                        </TouchableOpacity>
                      </View>
                      <UpcomingSessions refreshTrigger={sessionsRefreshTrigger} />
                    </View>
                  </View>
                  <View style={{ marginTop: 18 }}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={styles.titleWithFilter}>
                        <Text style={styles.sectionTitle}>Browse Best Experts</Text>
                        {isUsingFilters && (
                          <View style={styles.filterIndicator}>
                            <Text style={styles.filterIndicatorText}>
                              {selectedExpertise.length > 0 ? `${selectedExpertise.length} filter${selectedExpertise.length > 1 ? 's' : ''}` : 'Filtered'}
                            </Text>
                          </View>
                        )}
                      </View>
                      <TouchableOpacity onPress={() => navigation.navigate('Experts')}>
                        <Text style={styles.viewAllText}>View all</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              }
            />
          </>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topContainer: {
    backgroundColor: COLORS.background,
    paddingTop: 8,
    paddingRight: 20,
    paddingLeft: 20,
    paddingBottom: 10,
    zIndex: 10,
  },
  bellContainer: {
    position: 'relative',
    marginLeft: 8,
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 10,
    paddingHorizontal: 4,
    paddingVertical: 1,
    minWidth: 16,
    maxWidth: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: COLORS.buttonTextWhite,
    fontSize: 9,
    fontWeight: 'bold',
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
  },
  greetingText: {
    color: COLORS.textWhite,
    fontSize: 22,
    fontWeight: '500',
    marginTop: 10,
    marginBottom: 14,
  },
  greetingSkeleton: {
    marginTop: 10,
    marginBottom: 14,
  },

  sectionHeaderRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    color: COLORS.textWhite,
    fontSize: 18,
    fontWeight: '400',
  },
  viewAllText: {
    color: '#93909F',
    fontSize: 13,
    fontWeight: '500',
  },
  notificationIcon: {
    width: 22,
    height: 26,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    color: COLORS.textWhite,
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  emptyMessage: {
    color: COLORS.placeholder,
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
  },
  profileCompletionBanner: {
    backgroundColor: '#5539CC',
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 5,
    borderRadius: 16,
    marginBottom: 15,
    position: 'relative',
  },
  closeBannerButton: {
    position: 'absolute',
    top: -10,
    right: 0,
    zIndex: 10,
    padding: 4,
    borderRadius: 16,
    backgroundColor: 'rgb(255, 255, 255)',
  },
  bannerContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
  },
  avatarContainer: {
    marginRight: 15,
  },
  avatarOverlay: {
    position: 'relative',
    top: 5,
    left: 5,
    right: 5,
    bottom: 5,
    borderRadius: 30,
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
    backgroundColor: COLORS.textValue,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 30,
    alignItems: 'center',
  },
  percentageText: {
    color: COLORS.background,
    fontSize: 10,
    fontWeight: 'bold',
  },
  bannerTextContainer: {
    flex: 1,
  },
  bannerTitle: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  bannerSubtitle: {
    color: COLORS.textValue,
    fontSize: 14,
    lineHeight: 18,
    marginBottom: 15,
  },
  continueButton: {
    backgroundColor: COLORS.textWhite,
    paddingVertical: 7,
    paddingHorizontal: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    minWidth: 100,
    maxWidth: '80%',
  },
  continueButtonText: {
    color: '#5539CC',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  avatarPlaceholder: {
    fontSize: 24,
  },
  titleWithFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterIndicator: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  filterIndicatorText: {
    color: COLORS.textWhite,
    fontSize: 10,
    fontWeight: '600',
  },
});

export default Home;