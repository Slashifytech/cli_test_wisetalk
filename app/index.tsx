// This screen is now handled by AppNavigator
// The navigation logic (auth check, update check) is in AppNavigator.tsx
// This file can be kept as a placeholder or removed
import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { COLORS } from '../src/constants/Colors';

export default function HomeScreen() {
  // This is the home screen for authenticated users
  // Navigation is handled by AppNavigator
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
