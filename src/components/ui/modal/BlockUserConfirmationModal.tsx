import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import FilledButton from '../buttons/FilledButton';

interface BlockUserConfirmationModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  userName?: string;
  loading?: boolean;
}

const BlockUserConfirmationModal = ({ visible, onClose, onConfirm, userName, loading = false }: BlockUserConfirmationModalProps) => {
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <Text style={styles.title}>
            Are you sure you want to block this user?
          </Text>
          
          <Text style={styles.description}>
            They won't be able to message you, view your profile, or connect with you anymore.
          </Text>
          
          <Text style={styles.subDescription}>
            You can unblock them anytime from your blocked users list.
          </Text>

          <FilledButton
            title={loading ? "Blocking..." : "Yes, Block this User"}
            onPress={onConfirm}
            style={[styles.confirmButton, loading && styles.disabledButton]}
            textStyle={styles.confirmButtonText}
            disabled={loading}
          />

          <TouchableOpacity onPress={onClose} style={styles.cancelButton} disabled={loading}>
            <Text style={[styles.cancelButtonText, loading && styles.disabledText]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalContainer: {
    backgroundColor: COLORS.modalBackground,
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
  },
  title: {
    color: COLORS.textWhite,
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 26,
  },
  description: {
    color: COLORS.supportText,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 20,
  },
  subDescription: {
    color: COLORS.supportText,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 20,
  },
  confirmButton: {
    width: '100%',
    marginBottom: 16,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 24,
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '500',
  },
  cancelButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  cancelButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  disabledButton: {
    opacity: 0.6,
  },
  disabledText: {
    opacity: 0.6,
  },
});

export default BlockUserConfirmationModal; 