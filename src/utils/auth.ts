import AsyncStorage from '@react-native-async-storage/async-storage';
import { Credentials } from '../interfaces/slices.interface';
import isTokenValid, { getTokenPayload, getTokenValidationResult, isTokenExpiringSoon } from './jwt';
import logger from './logger';

// Global flag to prevent token rotation during OTP verification
let isVerifyingOTP = false;

// Global flag to prevent auth checks during token rotation
let isRotatingToken = false;

// Token management state
let tokenRefreshTimer: NodeJS.Timeout | null = null;
let isRefreshingToken = false;
let rotationRetryCount = 0;
const MAX_ROTATION_RETRIES = 3;

export const setOTPVerificationFlag = (value: boolean) => {
  isVerifyingOTP = value;
  // Only log when setting to true (start of OTP verification)
  if (value) {
    logger.log('OTP verification started', {
      component: 'utils.auth',
      action: 'setOTPVerificationFlag',
      value: true
    });
  }
};

export const getOTPVerificationFlag = () => {
  return isVerifyingOTP;
};

export const setTokenRotationFlag = (value: boolean) => {
  isRotatingToken = value;
  // Only log when setting to true (start of token rotation)
  if (value) {
    logger.log('Token rotation started', {
      component: 'utils.auth',
      action: 'setTokenRotationFlag',
      value: true
    });
  }
};

export const getTokenRotationFlag = () => {
  return isRotatingToken;
};

