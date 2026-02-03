import { navigationRef } from '../navigation/navigationRef';
import { logNavigationDebug, logNavigationError } from './logger';

// Global navigation state to prevent multiple simultaneous redirects
let isNavigating = false;
let lastNavigationTime = 0;
const NAVIGATION_COOLDOWN = 1000; // 1 second cooldown between navigations

export const safeNavigateToLogin = async (source: string = 'unknown') => {
  const now = Date.now();
  
  // Prevent multiple simultaneous navigations
  if (isNavigating) {
    logNavigationDebug('Navigation already in progress, skipping', {
      component: 'utils.navigationGuard',
      action: 'safeNavigateToLogin',
      source,
      isNavigating
    });
    return;
  }
  
  // Prevent rapid successive navigations
  if (now - lastNavigationTime < NAVIGATION_COOLDOWN) {
    logNavigationDebug('Navigation cooldown active, skipping', {
      component: 'utils.navigationGuard',
      action: 'safeNavigateToLogin',
      source,
      timeSinceLastNav: now - lastNavigationTime,
      cooldown: NAVIGATION_COOLDOWN
    });
    return;
  }
  
  isNavigating = true;
  lastNavigationTime = now;
  
  try {
    logNavigationDebug('Safe navigation to login', {
      component: 'utils.navigationGuard',
      action: 'safeNavigateToLogin',
      source
    });
    
    // Add a small delay to prevent rapid navigation
    await new Promise(resolve => setTimeout(resolve, 200));
    
    if (navigationRef.isReady()) {
      navigationRef.reset({
        index: 0,
        routes: [{ name: 'Auth' as never, params: { screen: 'Login' } as never }],
      });
    }
    logNavigationDebug('Successfully navigated to login', {
      component: 'utils.navigationGuard',
      action: 'safeNavigateToLogin',
      source
    });
  } catch (error) {
    logNavigationError('Error navigating to login', {
      component: 'utils.navigationGuard',
      action: 'safeNavigateToLogin',
      source,
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
  } finally {
    // Reset navigation flag after a delay
    setTimeout(() => {
      isNavigating = false;
    }, 3000); // Increased delay to prevent rapid navigation
  }
};

export const safeNavigateToSignup = async (source: string = 'unknown') => {
  const now = Date.now();
  
  // Prevent multiple simultaneous navigations
  if (isNavigating) {
    logNavigationDebug('Navigation already in progress, skipping', {
      component: 'utils.navigationGuard',
      action: 'safeNavigateToSignup',
      source,
      isNavigating
    });
    return;
  }
  
  // Prevent rapid successive navigations
  if (now - lastNavigationTime < NAVIGATION_COOLDOWN) {
    logNavigationDebug('Navigation cooldown active, skipping', {
      component: 'utils.navigationGuard',
      action: 'safeNavigateToSignup',
      source,
      timeSinceLastNav: now - lastNavigationTime,
      cooldown: NAVIGATION_COOLDOWN
    });
    return;
  }
  
  isNavigating = true;
  lastNavigationTime = now;
  
  try {
    logNavigationDebug('Safe navigation to signup', {
      component: 'utils.navigationGuard',
      action: 'safeNavigateToSignup',
      source
    });
    
    // Add a small delay to prevent rapid navigation
    await new Promise(resolve => setTimeout(resolve, 200));
    
    if (navigationRef.isReady()) {
      navigationRef.reset({
        index: 0,
        routes: [{ name: 'Auth' as never, params: { screen: 'Signup' } as never }],
      });
    }
    logNavigationDebug('Successfully navigated to signup', {
      component: 'utils.navigationGuard',
      action: 'safeNavigateToSignup',
      source
    });
  } catch (error) {
    logNavigationError('Error navigating to signup', {
      component: 'utils.navigationGuard',
      action: 'safeNavigateToSignup',
      source,
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
  } finally {
    // Reset navigation flag after a delay
    setTimeout(() => {
      isNavigating = false;
    }, 3000); // Increased delay to prevent rapid navigation
  }
};

export const resetNavigationGuard = () => {
  isNavigating = false;
  lastNavigationTime = 0;
  logNavigationDebug('Navigation guard reset', {
    component: 'utils.navigationGuard',
    action: 'resetNavigationGuard'
  });
};
