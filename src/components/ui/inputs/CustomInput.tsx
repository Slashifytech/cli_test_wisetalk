import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
const capitalizeFirstLetter = (text: string): string => {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
};

interface CustomInputProps {
  label: string;
  value: string;
  style?: any;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'phone-pad' | 'email-address';
  editable?: boolean;
  required?: boolean;
  error?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoCorrect?: boolean;
  maxLength?: number;
}

export default function CustomInput({ 
  label, 
  value, 
  style,
  onChangeText, 
  placeholder = '',
  keyboardType = 'default',
  editable = true,
  required = false,
  error,
  autoCapitalize = 'sentences',
  autoCorrect = true,
  maxLength
}: CustomInputProps) {
  return (
    <View>
      <Text style={styles.label}>
        {capitalizeFirstLetter(label)}
        {required && <Text style={styles.required}> *</Text>}
      </Text>
      <TextInput
        style={[
          styles.input, 
          style, 
          !editable && styles.disabledInput,
          error && styles.errorInput
        ]}
        placeholder={placeholder}
        placeholderTextColor={COLORS.placeholder}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        editable={editable}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        maxLength={maxLength}
      />
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    color: COLORS.textWhite,
    marginTop: 20,
    marginBottom: 8,
    fontSize: 18,
  },
  required: {
    color: COLORS.textWhite,
    fontSize: 18,
  },
  input: {
    backgroundColor: COLORS.inputBackground,
    color: COLORS.textWhite,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    fontSize: 16,
  },
  errorInput: {
    borderColor: '#FF6B6B',
    borderWidth: 1.5,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  disabledInput: {
    opacity: 0.6,
    backgroundColor: '#2A1F4A',
  },
}); 