import React from 'react';
import { Dimensions, Modal, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import FilledButton from '../buttons/FilledButton';

const { width } = Dimensions.get('window');

interface SessionCancelledModalProps {
  visible: boolean;
  onClose: () => void;
  expertName: string;
  sessionType: string;
}

const SessionCancelledModal: React.FC<SessionCancelledModalProps> = ({
  visible,
  onClose,
  expertName,
  sessionType
}) => {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <Text style={styles.title}>Session Cancelled Successfully!</Text>
          
          <Text style={styles.description}>
            Your {sessionType} session with{'\n'}
            <Text style={styles.expertName}>{expertName}</Text> has been cancelled.{'\n'}
            You can book a new session anytime{'\n'}
            from the experts page.
          </Text>

          <View style={styles.buttonContainer}>
            <FilledButton
              title="Close"
              onPress={onClose}
              style={styles.closeButton}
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
    width: width - 40,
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
  },
  closeButton: {
    paddingVertical: 14,
  },
});

export default SessionCancelledModal; 