// This file is no longer used - navigation is handled by AppNavigator.tsx
// import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import useAuth from '../../src/hooks/useAuth';

export default function AuthLayout() {
  return null;
  /* OLD CODE - No longer used
  const { isAuthenticated, loading, profileComplete } = useAuth();
  const router = useRouter();

  // Auth flow navigation (update check happens in OTP screen now)
  useEffect(() => {
    if (!loading && isAuthenticated && profileComplete) {
      router.replace('/(tabs)');
    }
    // If authenticated but not complete, stay on signup
  }, [isAuthenticated, loading, profileComplete, router]);

  return <Stack screenOptions={{ headerShown: false }} />;
  */
} 