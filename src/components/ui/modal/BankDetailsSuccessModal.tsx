import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface BankDetailsSuccessModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function BankDetailsSuccessModal({ 
  visible, 
  onClose 
}: BankDetailsSuccessModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>Success!</Text>
          <Text style={styles.message}>
            Your bank details have been added successfully. You can now proceed with withdrawals.
          </Text>
          
          <TouchableOpacity style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>OK</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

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
    marginBottom: 10,
    textAlign: 'center',
  },
  message: {
    color: COLORS.textWhite,
    fontSize: 16,
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 22,
  },
  button: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  buttonText: {
    color: COLORS.buttonTextWhite,
    fontWeight: '600',
    fontSize: 16,
  },
}); 