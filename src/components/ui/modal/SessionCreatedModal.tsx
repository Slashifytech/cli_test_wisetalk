import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Dimensions, Modal, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import FilledButton from '../buttons/FilledButton';
import OutlinedButton from '../buttons/OutlinedButton';

interface SessionCreatedModalProps {
  visible: boolean;
  onClose: () => void;
  onViewDetails: () => void;
  expertName: string;
  sessionType: string;
  isReschedule?: boolean;
}

const SessionCreatedModal: React.FC<SessionCreatedModalProps> = ({
  visible,
  onClose,
  onViewDetails,
  expertName,
  sessionType,
  isReschedule = false
}) => {
  const navigation = useNavigation();

  const handleBackToHome = () => {
    onClose();
    navigation.navigate('MainTabs' as never);
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <Text style={styles.title}>
            {isReschedule ? 'Session Rescheduled Successfully!' : 'Your Session is Confirmed!'}
          </Text>
          
          <Text style={styles.description}>
            {isReschedule 
              ? `You've successfully rescheduled your session with `
              : `You've successfully booked a session with `
            }
            <Text style={styles.expertName}>{expertName}</Text>. Don't forget to get ready at the{'\n'}
            scheduled time. You can view all your{'\n'}
            upcoming {sessionType} sessions in your upcoming{'\n'}
            session page.
          </Text>

          <View style={styles.buttonContainer}>
            <FilledButton
              title="View Session Details"
              onPress={onViewDetails}
              style={styles.viewButton}
            />
            
            <OutlinedButton
              title="Back to Home"
              onPress={handleBackToHome}
              style={styles.backToHomeButton}
            />
          </View>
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
    paddingHorizontal: 20,
  },
  modalContainer: {
    backgroundColor: '#170E3B',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 32,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
  },
  title: {
    color: COLORS.titleWhite,
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 20,
  },
  description: {
    color: COLORS.supportText,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 32,
  },
  expertName: {
    color: COLORS.titleWhite,
    fontWeight: '600',
  },
  buttonContainer: {
    width: '100%',
    gap: 12,
  },
  viewButton: {
    paddingVertical: 14,
  },
  backToHomeButton: {
    paddingVertical: 14,
  },
});

export default SessionCreatedModal; 