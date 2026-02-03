import React from 'react';
import { StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface SquareChipProps {
  label: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
  onPress?: () => void;
}

const SquareChip: React.FC<SquareChipProps> = ({ 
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
    backgroundColor: '#AC99FF26',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#AC99FF4D',
    padding: 8,
    marginRight: 6,
    marginBottom: 6,
  },
  chipText: {
    color: COLORS.buttonTextWhite,
    fontSize: 14,
    fontWeight: '400',
  },
});

export default SquareChip; 