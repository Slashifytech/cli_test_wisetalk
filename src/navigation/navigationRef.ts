import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

// Store pending navigation actions when app is launching from killed state
type PendingNavigation = {
  name: string;
  params?: any;
  timestamp: number;
};

let pendingNavigations: PendingNavigation[] = [];
let navigationReadyListeners: Array<() => void> = [];

// Check for pending navigations when navigation becomes ready
export function checkPendingNavigations() {
  console.log('🔵 checkPendingNavigations() called', {
    isReady: navigationRef.isReady(),
    pendingCount: pendingNavigations.length
  });
  
  if (navigationRef.isReady() && pendingNavigations.length > 0) {
    const navigations = [...pendingNavigations];
    pendingNavigations = []; // Clear pending navigations
    
    console.log(`✅ Executing ${navigations.length} pending navigations`);
    
    // Execute all pending navigations
    navigations.forEach(({ name, params }, index) => {
      try {
        console.log(`  → Navigating to ${name} (${index + 1}/${navigations.length})`);
        navigationRef.navigate(name as never, params as never);
        console.log(`  ✅ Navigation to ${name} successful`);
      } catch (error) {
        console.error(`  ❌ Error executing pending navigation to ${name}:`, error);
      }
    });
    
    // Notify listeners
    navigationReadyListeners.forEach(listener => listener());
    navigationReadyListeners = [];
  } else {
    console.log('⏸️ No pending navigations or navigation not ready', {
      isReady: navigationRef.isReady(),
      pendingCount: pendingNavigations.length
    });
  }
}

// Wait for navigation to be ready (with timeout)
export async function waitForNavigationReady(timeout: number = 10000): Promise<boolean> {
  if (navigationRef.isReady()) {
    return true;
  }
  
  return new Promise((resolve) => {
    const startTime = Date.now();
    
    const checkReady = () => {
      if (navigationRef.isReady()) {
        resolve(true);
        return;
      }
      
      if (Date.now() - startTime > timeout) {
        console.warn('Navigation ready timeout exceeded');
        resolve(false);
        return;
      }
      
      // Check again after a short delay
      setTimeout(checkReady, 100);
    };
    
    checkReady();
  });
}

export function navigate(name: string, params?: any) {
  console.log('🔵 navigate() called:', { name, params, isReady: navigationRef.isReady() });
  
  if (navigationRef.isReady()) {
    try {
      navigationRef.navigate(name as never, params as never);
      console.log('✅ Navigation executed immediately');
    } catch (error) {
      console.error('❌ Navigation error:', error);
      // Store as pending if navigation fails
      pendingNavigations.push({
        name,
        params,
        timestamp: Date.now()
      });
    }
  } else {
    console.log('⏳ Navigation not ready, storing as pending');
    // Store as pending navigation if not ready
    pendingNavigations.push({
      name,
      params,
      timestamp: Date.now()
    });
    
    // Try to wait for navigation to be ready
    waitForNavigationReady(5000).then((ready) => {
      if (ready) {
        console.log('✅ Navigation ready, checking pending navigations');
        checkPendingNavigations();
      } else {
        console.warn('⚠️ Navigation not ready after timeout');
      }
    });
  }
}

export function goBack() {
  if (navigationRef.isReady()) {
    navigationRef.goBack();
  }
}

export function replace(name: string, params?: any) {
  if (navigationRef.isReady()) {
    navigationRef.replace(name as never, params as never);
  } else {
    // Store as pending navigation if not ready
    pendingNavigations.push({
      name,
      params,
      timestamp: Date.now()
    });
    
    waitForNavigationReady(5000).then((ready) => {
      if (ready) {
        checkPendingNavigations();
      }
    });
  }
}

export function reset(name: string, params?: any) {
  if (navigationRef.isReady()) {
    navigationRef.reset({
      index: 0,
      routes: [{ name: name as never, params: params as never }],
    });
  } else {
    // Store as pending navigation if not ready
    pendingNavigations.push({
      name,
      params,
      timestamp: Date.now()
    });
    
    waitForNavigationReady(5000).then((ready) => {
      if (ready) {
        checkPendingNavigations();
      }
    });
  }
}

