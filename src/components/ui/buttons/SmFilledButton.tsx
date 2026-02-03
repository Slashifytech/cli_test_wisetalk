import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface SmFilledButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  loadingText?: string;
  style?: any;
  textStyle?: any;
}

export default function SmFilledButton({ 
  title, 
  onPress, 
  disabled = false, 
  loading = false,
  loadingText = 'Loading...',
  style,
  textStyle
}: SmFilledButtonProps) {
  return (
    <TouchableOpacity 
      style={[
        styles.bookButton, 
        style, 
        (disabled || loading) && styles.buttonDisabled
      ]} 
      onPress={onPress}
      disabled={disabled || loading}
    >
      <Text style={[
        styles.bookButtonText, 
        textStyle,
        (disabled || loading) && styles.bookButtonTextDisabled
      ]}>
        {loading ? loadingText : title}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bookButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    minWidth: 120,
    alignItems: 'center',
  },
  bookButtonText: {
    color: COLORS.textWhite,
  },
  bookButtonTextDisabled: {
    color: COLORS.textWhite,
  },
  buttonDisabled: {
    backgroundColor: '#666',
    opacity: 1,
  },
}); 