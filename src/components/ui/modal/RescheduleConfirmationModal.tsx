import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface RescheduleConfirmationModalProps {
  visible: boolean;
  onClose: () => void;
  onReschedule: () => void;
  onCancel: () => void;
}

const RescheduleConfirmationModal: React.FC<RescheduleConfirmationModalProps> = ({
  visible,
  onClose,
  onReschedule,
  onCancel,
}) => {
  const handleOverlayPress = () => {
    onClose();
  };

  const handleModalPress = (e: any) => {
    e.stopPropagation();
  };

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
        onPress={handleOverlayPress}
      >
        <TouchableOpacity 
          style={styles.modal} 
          activeOpacity={1} 
          onPress={handleModalPress}
        >
          {/* Title */}
          <Text style={styles.title}>
            Are you sure you want to cancel this session?
          </Text>
          
          {/* Subtitle/Description */}
          <Text style={styles.description}>
            Cancelling this session will notify the expert and the booking amount may be refunded as per the cancellation policy. Would you prefer to reschedule instead?
          </Text>
          
          {/* Reschedule Button */}
          <TouchableOpacity 
            style={styles.rescheduleButton}
            onPress={onReschedule}
          >
            <Text style={styles.rescheduleButtonText}>Reschedule Session</Text>
          </TouchableOpacity>
          
          {/* Cancel Button */}
          <TouchableOpacity 
            style={styles.cancelButton}
            onPress={onCancel}
          >
            <Text style={styles.cancelButtonText}>Yes, Cancel Session</Text>
          </TouchableOpacity>
          
          {/* Go Back Button */}
          <TouchableOpacity 
            style={styles.goBackButton}
            onPress={onClose}
          >
            <Text style={styles.goBackButtonText}>Go back</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 11, 37, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: COLORS.modalBackground,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  title: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 24,
  },
  description: {
    color: COLORS.supportText,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 32,
  },
  rescheduleButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginBottom: 16,
    width: '100%',
  },
  rescheduleButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginBottom: 16,
    width: '100%',
  },
  cancelButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  goBackButton: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    paddingVertical: 10,
  },
  goBackButtonText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
  },
});

export default RescheduleConfirmationModal; 