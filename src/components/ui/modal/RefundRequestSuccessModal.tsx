import React from 'react';
import {
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface RefundRequestSuccessModalProps {
  visible: boolean;
  onClose: () => void;
}

const RefundRequestSuccessModal: React.FC<RefundRequestSuccessModalProps> = ({
  visible,
  onClose
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity 
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity 
          style={styles.modalContainer}
          activeOpacity={1}
          onPress={(e: any) => e.stopPropagation()}
        >
          <View style={styles.iconContainer}>
            <Text style={styles.checkIcon}>✓</Text>
          </View>
          
          <Text style={styles.title}>Refund Request Submitted</Text>
          
          <Text style={styles.message}>
            Your refund request has been submitted successfully.
          </Text>
          
          <Text style={styles.message}>
            Our team will carefully review the details you've provided.
          </Text>
          
          <View style={styles.nextStepsContainer}>
            <Text style={styles.nextStepsTitle}>What happens next?</Text>
            <Text style={styles.nextStepsText}>
              An admin will evaluate your request and take appropriate action within <Text style={styles.boldText}>2-3 business days</Text>.
            </Text>
            <Text style={styles.nextStepsText}>
              You'll be notified once a decision has been made.
            </Text>
            <Text style={styles.nextStepsText}>
              Thank you for your patience and understanding.
            </Text>
          </View>
          
          <TouchableOpacity
            style={styles.button}
            onPress={onClose}
          >
            <Text style={styles.buttonText}>Got it</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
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
    marginBottom: 8,
  },
  nextStepsContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginTop: 16,
    marginBottom: 24,
    width: '100%',
  },
  nextStepsTitle: {
    fontSize: 16,
    color: '#D4AF37',
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  nextStepsText: {
    fontSize: 14,
    color: COLORS.textValue,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  boldText: {
    fontWeight: 'bold',
    color: COLORS.textWhite,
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

export default RefundRequestSuccessModal; 