import AsyncStorage from '@react-native-async-storage/async-storage';
// Removed useNavigation and useRoute - useAuth may be called outside NavigationContainer
// Using navigationRef instead
import { navigationRef } from '../navigation/navigationRef';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { checkAuth, logoutUser } from '../store/slices/authSlice';
import { AppDispatch, RootState } from '../store/store';
import { getOTPVerificationFlag, getTokenRotationFlag } from '../utils/auth';
import isTokenValid, { getTokenValidationResult } from '../utils/jwt';
import logger from '../utils/logger';
import { safeNavigateToSignup } from '../utils/navigationGuard';

// Global flags to prevent multiple auth/logouts and signup completion loops
let isAuthCheckRunning = false;
let isSignupCompleting = false;
let lastAuthCheckTime = 0;
let isLogoutInProgress = false;
const AUTH_CHECK_DEBOUNCE_MS = 1000; // 1 second debounce

// Function to set signup completion flag
export const setSignupCompleting = (completing: boolean) => {
  isSignupCompleting = completing;
  logger.debug('Signup completion flag set', {
    component: 'hooks.useAuth',
    action: 'setSignupCompleting',
    completing
  });
};

// Function to get signup completion flag
export const getSignupCompleting = () => {
  return isSignupCompleting;
};

interface AuthState {
  isAuthenticated: boolean;
  loading: boolean;
  accessToken: string | null;
}

