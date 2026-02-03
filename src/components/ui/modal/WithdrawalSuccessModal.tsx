import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import SmFilledButton from '../buttons/SmFilledButton';

interface WithdrawalSuccessModalProps {
  visible: boolean;
  onClose: () => void;
}

const WithdrawalSuccessModal = ({ visible, onClose }: WithdrawalSuccessModalProps) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>Your Withdrawal is Being Processed</Text>
          
          <View style={styles.messageContainer}>
            <Text style={styles.message}>
              You've successfully submitted a withdrawal request.
            </Text>
            <Text style={styles.message}>
              The amount will be credited to your selected bank account within 2-5 business days, depending on your bank's processing time.
            </Text>
          </View>
          
          <SmFilledButton
            title="CLOSE"
            onPress={onClose}
            style={styles.closeButton}
            textStyle={styles.closeButtonText}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 11, 37, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    width: '90%',
    maxWidth: 320,
    backgroundColor: COLORS.modalBackground,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
  },
  title: {
    color: COLORS.titleWhite,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 16,
    textAlign: 'center',
  },
  messageContainer: {
    marginBottom: 24,
  },
  message: {
    color: COLORS.textWhite,
    fontSize: 16,
    textAlign: 'left',
    lineHeight: 22,
    marginBottom: 8,
  },
  closeButton: {
    width: '100%',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
  },
  closeButtonText: {
    color: COLORS.buttonTextWhite,
    fontWeight: '600',
    fontSize: 16,
  },
});

export default WithdrawalSuccessModal; 