export const checkAuthTokens = async (): Promise<{
  isAuthenticated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  accessTokenValid: boolean;
  refreshTokenValid: boolean;
  needsEmailCompletion: boolean;
}> => {
  try {
    // Skip auth check if token rotation is in progress
    if (isRotatingToken) {
      logger.debug('Token rotation in progress, skipping auth check', {
        component: 'utils.auth',
        action: 'checkAuthTokens',
        isRotatingToken: true
      });
      // Return the actual tokens during rotation instead of null values
      const accessToken = await AsyncStorage.getItem('accessToken');
      const refreshToken = await AsyncStorage.getItem('refreshToken');
      return { 
        isAuthenticated: true, // Assume authenticated during rotation
        accessToken, 
        refreshToken,
        accessTokenValid: false, // Access token is expired, that's why we're rotating
        refreshTokenValid: refreshToken ? isTokenValid(refreshToken) : false,
        needsEmailCompletion: false
      };
    }

    const accessToken = await AsyncStorage.getItem('accessToken');
    const refreshToken = await AsyncStorage.getItem('refreshToken');
    
    if (!accessToken || !refreshToken) {
      return { 
        isAuthenticated: false, 
        accessToken: null, 
        refreshToken: null,
        accessTokenValid: false,
        refreshTokenValid: false,
        needsEmailCompletion: false
      };
    }

    const accessTokenValidation = getTokenValidationResult(accessToken);
    const refreshTokenValid = isTokenValid(refreshToken);

    logger.debug('Token status check', {
      component: 'utils.auth',
      action: 'checkAuthTokens',
      hasAccessToken: !!accessToken,
      hasRefreshToken: !!refreshToken,
      accessTokenValid: accessTokenValidation.isValid,
      refreshTokenValid,
      hasValidEmail: accessTokenValidation.hasValidEmail,
      needsEmailCompletion: accessTokenValidation.isValid && !accessTokenValidation.hasValidEmail
    });

    // Determine if user needs to complete email
    const needsEmailCompletion = accessTokenValidation.isValid && !accessTokenValidation.hasValidEmail;

    return {
      isAuthenticated: accessTokenValidation.isValid || refreshTokenValid,
      accessToken,
      refreshToken,
      accessTokenValid: accessTokenValidation.isValid,
      refreshTokenValid,
      needsEmailCompletion
    };
  } catch (error) {
    logger.error('Error checking auth tokens', {
      component: 'utils.auth',
      action: 'checkAuthTokens',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return { 
      isAuthenticated: false, 
      accessToken: null, 
      refreshToken: null,
      accessTokenValid: false,
      refreshTokenValid: false,
      needsEmailCompletion: false
    };
  }
};

export const storeAuthTokens = async (credentials: Credentials): Promise<void> => {
  try {
    logger.log('storeAuthTokens called', {
      component: 'utils.auth',
      action: 'storeAuthTokens',
      accessTokenLength: credentials.accessToken?.length || 0,
      refreshTokenLength: credentials.refreshToken?.length || 0
    });
    
    // Decode token to log userId for debugging
    let tokenUserId: number | null = null;
    try {
      const tokenPayload = getTokenPayload(credentials.accessToken);
      tokenUserId = tokenPayload?.id || tokenPayload?.userId || null;
      logger.log('Token userId decoded', {
        component: 'utils.auth',
        action: 'storeAuthTokens',
        tokenUserId
      });
    } catch (error) {
      logger.warn('Could not decode token userId', {
        component: 'utils.auth',
        action: 'storeAuthTokens'
      });
    }
    
    // Write tokens to AsyncStorage
    await AsyncStorage.setItem('accessToken', credentials.accessToken);
    await AsyncStorage.setItem('refreshToken', credentials.refreshToken);
    
    // Refresh TokenManager cache AFTER writing to AsyncStorage (no Redux dispatch)
    try {
      const { tokenManager } = await import('../services/tokenManager.service');
      tokenManager.clearCache();
      await tokenManager.refreshCache();
      logger.log('TokenManager cache refreshed after storing tokens', {
        component: 'utils.auth',
        action: 'storeAuthTokens',
        tokenUserId
      });
    } catch (error) {
      logger.warn('Could not refresh TokenManager cache after storing tokens', {
        component: 'utils.auth',
        action: 'storeAuthTokens',
        error: error instanceof Error ? error.message : String(error)
      });
    }
    
    // Set up proactive token refresh
    await setupProactiveTokenRefresh();
    
    logger.log('storeAuthTokens completed successfully', {
      component: 'utils.auth',
      action: 'storeAuthTokens',
      tokenUserId
    });
  } catch (error) {
    logger.error('storeAuthTokens failed', {
      component: 'utils.auth',
      action: 'storeAuthTokens',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    throw new Error('Failed to store authentication tokens');
  }
};

export const clearAuthTokens = async (): Promise<void> => {
  try {
    // console.log('🚨 clearAuthTokens called - Stack trace:', new Error().stack);
    
    // Clear the proactive refresh timer
    if (tokenRefreshTimer) {
      clearTimeout(tokenRefreshTimer);
      tokenRefreshTimer = null;
    }
    
    // Clear authentication tokens
    await AsyncStorage.removeItem('accessToken');
    await AsyncStorage.removeItem('refreshToken');
    
    // Clear user-related data
    await AsyncStorage.removeItem('userData');
    await AsyncStorage.removeItem('contactNumber');
    await AsyncStorage.removeItem('otpMethod');
    
    // Clear any other session-related data
    await AsyncStorage.removeItem('lastTokenRotation');
    await AsyncStorage.removeItem('lastReloadTime');
    
    logger.log('All authentication and user data cleared from AsyncStorage', {
      component: 'utils.auth',
      action: 'clearAuthTokens'
    });
  } catch (error) {
    logger.error('Error clearing authentication tokens', {
      component: 'utils.auth',
      action: 'clearAuthTokens',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    throw new Error('Failed to clear authentication tokens');
  }
};

// Proactive token refresh setup
export const setupProactiveTokenRefresh = async (): Promise<void> => {
  try {
    const accessToken = await AsyncStorage.getItem('accessToken');
    if (!accessToken) return;

    // Clear existing timer
    if (tokenRefreshTimer) {
      clearTimeout(tokenRefreshTimer);
    }

    // Check if token is expiring soon (within 5 minutes)
    if (isTokenExpiringSoon(accessToken, 5)) {
      logger.warn('Access token expiring soon, scheduling immediate refresh', {
        component: 'utils.auth',
        action: 'setupProactiveTokenRefresh'
      });
      // Schedule refresh in 30 seconds
      tokenRefreshTimer = setTimeout(() => {
        handleProactiveTokenRefresh();
      }, 30000);
    } else {
      // Calculate time until token expires (minus 5 minutes buffer)
      const payload = getTokenPayload(accessToken);
      if (payload?.exp) {
        const now = Date.now() / 1000;
        const timeUntilExpiry = (payload.exp - now - 300) * 1000; // 5 minutes buffer
        
        if (timeUntilExpiry > 0) {
          logger.log('Scheduling token refresh', {
            component: 'utils.auth',
            action: 'setupProactiveTokenRefresh',
            secondsUntilRefresh: Math.round(timeUntilExpiry / 1000)
          });
          tokenRefreshTimer = setTimeout(() => {
            handleProactiveTokenRefresh();
          }, timeUntilExpiry);
        }
      }
    }
  } catch (error) {
    logger.error('Error setting up proactive token refresh', {
      component: 'utils.auth',
      action: 'setupProactiveTokenRefresh',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
  }
};

// Handle proactive token refresh
const handleProactiveTokenRefresh = async (): Promise<void> => {
  if (isRefreshingToken || isVerifyingOTP) {
    logger.debug('Token refresh already in progress or OTP verification active', {
      component: 'utils.auth',
      action: 'handleProactiveTokenRefresh',
      isRefreshingToken,
      isVerifyingOTP
    });
    return;
  }

  try {
    isRefreshingToken = true;
    logger.log('Starting proactive token refresh', {
      component: 'utils.auth',
      action: 'handleProactiveTokenRefresh'
    });

    const refreshToken = await AsyncStorage.getItem('refreshToken');
    if (!refreshToken) {
      logger.error('No refresh token found for proactive refresh', {
        component: 'utils.auth',
        action: 'handleProactiveTokenRefresh',
        hasRefreshToken: false
      });
      return;
    }

    if (!isTokenValid(refreshToken)) {
      logger.error('Refresh token is invalid, cannot refresh', {
        component: 'utils.auth',
        action: 'handleProactiveTokenRefresh',
        hasRefreshToken: true,
        isValid: false
      });
      return;
    }

    // Also check if the new access token will have a valid email
    // We'll validate this after getting the new token

    // Import here to avoid circular dependencies
    const { AuthService } = await import('../services/auth.service');
    const client = await import('../config/apollo');
    
    const authService = new AuthService(client.default);
    const tokenData = await authService.rotateToken(refreshToken);

    logger.debug('Token rotation response received', {
      component: 'utils.auth',
      action: 'handleProactiveTokenRefresh',
      hasAccessToken: !!tokenData.rotateToken?.accessToken,
      hasRefreshToken: !!tokenData.rotateToken?.refreshToken
    });

    if (tokenData?.rotateToken) {
      // Validate the new access token
      const validationResult = getTokenValidationResult(tokenData.rotateToken.accessToken);
      
      if (!validationResult.isValid) {
        logger.error('New access token is invalid, cannot proceed', {
          component: 'utils.auth',
          action: 'handleProactiveTokenRefresh',
          isValid: false
        });
        return;
      } else if (!validationResult.hasValidEmail) {
        logger.warn('New access token valid but missing email, user needs to complete signup', {
          component: 'utils.auth',
          action: 'handleProactiveTokenRefresh',
          isValid: true,
          hasValidEmail: false
        });
        // Store the token but user will be redirected to signup by useAuth hook
      }
      
      logger.log('Proactive token refresh successful', {
        component: 'utils.auth',
        action: 'handleProactiveTokenRefresh'
      });
      
      // Update tokens using token manager (handles both AsyncStorage and Redux)
      const { tokenManager } = await import('../services/tokenManager.service');
      await tokenManager.updateTokens(
        tokenData.rotateToken.accessToken,
        tokenData.rotateToken.refreshToken
      );
      
      // Reset retry count on successful rotation
      rotationRetryCount = 0;
      
      // Set up next proactive refresh
      await setupProactiveTokenRefresh();
    } else {
      logger.error('Proactive token refresh failed', {
        component: 'utils.auth',
        action: 'handleProactiveTokenRefresh',
        hasTokenData: false
      });
    }
  } catch (error) {
    logger.error('Error during proactive token refresh', {
      component: 'utils.auth',
      action: 'handleProactiveTokenRefresh',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    
    // Increment retry count and attempt retry if under limit
    rotationRetryCount++;
    if (rotationRetryCount < MAX_ROTATION_RETRIES) {
      logger.log('Retrying token rotation', {
        component: 'utils.auth',
        action: 'handleProactiveTokenRefresh',
        attempt: rotationRetryCount,
        maxRetries: MAX_ROTATION_RETRIES
      });
      // Wait a bit before retrying
      setTimeout(() => {
        handleProactiveTokenRefresh();
      }, 2000 * rotationRetryCount); // Exponential backoff
    } else {
      logger.error('Max retry attempts reached, giving up on token rotation', {
        component: 'utils.auth',
        action: 'handleProactiveTokenRefresh',
        maxRetries: MAX_ROTATION_RETRIES
      });
      rotationRetryCount = 0; // Reset for future attempts
    }
  } finally {
    isRefreshingToken = false;
  }
};

// Force token refresh (for manual calls)
export const forceTokenRefresh = async (): Promise<boolean> => {
  try {
    logger.log('Force token refresh requested', {
      component: 'utils.auth',
      action: 'forceTokenRefresh'
    });
    await handleProactiveTokenRefresh();
    return true;
  } catch (error) {
    logger.error('Force token refresh failed', {
      component: 'utils.auth',
      action: 'forceTokenRefresh',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
};

// Get current token status
export const getTokenStatus = async () => {
  const tokens = await checkAuthTokens();
  const accessPayload = tokens.accessToken ? getTokenPayload(tokens.accessToken) : null;
  const refreshPayload = tokens.refreshToken ? getTokenPayload(tokens.refreshToken) : null;
  
  return {
    ...tokens,
    accessTokenExpiry: accessPayload?.exp ? new Date(accessPayload.exp * 1000) : null,
    refreshTokenExpiry: refreshPayload?.exp ? new Date(refreshPayload.exp * 1000) : null,
    isRefreshingToken,
    isVerifyingOTP
  };
};

// Comprehensive logout function
export const performCompleteLogout = async (): Promise<void> => {
  try {
    logger.log('Starting comprehensive logout', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    
    // 1. Clear all Redux states FIRST (before clearing AsyncStorage)
    // This prevents components from reading stale data from Redux after AsyncStorage is cleared
    logger.debug('Clearing all Redux states (before AsyncStorage)', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    try {
      const store = await import('../store/store');
      
      // Import all clear/reset actions from all slices
      const { logout: logoutAction } = await import('../store/slices/authSlice');
      const { clearUserData } = await import('../store/slices/userSlice');
      const { resetBooking } = await import('../store/slices/bookingSlice');
      const { clearNotifications } = await import('../store/slices/notificationSlice');
      const { clearMessages, clearSelectedChat } = await import('../store/slices/chatSlice');
      const { clearChatLists } = await import('../store/slices/chatListSlice');
      const { clearSessions } = await import('../store/slices/sessionsSlice');
      const { clearSessionData } = await import('../store/slices/sessionSlice');
      const { clearWithdrawalData } = await import('../store/slices/withdrawalSlice');
      const { clearReconnectionState } = await import('../store/slices/reconnectionSlice');
      const { clearMediaStates } = await import('../store/slices/mediaSlice');
      const { clearAvailabilities } = await import('../store/slices/availabilitySlice');
      
      // Dispatch all reset actions in sequence - CRITICAL: All must be dispatched
      logger.debug('Dispatching Redux clear actions', {
        component: 'utils.auth',
        action: 'performCompleteLogout',
        sliceCount: 12
      });
      
      store.default.dispatch(logoutAction());
      store.default.dispatch(clearUserData());
      store.default.dispatch(resetBooking());
      store.default.dispatch(clearNotifications());
      store.default.dispatch(clearMessages());
      store.default.dispatch(clearSelectedChat());
      store.default.dispatch(clearChatLists());
      store.default.dispatch(clearSessions());
      store.default.dispatch(clearSessionData());
      store.default.dispatch(clearWithdrawalData());
      store.default.dispatch(clearReconnectionState());
      store.default.dispatch(clearMediaStates());
      store.default.dispatch(clearAvailabilities());
      
      // Force a synchronous state check to ensure user data is cleared
      const currentState = store.default.getState();
      const userState = currentState.user;
      if (userState && (userState.firstName || userState.userId)) {
        logger.warn('User state still contains data after clear, forcing reset', {
          component: 'utils.auth',
          action: 'performCompleteLogout',
          hasFirstName: !!userState.firstName,
          hasUserId: !!userState.userId
        });
        // Force clear again
        store.default.dispatch(clearUserData());
      }
      
      logger.log('All Redux states cleared successfully', {
        component: 'utils.auth',
        action: 'performCompleteLogout',
        slicesCleared: 12
      });
    } catch (error) {
      logger.error('Failed to clear Redux states', {
        component: 'utils.auth',
        action: 'performCompleteLogout',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      // Don't throw - continue with logout even if Redux clearing fails
      // But log it as an error since this is critical
    }
    
    // 2. Clear TokenManager cache FIRST (before clearing AsyncStorage)
    // This prevents stale tokens from being returned after logout
    logger.debug('Clearing TokenManager cache', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    try {
      const { tokenManager } = await import('../services/tokenManager.service');
      const { tokenInitializer } = await import('../services/tokenInitializer.service');
      
      // Clear TokenManager cache
      await tokenManager.clearTokens();
      logger.log('TokenManager cache cleared', {
        component: 'utils.auth',
        action: 'performCompleteLogout'
      });
      
      // Reset token initializer state
      tokenInitializer.reset();
      logger.log('TokenInitializer reset', {
        component: 'utils.auth',
        action: 'performCompleteLogout'
      });
    } catch (error) {
      logger.warn('Could not clear TokenManager cache', {
        component: 'utils.auth',
        action: 'performCompleteLogout',
        error: error instanceof Error ? error.message : String(error)
      });
    }
    
    // 3. Clear all AsyncStorage - comprehensive clearing
    logger.debug('Clearing all AsyncStorage', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    
    // First, explicitly clear known keys as a safety measure
    const knownKeys = [
      'accessToken',
      'refreshToken',
      'userData',
      'contactNumber',
      'otpMethod',
      'lastTokenRotation',
      'lastReloadTime',
      'fcmToken',
      'fcmTokenRegistered',
      'deviceId'
    ];
    
    logger.debug('Explicitly removing known AsyncStorage keys', {
      component: 'utils.auth',
      action: 'performCompleteLogout',
      keyCount: knownKeys.length,
      keys: knownKeys
    });
    
    // Remove known keys in parallel for efficiency
    await Promise.all(
      knownKeys.map(key => 
        AsyncStorage.removeItem(key).catch(err => {
          logger.debug(`Could not remove key ${key}`, {
            component: 'utils.auth',
            action: 'performCompleteLogout',
            key,
            error: err instanceof Error ? err.message : String(err)
          });
        })
      )
    );
    
    // Then clear ALL AsyncStorage (this is the main clearing mechanism)
    await AsyncStorage.clear();
    
    // Verify that AsyncStorage is actually cleared
    const verificationKeys = ['accessToken', 'refreshToken', 'userData'];
    const remainingKeys = await Promise.all(
      verificationKeys.map(async key => {
        const value = await AsyncStorage.getItem(key);
        return value ? key : null;
      })
    );
    const stillPresent = remainingKeys.filter(Boolean);
    
    if (stillPresent.length > 0) {
      logger.warn('Some keys still present in AsyncStorage after clear', {
        component: 'utils.auth',
        action: 'performCompleteLogout',
        remainingKeys: stillPresent
      });
      // Try to remove them again
      await Promise.all(
        stillPresent
          .filter((key): key is string => key !== null)
          .map(key => AsyncStorage.removeItem(key))
      );
    }
    
    logger.log('AsyncStorage cleared and verified', {
      component: 'utils.auth',
      action: 'performCompleteLogout',
      keysExplicitlyRemoved: knownKeys.length,
      verificationPassed: stillPresent.length === 0
    });
    
    // 2. Unregister Firebase FCM token
    logger.debug('Unregistering Firebase FCM token', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    try {
      const messaging = await import('@react-native-firebase/messaging');
      await messaging.default().deleteToken();
      logger.log('Firebase FCM token unregistered', {
        component: 'utils.auth',
        action: 'performCompleteLogout'
      });
      
      // Also disable messaging to prevent any new notifications
      await messaging.default().setAutoInitEnabled(false);
      logger.log('Firebase messaging disabled', {
        component: 'utils.auth',
        action: 'performCompleteLogout'
      });
    } catch (error) {
      logger.warn('Could not unregister FCM token', {
        component: 'utils.auth',
        action: 'performCompleteLogout',
        error: error instanceof Error ? error.message : String(error)
      });
    }
    
    // 4. Clear socket connections
    logger.debug('Clearing socket connections', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    try {
      const { chatSocketService } = await import('../socketService');
      await chatSocketService.disconnect();
      logger.log('Socket connections cleared', {
        component: 'utils.auth',
        action: 'performCompleteLogout'
      });
    } catch (error) {
      logger.warn('Could not clear socket connections', {
        component: 'utils.auth',
        action: 'performCompleteLogout',
        error: error instanceof Error ? error.message : String(error)
      });
    }
    
    // 5. Clear notification store state
    logger.debug('Clearing notification store state', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    try {
      const { useNotificationStore } = await import('../hooks/useNotificationStore');
      // Note: This is a hook, so we can't call it directly here
      // The notification state is already cleared via Redux dispatch above
      logger.log('Notification store state cleared', {
        component: 'utils.auth',
        action: 'performCompleteLogout'
      });
    } catch (error) {
      logger.warn('Could not clear notification store state', {
        component: 'utils.auth',
        action: 'performCompleteLogout',
        error: error instanceof Error ? error.message : String(error)
      });
    }
    
    // 6. Clear Apollo cache
    logger.debug('Clearing Apollo cache', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    try {
      const client = await import('../config/apollo');
      await client.default.clearStore();
      logger.log('Apollo cache cleared', {
        component: 'utils.auth',
        action: 'performCompleteLogout'
      });
    } catch (error) {
      logger.warn('Could not clear Apollo cache', {
        component: 'utils.auth',
        action: 'performCompleteLogout',
        error: error instanceof Error ? error.message : String(error)
      });
    }
    
    // 7. Clear any timers
    logger.debug('Clearing timers', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    if (tokenRefreshTimer) {
      clearTimeout(tokenRefreshTimer);
      tokenRefreshTimer = null;
    }
    logger.log('Timers cleared', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    
    // 8. Reset flags
    logger.debug('Resetting flags', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    isVerifyingOTP = false;
    isRefreshingToken = false;
    rotationRetryCount = 0;
    logger.log('Flags reset', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    
    logger.log('Comprehensive logout completed successfully', {
      component: 'utils.auth',
      action: 'performCompleteLogout'
    });
    
  } catch (error) {
    logger.error('Error during comprehensive logout', {
      component: 'utils.auth',
      action: 'performCompleteLogout',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    throw new Error('Failed to perform complete logout');
  }
};

const defaultExport = {
  name: 'authUtils',
};

export default defaultExport;

