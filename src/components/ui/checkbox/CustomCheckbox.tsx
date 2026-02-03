import { COLORS } from '../../../constants/Colors';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';

export default function CustomCheckbox({
  value,
  onValueChange,
}: {
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.box, value && styles.checked]}
      onPress={() => onValueChange(!value)}
      activeOpacity={0.8}
    >
      {value && <Text style={styles.checkmark}>✔</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  box: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.buttonBackground,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    marginRight: 12,
  },
  checked: {
    borderColor: COLORS.textWhite,
    backgroundColor: COLORS.textWhite,
  },
  checkmark: {
    color: COLORS.background,
    fontSize: 14,
    fontWeight: 'semibold',
  },
});