const useAuth = () => {
  const dispatch = useDispatch<AppDispatch>();
  // Get current route name from navigationRef instead of useRoute (since we may be outside NavigationContainer)
  const getCurrentRouteName = (): string => {
    if (navigationRef.isReady()) {
      const currentRoute = navigationRef.getCurrentRoute();
      return currentRoute?.name || '';
    }
    return '';
  };
  
  const [currentRouteName, setCurrentRouteName] = useState<string>('');
  
  // Update current route name periodically (since we can't use navigation listener outside NavigationContainer)
  useEffect(() => {
    const updateRouteName = () => {
      setCurrentRouteName(getCurrentRouteName());
    };
    
    // Update immediately
    updateRouteName();
    
    // Set up interval to check for route changes
    const interval = setInterval(updateRouteName, 500);
    
    return () => clearInterval(interval);
  }, []);
  
  const redirectAttempted = useRef(false);
  const { isAuthenticated, loading, accessToken } = useSelector(
    (state: RootState) => state.auth as AuthState
  );
  const userProfile = useSelector((state: RootState) => state.user);

  const runLogout = useCallback(async (reason: string) => {
    if (isLogoutInProgress) {
      logger.debug('Logout already in progress, skipping', {
        component: 'hooks.useAuth',
        action: 'runLogout',
        reason
      });
      return;
    }
    isLogoutInProgress = true;
    try {
      logger.log('Triggering logout', {
        component: 'hooks.useAuth',
        action: 'runLogout',
        reason
      });
      await dispatch(logoutUser()).unwrap();
    } catch (error) {
      logger.error('runLogout failed', {
        component: 'hooks.useAuth',
        action: 'runLogout',
        reason,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    } finally {
      isLogoutInProgress = false;
    }
  }, [dispatch]);

  const checkAuthAndToken = useCallback(async () => {
    // Prevent multiple simultaneous auth checks
    if (isAuthCheckRunning) {
      logger.debug('Auth check already running, skipping', {
        component: 'hooks.useAuth',
        action: 'checkAuthAndToken'
      });
      return;
    }
    
    // Skip auth checks during signup completion to prevent loops
    if (isSignupCompleting) {
      logger.debug('Signup completion in progress, skipping auth check', {
        component: 'hooks.useAuth',
        action: 'checkAuthAndToken'
      });
      return;
    }
    
    // Skip auth checks during OTP verification to prevent token validation
    if (getOTPVerificationFlag()) {
      logger.debug('OTP verification in progress, skipping auth check', {
        component: 'hooks.useAuth',
        action: 'checkAuthAndToken'
      });
      return;
    }
    
    // Skip auth checks during token rotation to prevent clearing tokens
    if (getTokenRotationFlag()) {
      logger.debug('Token rotation in progress, skipping auth check', {
        component: 'hooks.useAuth',
        action: 'checkAuthAndToken'
      });
      return;
    }
    
    // Debounce auth checks to prevent too frequent calls
    const now = Date.now();
    if (now - lastAuthCheckTime < AUTH_CHECK_DEBOUNCE_MS) {
      logger.debug('Auth check debounced, skipping', {
        component: 'hooks.useAuth',
        action: 'checkAuthAndToken',
        timeSinceLastCheck: now - lastAuthCheckTime
      });
      return;
    }
    lastAuthCheckTime = now;
    
    isAuthCheckRunning = true;
    
    try {
      // First check Redux state
      if (isAuthenticated && accessToken) {
        // Get detailed validation result
        const validationResult = getTokenValidationResult(accessToken);
        
        if (!validationResult.isValid) {
          // Check if we have a valid refresh token before logging out
          const refreshToken = await AsyncStorage.getItem('refreshToken');
          if (refreshToken && isTokenValid(refreshToken)) {
            logger.debug('Access token expired but refresh token valid, allowing token rotation', {
              component: 'hooks.useAuth',
              action: 'checkAuthAndToken'
            });
            return; // Don't logout, let token rotation handle it
          }
          
          logger.log('Token validation failed, logging out', {
            component: 'hooks.useAuth',
            action: 'checkAuthAndToken'
          });
          await runLogout('active-token-invalid');
        } else if (!validationResult.hasValidEmail) {
          // Only redirect if we're not already on the signup page and haven't attempted redirect recently
          if (currentRouteName !== 'Signup' && !redirectAttempted.current) {
            logger.log('Token valid but email missing, redirecting to signup', {
              component: 'hooks.useAuth',
              action: 'checkAuthAndToken',
              routeName: currentRouteName
            });
            redirectAttempted.current = true;
            await safeNavigateToSignup('useAuth-redirect-signup');
            // Reset the flag after a delay to allow future redirects if needed
            setTimeout(() => {
              redirectAttempted.current = false;
            }, 2000);
          } else {
            logger.debug('Already on signup page or redirect recently attempted, skipping redirect', {
              component: 'hooks.useAuth',
              action: 'checkAuthAndToken',
              routeName: currentRouteName,
              redirectAttempted: redirectAttempted.current
            });
          }
        }
        return;
      }
      
      // If Redux state is not set, check AsyncStorage and dispatch
      dispatch(checkAuth() as any);
      const storedToken = await AsyncStorage.getItem('accessToken');
      const validationResult = getTokenValidationResult(storedToken);
      
      if (!validationResult.isValid) {
        // Check if we have a valid refresh token before logging out
        const refreshToken = await AsyncStorage.getItem('refreshToken');
        if (refreshToken && isTokenValid(refreshToken)) {
          logger.debug('Stored access token expired but refresh token valid, allowing token rotation', {
            component: 'hooks.useAuth',
            action: 'checkAuthAndToken'
          });
          return; // Don't logout, let token rotation handle it
        }
        
        logger.log('Stored token validation failed, logging out', {
          component: 'hooks.useAuth',
          action: 'checkAuthAndToken'
        });
        await runLogout('stored-token-invalid');
      } else if (!validationResult.hasValidEmail) {
        // Only redirect if we're not already on the signup page and haven't attempted redirect recently
        const currentRouteForStored = getCurrentRouteName();
        if (currentRouteForStored !== 'Signup' && !redirectAttempted.current) {
          logger.log('Stored token valid but email missing, redirecting to signup', {
            component: 'hooks.useAuth',
            action: 'checkAuthAndToken',
            currentRoute: currentRouteForStored
          });
          redirectAttempted.current = true;
          await safeNavigateToSignup('useAuth-stored-token-signup');
          // Reset the flag after a delay to allow future redirects if needed
          setTimeout(() => {
            redirectAttempted.current = false;
          }, 2000);
        } else {
          logger.debug('Already on signup page or redirect recently attempted, skipping redirect', {
            component: 'hooks.useAuth',
            action: 'checkAuthAndToken',
            currentRoute,
            redirectAttempted: redirectAttempted.current
          });
        }
      }
    } catch (error) {
      logger.error('Auth check failed', {
        component: 'hooks.useAuth',
        action: 'checkAuthAndToken',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    } finally {
      isAuthCheckRunning = false;
    }
  }, [dispatch, isAuthenticated, accessToken, currentRouteName, runLogout]);

  useEffect(() => {
    // Skip auth check if we're on signup page to prevent unnecessary checks
    if (currentRouteName === 'Signup') {
      return;
    }
    
    // Skip if OTP verification is in progress
    if (getOTPVerificationFlag()) {
      return;
    }
    
    // Only run auth check once every few seconds to prevent excessive re-renders
    // The debouncing inside checkAuthAndToken will handle rapid calls
    const timer = setTimeout(() => {
      checkAuthAndToken();
    }, 100);
    
    return () => clearTimeout(timer);
  }, [currentRouteName]); // Remove checkAuthAndToken from dependencies to prevent re-render loops

  // Also run initial auth check on mount without dependencies
  useEffect(() => {
    const initialCheck = async () => {
      // Skip initial check if signup is completing
      if (isSignupCompleting) {
        logger.debug('Skipping initial auth check - signup completion in progress', {
          component: 'hooks.useAuth',
          action: 'initialCheck'
        });
        return;
      }
      
      try {
        logger.log('Running initial auth check', {
          component: 'hooks.useAuth',
          action: 'initialCheck'
        });
        await dispatch(checkAuth() as any);
      } catch (error) {
        logger.error('Initial auth check failed', {
          component: 'hooks.useAuth',
          action: 'initialCheck',
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
      }
    };
    
    initialCheck();
  }, []); // Run only once on mount

  // Reset redirect flag when user completes signup (has valid email)
  useEffect(() => {
    if (isAuthenticated && accessToken) {
      const validationResult = getTokenValidationResult(accessToken);
      if (validationResult.hasValidEmail) {
        redirectAttempted.current = false;
        logger.debug('User has valid email, resetting redirect flag', {
          component: 'hooks.useAuth',
          action: 'resetRedirectFlag'
        });
      }
    }
  }, [isAuthenticated, accessToken]);

  // Profile completeness check (customize as needed)
  const profileComplete = Boolean(
    userProfile &&
    userProfile.firstName &&
    userProfile.lastName &&
    userProfile.email &&
    userProfile.dateOfBirth &&
    userProfile.gender &&
    userProfile.countryId &&
    userProfile.stateId &&
    userProfile.cityId
  );

  return {
    isAuthenticated,
    loading,
    profileComplete,
  };
};

export default useAuth;