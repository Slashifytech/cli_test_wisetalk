import React, { useState } from 'react';
import { Animated, Dimensions, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import FilledButton from '../buttons/FilledButton';

interface ReportUserModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  userName?: string;
  loading?: boolean;
}

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const CUSTOM_REASON_CHAR_LIMIT = 500;

const reportReasons = [
  'Inappropriate or offensive messages',
  'Spam or unwanted promotion',
  'Harassment or bullying',
  'Too many unsolicited messages',
  'Personal safety concerns',
  'Not relevant to my query',
  'Unprofessional behavior',
  'Already resolved - no need to chat further',
  'Trying to contact outside the platform',
  'Other'
];

const ReportUserModal = ({ visible, onClose, onSubmit, userName, loading = false }: ReportUserModalProps) => {
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [customReason, setCustomReason] = useState<string>('');
  const [customReasonError, setCustomReasonError] = useState<string>('');
  const [slideAnim] = useState(new Animated.Value(SCREEN_HEIGHT));

  React.useEffect(() => {
    if (visible) {
      // Reset form when modal opens
      setSelectedReason('');
      setCustomReason('');
      
      // Slide up animation
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      // Slide down animation
      Animated.timing(slideAnim, {
        toValue: SCREEN_HEIGHT,
        duration: 250,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  const handleSubmit = () => {
    let finalReason = selectedReason;
    
    // If "Other" is selected, use custom reason
    if (selectedReason === 'Other') {
      const trimmed = customReason.trim();
      if (!trimmed) {
        setCustomReasonError('Please provide a reason.');
        return;
      }
      if (trimmed.length > CUSTOM_REASON_CHAR_LIMIT) {
        setCustomReasonError(`Reason must be ${CUSTOM_REASON_CHAR_LIMIT} characters or less.`);
        return;
      }
      finalReason = trimmed;
    }
    
    if (finalReason) {
      onSubmit(finalReason);
    }
  };

  const isSubmitDisabled = !selectedReason || (selectedReason === 'Other' && !customReason.trim()) || loading;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity 
          style={styles.backdrop} 
          activeOpacity={1}
          onPress={onClose}
        />
        <Animated.View 
          style={[
            styles.modalContainer,
            {
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Choose reason to report the user</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView 
            style={styles.content} 
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Report Reasons */}
            <View style={styles.reasonsContainer}>
              {reportReasons.map((reason, index) => (
                <TouchableOpacity
                  key={`${reason}-${index}`}
                  style={styles.reasonItem}
                  onPress={() => setSelectedReason(reason)}
                  disabled={loading}
                  activeOpacity={0.7}
                >
                  <Text style={styles.reasonText}>{reason}</Text>
                  <View style={styles.radioButton}>
                    {selectedReason === reason && <View style={styles.radioButtonInner} />}
                  </View>
                </TouchableOpacity>
              ))}
            </View>

            {/* Custom Reason Input */}
            {selectedReason === 'Other' && (
              <View style={styles.customReasonContainer}>
                <Text style={styles.customReasonTitle}>Write the review</Text>
                <TextInput
                  value={customReason}
                  onChangeText={(value) => {
                    const limited = value.length > CUSTOM_REASON_CHAR_LIMIT
                      ? value.slice(0, CUSTOM_REASON_CHAR_LIMIT)
                      : value;
                    setCustomReason(limited);
                    if (customReasonError && limited.trim().length > 0) {
                      setCustomReasonError('');
                    }
                  }}
                  placeholder="Write Here......"
                  placeholderTextColor={COLORS.placeholder}
                  style={[
                    styles.customReasonInput,
                    customReasonError && styles.errorInput
                  ]}
                  editable={!loading}
                  maxLength={CUSTOM_REASON_CHAR_LIMIT}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
                <View style={styles.helperRow}>
                  <Text style={styles.helperText}>
                    {customReason.length}/{CUSTOM_REASON_CHAR_LIMIT} characters
                  </Text>
                  {customReasonError ? (
                    <Text style={styles.errorText}>{customReasonError}</Text>
                  ) : null}
                </View>
              </View>
            )}
          </ScrollView>

          {/* Submit Button */}
          <View style={styles.buttonContainer}>
            <FilledButton
              title={loading ? "Submitting..." : "Submit"}
              onPress={handleSubmit}
              disabled={isSubmitDisabled}
              loading={loading}
              style={[styles.submitButton, isSubmitDisabled && styles.disabledButton]}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  modalContainer: {
    backgroundColor: '#1C1442',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    minHeight: SCREEN_HEIGHT * 0.6,
    maxHeight: SCREEN_HEIGHT * 0.85,
    paddingTop: 20,
    paddingBottom: 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#5539CC33',
  },
  headerTitle: {
    color: COLORS.textWhite,
    fontSize: 18,
    fontWeight: '500',
    flex: 1,
    marginRight: 20,
  },
  closeButton: {
    padding: 8,
  },
  closeButtonText: {
    color: COLORS.textWhite,
    fontSize: 18,
    fontWeight: '400',
  },
  content: {
    flex: 1,
    paddingHorizontal: 0,
    paddingTop: 5,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  reasonsContainer: {
    paddingHorizontal: 24,
    paddingBottom: 10,
  },
  reasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    paddingHorizontal: 24,
    marginHorizontal: -24,
  },
  reasonText: {
    color: COLORS.textWhite,
    fontSize: 15,
    fontWeight: '400',
    flex: 1,
    lineHeight: 22,
    marginRight: 15,
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.buttonBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioButtonInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.buttonBackground,
  },
  customReasonContainer: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 20,
  },
  customReasonTitle: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 12,
  },
  customReasonInput: {
    backgroundColor: COLORS.inputBackground,
    color: COLORS.textWhite,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  errorInput: {
    borderColor: '#FF6B6B',
    borderWidth: 1.5,
  },
  helperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingHorizontal: 4,
  },
  helperText: {
    color: '#999',
    fontSize: 12,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
  },
  buttonContainer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
    paddingTop: 10,
    backgroundColor: '#1C1442',
    borderTopWidth: 1,
    borderTopColor: '#5539CC33',
  },
  submitButton: {
    borderRadius: 12,
    paddingVertical: 16,
  },
  disabledButton: {
    backgroundColor: `${COLORS.buttonBackground}66`,
    opacity: 0.6,
  },
});

export default ReportUserModal; 