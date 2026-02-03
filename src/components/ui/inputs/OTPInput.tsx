import React, { useRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface OTPInputProps {
  otp: string[];
  onOtpChange: (value: string, index: number) => void;
  onKeyPress?: (key: string, index: number) => void;
}

export default function OTPInput({ 
  otp, 
  onOtpChange, 
  onKeyPress 
}: OTPInputProps) {
  const inputRefs = useRef<TextInput[]>([]);

  const handleOtpChange = (value: string, index: number) => {
    onOtpChange(value, index);

    // Auto-focus next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (key: string, index: number) => {
    if (onKeyPress) {
      onKeyPress(key, index);
    }
    
    // Default behavior: focus previous input on backspace
    if (key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <View style={styles.otpContainer}>
      {otp.map((digit, index) => (
        <TextInput
          key={index}
          ref={(ref) => {
            if (ref) inputRefs.current[index] = ref;
          }}
          style={styles.otpInput}
          value={digit}
          onChangeText={(value) => handleOtpChange(value, index)}
          onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, index)}
          keyboardType="number-pad"
          maxLength={1}
          textAlign="center"
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
    marginTop: 20,
  },
  otpInput: {
    width: 55,
    height: 55,
    backgroundColor: COLORS.inputBackground,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.textWhite,
    fontSize: 20,
    fontWeight: '600',
  },
}); 