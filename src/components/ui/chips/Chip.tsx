import React from 'react';
import { StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface ChipProps {
  label: string;
  style?: ViewStyle | ViewStyle[];
  textStyle?: TextStyle | TextStyle[];
  onPress?: () => void;
}

const Chip: React.FC<ChipProps> = ({ 
  label, 
  style, 
  textStyle, 
  onPress 
}) => {
  return (
    <View style={[styles.chip, style]}>
      <Text style={[styles.chipText, textStyle]}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    backgroundColor: COLORS.chipBackground,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.chipBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 6,
    marginBottom: 6,
  },
  chipText: {
    color: COLORS.buttonTextWhite,
    fontSize: 14,
    fontWeight: '400',
  },
});

export default Chip; 