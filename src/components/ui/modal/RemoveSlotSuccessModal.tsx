import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface RemoveSlotSuccessModalProps {
  visible: boolean;
  onAddNewSlot: () => void;
  onCancelSession: () => void;
  onClose: () => void;
}

const RemoveSlotSuccessModal: React.FC<RemoveSlotSuccessModalProps> = ({
  visible,
  onAddNewSlot,
  onCancelSession,
  onClose,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <Text style={styles.title}>Time Slot Removed Successfully</Text>
          <Text style={styles.description}>
            Your selected time slot has been removed. Any sessions already booked in that slot remain
            active. You’ll still need to attend or cancel them manually.
          </Text>

          <TouchableOpacity style={styles.primaryButton} onPress={onAddNewSlot}>
            <Text style={styles.primaryButtonText}>Add New Slot</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryButton} onPress={onCancelSession}>
            <Text style={styles.secondaryButtonText}>Cancel Session</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.plainButton} onPress={onClose}>
            <Text style={styles.plainButtonText}>Got it</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 11, 37, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: 320,
    backgroundColor: '#170E3B',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 16,
  },
  title: {
    color: COLORS.titleWhite,
    fontSize: 20,
    fontWeight: '500',
    textAlign: 'center',
  },
  description: {
    color: COLORS.titleWhite,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  primaryButton: {
    width: '100%',
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  secondaryButton: {
    width: '100%',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.buttonBackground,
  },
  secondaryButtonText: {
    color: COLORS.textValue,
    fontSize: 16,
    fontWeight: '500',
  },
  plainButton: {
    marginTop: 8,
    alignItems: 'center',
  },
  plainButtonText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '500',
  },
});

export default RemoveSlotSuccessModal;


