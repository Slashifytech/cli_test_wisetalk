import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface NoBankDetailsModalProps {
  visible: boolean;
  onClose: () => void;
  onAddBankDetails: () => void;
}

export default function NoBankDetailsModal({ 
  visible, 
  onClose, 
  onAddBankDetails 
}: NoBankDetailsModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.message}>
            You haven't added a bank account yet. Please add your bank details to continue with the withdrawal.
          </Text>
          
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.addBankButton} onPress={onAddBankDetails}>
              <Text style={styles.addBankButtonText}>Add Bank Details</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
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
    width: '100%',
    maxWidth: 320,
    backgroundColor: COLORS.modalBackground,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
  },
  message: {
    color: COLORS.textWhite,
    fontSize: 16,
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 22,
  },
  buttonContainer: {
    width: '100%',
    gap: 12,
  },
  addBankButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  addBankButtonText: {
    color: COLORS.buttonTextWhite,
    fontWeight: '600',
    fontSize: 16,
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelButtonText: {
    color: COLORS.textWhite,
    fontWeight: '600',
    fontSize: 16,
  },
}); 