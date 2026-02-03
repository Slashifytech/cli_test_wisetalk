import { BlurView } from '@react-native-community/blur';
import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface StillWaitingModalProps {
  visible: boolean;
  onLeaveSession: () => void;
  onContinueWaiting: () => void;
  waitingMinutes: number;
}

interface SessionEndingSoonModalProps {
  visible: boolean;
  onLeaveSession: () => void;
  onContinue: () => void;
  remainingMinutes: number;
}

interface EndCallConfirmationModalProps {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  isConnected: boolean;
}

export const StillWaitingModal: React.FC<StillWaitingModalProps> = ({
  visible,
  onLeaveSession,
  onContinueWaiting,
  waitingMinutes,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onContinueWaiting}
    >
      <View style={styles.modalContainer}>
        <BlurView
          intensity={60}
          tint="dark"
          style={StyleSheet.absoluteFillObject}
        />
        <View
          style={[
            StyleSheet.absoluteFillObject,
            { backgroundColor: 'rgba(26, 21, 54, 0.75)' }
          ]}
        />
        <View style={styles.modalBg}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Still Waiting...</Text>
            <Text style={styles.modalText}>
              You&apos;ve been waiting for {waitingMinutes} minutes and the{'\n'}
              other person hasn&apos;t joined yet.{'\n'}
              You can continue waiting or leave the session{'\n'}
              anytime.
            </Text>
            <TouchableOpacity
              style={styles.leaveButton}
              onPress={onLeaveSession}
            >
              <Text style={styles.leaveButtonText}>Leave Session</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.continueButton}
              onPress={onContinueWaiting}
            >
              <Text style={styles.continueButtonText}>Continue Waiting</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export const SessionEndingSoonModal: React.FC<SessionEndingSoonModalProps> = ({
  visible,
  onLeaveSession,
  onContinue,
  remainingMinutes,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onContinue}
    >
      <View style={styles.modalContainer}>
        <BlurView
          intensity={60}
          tint="dark"
          style={StyleSheet.absoluteFillObject}
        />
        <View
          style={[
            StyleSheet.absoluteFillObject,
            { backgroundColor: 'rgba(26, 21, 54, 0.75)' }
          ]}
        />
        <View style={styles.modalBg}>
          <View style={styles.modalContent}>
            <View style={styles.warningHeader}>
              <Text style={styles.warningIcon}>▲</Text>
              <Text style={styles.modalTitle}>Session Ending Soon</Text>
            </View>
            <Text style={styles.modalText}>
              Your video session will end in the next {remainingMinutes} minutes.{'\n'}
              Please wrap up your discussion or leave the session if needed.
            </Text>
            <TouchableOpacity
              style={styles.leaveButton}
              onPress={onLeaveSession}
            >
              <Text style={styles.leaveButtonText}>Leave Session</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.continueButton}
              onPress={onContinue}
            >
              <Text style={styles.continueButtonText}>Continue</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export const EndCallConfirmationModal: React.FC<EndCallConfirmationModalProps> = ({
  visible,
  onConfirm,
  onCancel,
  isConnected,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.modalContainer}>
        <BlurView
          intensity={60}
          tint="dark"
          style={StyleSheet.absoluteFillObject}
        />
        <View
          style={[
            StyleSheet.absoluteFillObject,
            { backgroundColor: 'rgba(26, 21, 54, 0.75)' }
          ]}
        />
        <View style={styles.modalBg}>
          <View style={styles.modalContent}>
            <Text style={styles.modalText}>
              Are you sure you want to end this Video session ?
            </Text>
            <TouchableOpacity
              style={styles.confirmButton}
              onPress={onConfirm}
            >
              <Text style={styles.confirmButtonText}>Yes</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onCancel}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
  },
  modalBg: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.modalBackground,
    borderRadius: 24,
    padding: 32,
    width: 320,
    alignItems: 'center',
    shadowColor: COLORS.boxShadow,
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 2,
  },
  modalTitle: {
    color: COLORS.textWhite,
    fontWeight: 'bold',
    fontSize: 18,
    marginBottom: 12,
    textAlign: 'center',
    lineHeight: 24,
    includeFontPadding: false,
  },
  modalText: {
    color: COLORS.textWhite,
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 24,
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    gap: 12,
  },
  warningIcon: {
    color: '#FFA500',
    fontSize: 32,
    fontWeight: 'bold',
    lineHeight: 36,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  leaveButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    padding: 16,
    paddingHorizontal: 42,
    alignItems: 'center',
    marginBottom: 16,
    width: '100%',
  },
  leaveButtonText: {
    color: COLORS.buttonTextWhite,
    fontWeight: 'bold',
    fontSize: 16,
  },
  continueButton: {
    paddingVertical: 10,
    width: '100%',
    alignItems: 'center',
  },
  continueButtonText: {
    color: COLORS.supportText,
    fontSize: 16,
  },
  confirmButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    padding: 16,
    paddingHorizontal: 42,
    alignItems: 'center',
    marginBottom: 16,
    width: '100%',
  },
  confirmButtonText: {
    color: COLORS.buttonTextWhite,
    fontWeight: 'bold',
    fontSize: 16,
  },
  cancelButton: {
    paddingVertical: 10,
    width: '100%',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: COLORS.supportText,
    fontSize: 16,
  },
});

