import { clearCurrentSession } from '../../../store/slices/sessionSlice';
import { RootState } from '../../../store/store';
import { BlurView } from '@react-native-community/blur';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { COLORS } from '../../../constants/Colors';

interface SessionCompletedModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function SessionCompletedModal({
  visible,
  onClose,
}: SessionCompletedModalProps) {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const userState = useSelector((state: RootState) => state.user);
  const currentSession = useSelector((state: RootState) => state.session.currentSession);

  // Determine if current user is a seeker (attendee/client)
  // Only seekers can give ratings, so only show this modal to seekers
  const isSeeker = currentSession && userState.userId?.toString() === currentSession.clientId?.toString();
  const isExpert = currentSession && userState.userId?.toString() === currentSession.expertId?.toString();

  // Don't render if user is an expert or if we can't determine the user's role
  // Only show this modal to seekers (clients/attendees)
  if (!isSeeker || isExpert || !currentSession) {
    return null;
  }

  // Get expert name - if current user is seeker, currentSession.name should be the expert's name
  // The payload should reference the expert being rated by the seeker
  const expertName = currentSession.name || 'Expert';
  const sessionId = currentSession.sessionId || '';

  const handleRateExperience = () => {
    onClose();
    dispatch(clearCurrentSession());
    navigation.navigate('ProfileWriteReview', {
      sessionId: sessionId,
      expertName: expertName,
    });
  };

  const handleSkip = () => {
    onClose();
    dispatch(clearCurrentSession());
    navigation.navigate('MainTabs');
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1 }}>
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
            <Text style={styles.modalTitle}>Session Completed Successfully</Text>
            <Text style={styles.modalText}>
              Thanks for connecting with {expertName}! We hope you had a valuable session.{"\n"}Your feedback helps others make better decisions and supports the expert community.
            </Text>
            <TouchableOpacity
              style={styles.rateButton}
              onPress={handleRateExperience}
            >
              <Text style={styles.rateButtonText}>Rate Your Experience</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.skipButton}
              onPress={handleSkip}
            >
              <Text style={styles.skipButtonText}>Skip</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 12,
  },
  modalText: {
    color: '#aaa',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 24,
  },
  rateButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    padding: 16,
    paddingHorizontal: 42,
    alignItems: 'center',
    marginBottom: 16,
  },
  rateButtonText: {
    color: COLORS.buttonTextWhite,
    fontWeight: 'bold',
    fontSize: 16,
  },
  skipButton: {
    paddingVertical: 10,
    width: '100%',
    alignItems: 'center',
  },
  skipButtonText: {
    color: COLORS.supportText,
    fontSize: 16,
  },
});

