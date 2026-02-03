import React from 'react';
import {
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface TicketSuccessModalProps {
  visible: boolean;
  ticketId: string;
  onClose: () => void;
}

const TicketSuccessModal: React.FC<TicketSuccessModalProps> = ({
  visible,
  ticketId,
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
          
          <Text style={styles.title}>Ticket Created Successfully!</Text>
          
          <Text style={styles.message}>
            Your support ticket has been created successfully. Our team will review your query and get back to you soon.
          </Text>
          
          <View style={styles.ticketInfoContainer}>
            <Text style={styles.ticketLabel}>Ticket ID:</Text>
            <Text style={styles.ticketId}>#{ticketId}</Text>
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
  ticketInfoContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ticketLabel: {
    fontSize: 14,
    color: COLORS.supportText,
    fontWeight: '500',
  },
  ticketId: {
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

export default TicketSuccessModal; 