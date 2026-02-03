import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useSelector } from 'react-redux';
import { COLORS } from '../../../constants/Colors';
import { RootState } from '../../../store/store';
import FilledButton from '../buttons/FilledButton';

interface DeleteAccountConfirmationModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirmDelete: () => void;
  onTalkToTeam?: () => void;
  isDeleting?: boolean;
}

const DeleteAccountConfirmationModal: React.FC<DeleteAccountConfirmationModalProps> = ({
  visible,
  onClose,
  onConfirmDelete,
  onTalkToTeam,
  isDeleting = false,
}) => {
  const userState = useSelector((state: RootState) => state.user);

  // Capitalize helper
  function capitalize(str: string) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  const getUserName = () => {
    if (userState.firstName && userState.lastName) {
      return `${capitalize(userState.firstName)} ${capitalize(userState.lastName)}`;
    } else if (userState.firstName) {
      return capitalize(userState.firstName);
    }
    return 'Expert';
  };

  const handleOverlayPress = () => {
    if (!isDeleting) {
      onClose();
    }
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
            Are you sure you want to delete your profile?
          </Text>
          
          {/* Description */}
          <Text style={styles.description}>
            Thanks for connecting with {getUserName()}!{'\n'}
            We hope you had a valuable session.{'\n'}
            Your feedback helps others make better{'\n'}
            decisions and supports the expert community.
          </Text>
          
          {/* Delete Button */}
          <FilledButton
            title={isDeleting ? "Deleting Account..." : "Yes, Delete My Account"}
            onPress={onConfirmDelete}
            style={styles.deleteButton}
            disabled={isDeleting}
            loading={isDeleting}
          />
          
          {/* Cancel Button */}
          <TouchableOpacity 
            style={styles.cancelButton}
            onPress={onClose}
            disabled={isDeleting}
          >
            <Text style={[styles.cancelButtonText, isDeleting && styles.disabledText]}>Cancel</Text>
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
    marginBottom: 24,
    lineHeight: 24,
  },
  description: {
    color: COLORS.supportText,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 32,
  },
  deleteButton: {
    backgroundColor: COLORS.buttonBackground,
    width: '100%',
    marginBottom: 24,
    paddingHorizontal: 24,
  },
  cancelButton: {
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
  },
  disabledText: {
    opacity: 0.5,
  },
});

export default DeleteAccountConfirmationModal; 