import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, TouchableOpacity, ViewStyle } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface OutlinedButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  loadingText?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export default function OutlinedButton({ 
  title, 
  onPress, 
  style,
  textStyle,
  disabled = false, 
  loading = false,
  loadingText = 'Loading...' 
}: OutlinedButtonProps) {
  return (
    <TouchableOpacity 
      style={[styles.buttonOutline, style, (disabled || loading) && styles.buttonDisabled]} 
      onPress={onPress}
      disabled={disabled || loading}
    >
      <Text style={[styles.buttonOutlineText, textStyle]}>
        {loading ? loadingText : title}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  buttonOutline: {
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
  },
  buttonOutlineText: {
    color: COLORS.buttonTextWhite,
    fontWeight: '500',
    fontSize: 20,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
}); 