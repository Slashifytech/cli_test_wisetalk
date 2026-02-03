import React, { useEffect, useState } from 'react';
import { Image, ScrollView, StyleProp, StyleSheet, Text, TextStyle, TouchableOpacity, View, ViewStyle } from 'react-native';
import { BackImage } from '../../../assets/icons';
import { COLORS } from '../../../constants/Colors';

interface TimeDropdownProps {
  placeholder: string;
  selectedValue: string;
  onValueChange: (value: string) => void;
  options: string[];
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  disabled?: boolean;
  resetKey?: number; // Add this prop to force reset of internal state
}

const TimeDropdown: React.FC<TimeDropdownProps> = ({
  placeholder,
  selectedValue,
  onValueChange,
  options,
  style,
  textStyle,
  disabled = false,
  resetKey = 0
}) => {
  const [isOpen, setIsOpen] = useState(false);

  // Reset dropdown state when resetKey changes
  useEffect(() => {
    setIsOpen(false);
  }, [resetKey]);

  const handleSelect = (value: string) => {
    if (disabled) return;
    onValueChange(value);
    setIsOpen(false);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.selector, 
          style,
          disabled && styles.disabledSelector
        ]}
        onPress={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
      >
        <Text style={[styles.selectedText, !selectedValue && styles.placeholder, textStyle]}>
          {selectedValue || placeholder}
        </Text>
        <Image source={BackImage} style={[styles.arrow, isOpen && styles.arrowUp]} tintColor={COLORS.buttonBackground} />
      </TouchableOpacity>

      {isOpen && (
        <View style={styles.dropdown}>
          <ScrollView 
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled={true}
          >
            {options.map((item) => (
              <TouchableOpacity
                key={item}
                style={[
                  styles.option,
                  item === options[options.length - 1] && styles.lastOption
                ]}
                onPress={() => handleSelect(item)}
              >
                <Text style={styles.optionText}>{item}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  selector: {
    backgroundColor: '#130B34',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    maxHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  disabledSelector: {
    backgroundColor: '#130B34',
    opacity: 0.5,
    borderColor: COLORS.supportText,
  },
  selectedText: {
    color: COLORS.titleWhite,
    fontSize: 14,
    fontWeight: '400',
  },
  placeholder: {
    color: COLORS.supportText,
    fontWeight: '300',
  },
  arrow: {
    color: COLORS.supportText,
    height: 16,
    width: 10,  
    transform: [{ rotate: '-90deg' }],
  },
  arrowUp: {
    transform: [{ rotate: '90deg' }],
  },
  dropdown: {
    backgroundColor: '#130B34',
    borderRadius: 8,
    marginTop: 8,
    maxHeight: 180,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  scrollView: {
    flexGrow: 0,
  },
  scrollContent: {
    flexGrow: 0,
  },
  option: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  lastOption: {
    borderBottomWidth: 0,
  },
  optionText: {
    color: COLORS.titleWhite,
    fontSize: 14,
    fontWeight: '400',
  },
});

export default TimeDropdown; 