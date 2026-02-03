import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface BugSuccessModalProps {
  visible: boolean;
  bugId: string;
  onClose: () => void;
}

const BugSuccessModal: React.FC<BugSuccessModalProps> = ({
  visible,
  bugId,
  onClose
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <View style={styles.iconContainer}>
            <Text style={styles.checkIcon}>✓</Text>
          </View>
          
          <Text style={styles.title}>Bug Report Submitted!</Text>
          
          <Text style={styles.message}>
            Your bug report has been submitted successfully. Our development team will review your report and work on fixing the issue.
          </Text>
          
          <View style={styles.bugInfoContainer}>
            <Text style={styles.bugLabel}>Bug Report ID:</Text>
            <Text style={styles.bugId}>#{bugId}</Text>
          </View>
          
          <TouchableOpacity
            style={styles.button}
            onPress={onClose}
          >
            <Text style={styles.buttonText}>OK</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalContainer: {
    backgroundColor: '#170E3B',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 30,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  checkIcon: {
    fontSize: 32,
    color: COLORS.textWhite,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textWhite,
    textAlign: 'center',
    marginBottom: 12,
  },
  message: {
    fontSize: 16,
    color: COLORS.textValue,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 20,
  },
  bugInfoContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bugLabel: {
    fontSize: 14,
    color: COLORS.supportText,
    fontWeight: '500',
  },
  bugId: {
    fontSize: 16,
    color: COLORS.textWhite,
    fontWeight: '600',
  },
  button: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 40,
    minWidth: 120,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textWhite,
    textAlign: 'center',
  },
});

export default BugSuccessModal; 