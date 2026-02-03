import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface LogoutConfirmationModalProps {
  visible: boolean;
  onClose: () => void;
  onLogout: () => void;
}

const LogoutConfirmationModal: React.FC<LogoutConfirmationModalProps> = ({
  visible,
  onClose,
  onLogout,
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
            Are you sure you want to log out?
          </Text>
          
          {/* Subtitle/Description */}
          <Text style={styles.description}>
            You will be logged out of your account and need to sign in again to access your profile and sessions.
          </Text>
          
          {/* Logout Button */}
          <TouchableOpacity 
            style={styles.logoutButton}
            onPress={onLogout}
          >
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
          
          {/* Cancel Button */}
          <TouchableOpacity 
            style={styles.cancelButton}
            onPress={onClose}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 11, 37, 0.80)',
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
  logoutButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginBottom: 16,
    width: '100%',
  },
  logoutButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  cancelButton: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    paddingBottom: 16,
    paddingTop: 8,
  },
  cancelButtonText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
  },
});

export default LogoutConfirmationModal; 