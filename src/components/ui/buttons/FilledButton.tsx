import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, TouchableOpacity, View, ViewStyle } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface FilledButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  loadingText?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export default function FilledButton({ 
  title, 
  onPress, 
  style,
  textStyle,
  disabled = false, 
  loading = false,
  loadingText = 'Loading...' 
}: FilledButtonProps) {
  return (
    <TouchableOpacity 
      style={[styles.buttonContainer, (disabled || loading) && styles.buttonDisabled]} 
      onPress={onPress}
      disabled={disabled || loading}
    >
      <View style={[styles.button, style]}>
        <Text style={[styles.buttonText, textStyle]}>
          {loading ? loadingText : title}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  buttonContainer: {
    overflow: 'hidden',
  },
  button: {
    paddingVertical: 18,
    alignItems: 'center',
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
  },
  buttonText: {
    color: COLORS.buttonTextWhite,
    fontWeight: '500',
    fontSize: 20,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
});