import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface PricingSuccessModalProps {
  visible: boolean;
  onClose: () => void;
  chatRate: string;
  videoRate: string;
}

const PricingSuccessModal: React.FC<PricingSuccessModalProps> = ({
  visible,
  onClose,
  chatRate,
  videoRate,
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
          {/* Success Icon */}
          <View style={styles.successIconContainer}>
            <View style={styles.successIcon}>
              <Text style={styles.checkmark}>✓</Text>
            </View>
          </View>
          
          {/* Success Title */}
          <Text style={styles.successTitle}>Pricing Set Successfully!</Text>
          
          {/* Success Message */}
          <Text style={styles.successMessage}>
            Your pricing has been updated successfully. Seekers can now book sessions with you at your new rates.
          </Text>
          
          {/* Pricing Details */}
          <View style={styles.pricingDetails}>
            <View style={styles.pricingItem}>
              <Text style={styles.pricingLabel}>Chat Session:</Text>
              <Text style={styles.pricingValue}>₹{chatRate || '0'} per 3 days</Text>
            </View>
            <View style={styles.pricingItem}>
              <Text style={styles.pricingLabel}>Video Session:</Text>
              <Text style={styles.pricingValue}>₹{videoRate || '0'} per 15 mins</Text>
            </View>
          </View>
          
          {/* Close Button */}
          <TouchableOpacity 
            style={styles.closeButton}
            onPress={onClose}
          >
            <Text style={styles.closeButtonText}>Close</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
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
  modal: {
    width: 320,
    backgroundColor: '#170E3B',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  successIconContainer: {
    marginBottom: 16,
  },
  successIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.buttonBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkmark: {
    fontSize: 30,
    color: COLORS.buttonTextWhite,
    fontWeight: 'bold',
  },
  successTitle: {
    color: COLORS.titleWhite,
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  successMessage: {
    color: COLORS.supportText,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 24,
  },
  pricingDetails: {
    width: '100%',
    marginBottom: 24,
  },
  pricingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(208, 205, 221, 0.1)',
  },
  pricingLabel: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
  },
  pricingValue: {
    color: COLORS.textValue,
    fontSize: 16,
    fontWeight: '500',
  },
  continueButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginBottom: 16,
    width: '100%',
  },
  continueButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  closeButton: {
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  closeButtonText: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
  },
});

export default PricingSuccessModal; 