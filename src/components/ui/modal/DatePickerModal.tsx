import React, { useState } from 'react';
import {
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { COLORS } from '../../../constants/Colors';

interface DatePickerModalProps {
  visible: boolean;
  onClose: () => void;
  onDateSelect: (date: Date) => void;
  title: string;
  selectedDate?: Date;
}

const DatePickerModal: React.FC<DatePickerModalProps> = ({
  visible,
  onClose,
  onDateSelect,
  title,
  selectedDate,
}) => {
  const [showDatePicker, setShowDatePicker] = useState(false);

  const handleDateConfirm = (date: Date) => {
    setShowDatePicker(false);
    onDateSelect(date);
    onClose();
  };

  const handleDateCancel = () => {
    setShowDatePicker(false);
  };

  const handleQuickDateSelect = (date: Date) => {
    onDateSelect(date);
    onClose();
  };

  const getQuickDateOptions = () => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const lastWeek = new Date(today);
    lastWeek.setDate(lastWeek.getDate() - 7);
    
    const lastMonth = new Date(today);
    lastMonth.setMonth(lastMonth.getMonth() - 1);

    return [
      { label: 'Today', date: today },
      { label: 'Yesterday', date: yesterday },
      { label: 'Last Week', date: lastWeek },
      { label: 'Last Month', date: lastMonth },
    ];
  };

  const quickOptions = getQuickDateOptions();

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity 
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.optionsContainer}>
            {/* Quick Options */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Quick Options</Text>
                             {quickOptions.map((option, index) => (
                 <TouchableOpacity
                   key={index}
                   style={styles.optionItem}
                   onPress={() => handleQuickDateSelect(option.date)}
                 >
                   <Text style={styles.optionText}>{option.label}</Text>
                   <Text style={styles.optionDate}>
                     {option.date.toLocaleDateString()}
                   </Text>
                 </TouchableOpacity>
               ))}
            </View>

            {/* Custom Date Picker */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Custom Date</Text>
              <TouchableOpacity
                style={styles.customDateButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Text style={styles.customDateButtonText}>
                  {selectedDate ? selectedDate.toLocaleDateString() : 'Select Custom Date'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          <DateTimePickerModal
            isVisible={showDatePicker}
            mode="date"
            onConfirm={handleDateConfirm}
            onCancel={handleDateCancel}
            maximumDate={new Date()}
            textColor={COLORS.textWhite}
            accentColor={COLORS.buttonBackground}
            display="spinner"
            modalStyleIOS={{
              backgroundColor: COLORS.modalBackground,
            }}
            style={{
              backgroundColor: COLORS.modalBackground,
            }}
            customHeaderIOS={() => (
              <View style={{ backgroundColor: COLORS.modalBackground, padding: 16 }}>
                <Text style={{ color: COLORS.textWhite, fontSize: 18, fontWeight: '600' }}>
                  Select Date
                </Text>
              </View>
            )}
          />
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#130B34',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    width: '90%',
    maxWidth: 320,
    maxHeight: '70%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.titleWhite,
  },
  closeButton: {
    padding: 4,
  },
  closeButtonText: {
    fontSize: 18,
    color: COLORS.titleWhite,
    fontWeight: '500',
  },
  optionsContainer: {
    maxHeight: 400,
  },
  section: {
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.titleWhite,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  optionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  optionText: {
    fontSize: 14,
    color: COLORS.titleWhite,
    fontWeight: '400',
  },
  optionDate: {
    fontSize: 12,
    color: COLORS.supportText,
    fontWeight: '400',
  },
  customDateButton: {
    backgroundColor: COLORS.chipBackground,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.chipBorder,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  customDateButtonText: {
    fontSize: 14,
    color: COLORS.textValue,
    fontWeight: '400',
    textAlign: 'center',
  },
});

export default DatePickerModal; 