import { clearAuthTokens } from './auth';
import { safeNavigateToLogin } from './navigationGuard';
import logger from './logger';

let store: any = null;
let isHandlingAuthError = false; // Prevent multiple simultaneous auth error handling

export const setStore = (storeInstance: any) => {
  store = storeInstance;
};

export const handleAuthError = async () => {
  // Prevent multiple simultaneous auth error handling
  if (isHandlingAuthError) {
    logger.debug('Auth error handling already in progress, skipping', {
      component: 'utils.authErrorHandler',
      action: 'handleAuthError',
      isHandlingAuthError: true
    });
    return;
  }
  
  isHandlingAuthError = true;
  logger.log('Authentication error detected, redirecting to login', {
    component: 'utils.authErrorHandler',
    action: 'handleAuthError'
  });
  
  try {
    // Clear all authentication and user data from storage
    await clearAuthTokens();
    
    // Dispatch logout action to clear Redux state if store is available
    if (store) {
      const { logout } = require('../store/slices/authSlice');
      store.dispatch(logout());
    }
    
    // Add a small delay to ensure state is cleared before navigation
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Navigate to login page safely
    await safeNavigateToLogin('auth-error-handler');
  } catch (error) {
    logger.error('Error handling auth error', {
      component: 'utils.authErrorHandler',
      action: 'handleAuthError',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
  } finally {
    // Reset the flag after a delay to prevent immediate re-triggering
    setTimeout(() => {
      isHandlingAuthError = false;
    }, 2000);
  }
};
