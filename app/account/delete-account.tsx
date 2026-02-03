import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useState } from 'react';
import { BackHandler, Image, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { BackImage, WarningImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import OutlinedButton from '../../src/components/ui/buttons/OutlinedButton';
import DeleteAccountConfirmationModal from '../../src/components/ui/modal/DeleteAccountConfirmationModal';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import { COLORS } from '../../src/constants/Colors';
import { getAuthService } from '../../src/services';
import { logoutUser } from '../../src/store/slices/authSlice';
import { AppDispatch } from '../../src/store/store';
import logger from '../../src/utils/logger';

export default function DeleteAccount() {
  const navigation = useNavigation();
  const dispatch = useDispatch<AppDispatch>();
  const [reason, setReason] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [deletedEmail, setDeletedEmail] = useState('');
  const [notice, setNotice] = useState<{ visible: boolean; message: string; title?: string; type?: 'error' | 'success' | 'info' }>({ visible: false, message: '', title: '', type: 'error' });
  const [showDiscardModal, setShowDiscardModal] = useState(false);

  const MAX_REASON_LENGTH = 500;

  const trimmedReason = reason.trim();
  const isReasonOnlySpaces = reason.length > 0 && trimmedReason.length === 0;
  const isReasonTooLong = reason.length > MAX_REASON_LENGTH;
  const isReasonValid = trimmedReason.length > 0 && !isReasonTooLong;

  const handleDeleteAccountPress = () => {
    if (isReasonValid) {
      setShowDeleteModal(true);
    }
  };

  const handleConfirmDelete = async () => {
    try {
      setIsDeleting(true);
      
      // Get access token from AsyncStorage
      const accessToken = await AsyncStorage.getItem('accessToken');
      if (!accessToken) {
        setNotice({ visible: true, message: 'Authentication token not found. Please log in again.', title: 'Error', type: 'error' });
        setShowDeleteModal(false);
        setIsDeleting(false);
        return;
      }

      // Call delete user service
      const authService = getAuthService();
      const response = await authService.deleteUser(trimmedReason, accessToken);

      if (response.deleteUser?.email) {
        // Account deletion successful
        setShowDeleteModal(false);
        setDeletedEmail(response.deleteUser.email);
        
        // Clear local storage
        await AsyncStorage.clear();
        
        // Show success modal
        setShowSuccessModal(true);
      } else {
        // Handle unexpected response
        setNotice({ visible: true, message: 'Failed to delete account. Please try again.', title: 'Error', type: 'error' });
      }
    } catch (error) {
      logger.error('Error during account deletion', {
        component: 'Account.delete-account',
        action: 'handleDeleteAccount',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      setNotice({ visible: true, message: 'Failed to delete account. Please check your connection and try again.', title: 'Error', type: 'error' });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSuccessModalClose = async () => {
    setShowSuccessModal(false);
    try {
      await dispatch(logoutUser()).unwrap();
    } catch (error) {
      logger.error('Logout error', {
        component: 'Account.delete-account',
        action: 'handleSuccessModalClose',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
    navigation.replace('Auth', { screen: 'Login' });
  };

  const handleTalkToTeam = () => {
    // Navigate to talk to team or contact support
    navigation.navigate('TalkToTeam');
  };

  const hasUnsavedChanges = () => trimmedReason.length > 0 && !isDeleting;
  const handleBackPress = () => {
    if (hasUnsavedChanges()) {
      setShowDiscardModal(true);
    } else {
      navigation.goBack();
    }
  };

  useEffect(() => {
    const backAction = () => {
      if (hasUnsavedChanges()) {
        setShowDiscardModal(true);
        return true;
      }
      return false;
    };
    const subscription = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => subscription.remove();
  }, [reason, isDeleting]);

  const handleCloseModal = () => {
    if (!isDeleting) {
      setShowDeleteModal(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Delete Account</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView 
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* Content */}
          <View style={styles.content}>
            {/* Warning Icon and Alert Message */}
            <View style={styles.alertSection}>
              <Image source={WarningImage} style={styles.alertIcon} />
              <Text style={styles.alertTitle}>Delete Account</Text>
            </View>

            {/* Warning Text */}
            <View style={styles.warningTextContainer}>
              <Text style={styles.warningText}>
                We're sorry to see you go. Once you delete your account, your profile, booking history, and all data will be scheduled for permanent deletion. Your account will be deactivated immediately and scheduled for permanent deletion{' '}
                <Text style={styles.warningTextBold}>after 30 days.</Text>
              </Text>
              <Text style={styles.warningText}>
                During this 30-day period, you can log back in anytime to reactivate your account. After that, all{' '}
                <Text style={styles.warningTextBold}>data will be permanently erased and cannot be recovered.</Text>{' '}
                <TouchableOpacity onPress={() => navigation.navigate('PrivacyPolicy')}>
                  <Text style={styles.linkText}>View Policy</Text>
                </TouchableOpacity>
              </Text>
            </View>

            {/* Reason Input */}
            <View style={styles.reasonSection}>
              <Text style={styles.reasonTitle}>Tell us why you are deleting the account?</Text>
              <TextInput
                style={[
                  styles.textArea,
                  (isReasonOnlySpaces || isReasonTooLong) && styles.errorInput
                ]}
                value={reason}
                onChangeText={(text) => {
                  // Enforce max length hard cap
                  if (text.length <= MAX_REASON_LENGTH) {
                    setReason(text);
                  } else {
                    // Soft prevent overflow: allow but trim
                    setReason(text.slice(0, MAX_REASON_LENGTH));
                  }
                }}
                placeholder="Write reason *"
                placeholderTextColor={COLORS.placeholder}
                editable={!isDeleting}
                multiline
                textAlignVertical="top"
                maxLength={MAX_REASON_LENGTH}
              />
              <View style={styles.helperRow}>
                <Text style={styles.helperText}>
                  {reason.length}/{MAX_REASON_LENGTH}
                </Text>
              </View>
              {(isReasonOnlySpaces || isReasonTooLong) && (
                <Text style={styles.errorText}>
                  {isReasonOnlySpaces ? 'Reason cannot be empty or only spaces.' : 'Reason must not exceed 500 characters.'}
                </Text>
              )}
            </View>

            {/* Spacer for buttons */}
            <View style={styles.spacer} />
          </View>
        </ScrollView>

        {/* Bottom Buttons */}
        <View style={styles.buttonContainer}>
          <FilledButton
            title="Delete Account"
            onPress={handleDeleteAccountPress}
            style={[styles.deleteButton, !isReasonValid && styles.disabledButton]}
            disabled={!isReasonValid || isDeleting}
            loading={false}
          />
          <OutlinedButton
            title="Talk to our team"
            onPress={handleTalkToTeam}
            style={styles.outlinedButton}
            textStyle={styles.outlinedButtonText}
            disabled={isDeleting}
          />
        </View>
      </KeyboardAvoidingView>

      {/* Delete Account Confirmation Modal */}
      <DeleteAccountConfirmationModal
        visible={showDeleteModal}
        onClose={handleCloseModal}
        onConfirmDelete={handleConfirmDelete}
        onTalkToTeam={handleTalkToTeam}
        isDeleting={isDeleting}
      />

      {/* Success Notice Modal */}
      <NoticeModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        type="success"
        title="Account Deleted Successfully"
        message={`Your account (${deletedEmail}) has been scheduled for deletion. You have 30 days to reactivate if you change your mind.`}
      />

      {/* Error/Info Notice Modal */}
      <NoticeModal
        visible={notice.visible}
        onClose={() => setNotice({ visible: false, message: '', title: '', type: 'info' })}
        type={notice.type || 'error'}
        title={notice.title}
        message={notice.message}
      />

      {/* Discard Changes Modal */}
      <Modal
        transparent
        visible={showDiscardModal}
        animationType="fade"
        onRequestClose={() => setShowDiscardModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.discardModal}>
            <View style={styles.discardModalHeader}>
              <Image source={WarningImage} style={styles.warningIcon} />
              <Text style={styles.discardModalTitle}>Discard Reason?</Text>
            </View>
            <View style={styles.discardModalContent}>
              <Text style={styles.discardModalDescription}>
                You have unsaved input. Are you sure you want to go back without submitting?
              </Text>
            </View>
            <TouchableOpacity 
              style={styles.discardConfirmButton}
              onPress={() => {
                setShowDiscardModal(false);
                navigation.goBack();
              }}
            >
              <Text style={styles.discardConfirmButtonText}>Exit Without Submitting</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.discardCancelButton}
              onPress={() => setShowDiscardModal(false)}
            >
              <Text style={styles.discardCancelButtonText}>Continue Editing</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIcon: {
    width: 12,
    height: 20,
    tintColor: COLORS.textWhite,
    marginRight: 18,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: COLORS.titleWhite,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  alertSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  alertIcon: {
    width: 60,
    height: 60,
    marginBottom: 16,
    tintColor: '#FF4444',
  },
  alertTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.titleWhite,
    textAlign: 'center',
  },
  warningTextContainer: {
    marginBottom: 32,
  },
  warningText: {
    fontSize: 14,
    color: COLORS.supportText,
    lineHeight: 20,
    marginBottom: 16,
    textAlign: 'left',
  },
  warningTextBold: {
    fontWeight: '600',
    color: COLORS.textWhite,
  },
  linkText: {
    color: COLORS.buttonBackground,
    textDecorationLine: 'underline',
  },
  reasonSection: {
    marginBottom: 5,
  },
  reasonTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.titleWhite,
    marginBottom: 12,
  },
  reasonInput: {
    minHeight: 100,
    textAlignVertical: 'top',
    paddingTop: 12,
    marginTop: -40,
  },
  textArea: {
    minHeight: 140,
    backgroundColor: COLORS.inputBackground,
    color: COLORS.textWhite,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    fontSize: 16,
  },
  errorInput: {
    borderColor: '#FF6B6B',
    borderWidth: 1.5,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  helperRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 6,
  },
  helperText: {
    color: COLORS.supportText,
    fontSize: 12,
  },
  buttonContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 10,
    gap: 12,
    backgroundColor: COLORS.background,
  },
  deleteButton: {
    backgroundColor: COLORS.buttonBackground,
  },
  disabledButton: {
    backgroundColor: `${COLORS.buttonBackground}66`,
    opacity: 0.6,
  },
  outlinedButton: {
    borderColor: COLORS.textValue,
  },
  outlinedButtonText: {
    color: COLORS.textValue,
  },
  spacer: {
    height: 100, // Add some space at the bottom to prevent buttons from sticking to the keyboard
  },
  // Discard modal styles (align with app theme)
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(16, 11, 37, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  discardModal: {
    width: 360,
    backgroundColor: '#170E3B',
    borderRadius: 24,
    padding: 24,
  },
  discardModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  warningIcon: {
    width: 20,
    height: 20,
    marginRight: 2,
    tintColor: '#FFB800',
  },
  discardModalTitle: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
    marginLeft: 12,
    textAlign: 'center',
  },
  discardModalContent: {
    marginBottom: 24,
  },
  discardModalDescription: {
    color: COLORS.titleWhite,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  discardConfirmButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  discardConfirmButtonText: {
    color: COLORS.textWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  discardCancelButton: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    paddingVertical: 8,
  },
  discardCancelButtonText: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
  },
}); 