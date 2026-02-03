import { BlurView } from '@react-native-community/blur';
import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface CallEndedModalProps {
  visible: boolean;
  onEndCall: () => void;
  onWait: () => void;
  userName: string;
  isUserEnded: boolean; // true if user ended, false if peer ended
  isExpert: boolean;
}

export default function CallEndedModal({
  visible,
  onEndCall,
  onWait,
  userName,
  isUserEnded,
  isExpert
}: CallEndedModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onWait}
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
            <Text style={styles.modalTitle}>
              {isUserEnded ? 'You Left the Call' : 'The Other Person Left the Call'}
            </Text>
            <Text style={styles.modalText}>
              Thanks for connecting with {userName || "User"}!{'\n'}
              We hope you had a valuable session.{'\n'}
              {!isExpert && "Your feedback helps others make better decisions and supports the expert community."}
            </Text>
            <TouchableOpacity
              style={styles.endCallButton}
              onPress={onEndCall}
            >
              <Text style={styles.endCallButtonText}>End Call</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.waitButton}
              onPress={onWait}
            >
              <Text style={styles.waitButtonText}>Wait</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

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
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18,
    marginBottom: 12,
    textAlign: 'center',
  },
  modalText: {
    color: '#aaa',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  endCallButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    padding: 16,
    paddingHorizontal: 42,
    alignItems: 'center',
    marginBottom: 16,
    width: '100%',
  },
  endCallButtonText: {
    color: COLORS.buttonTextWhite,
    fontWeight: 'bold',
    fontSize: 16,
  },
  waitButton: {
    paddingVertical: 10,
    width: '100%',
    alignItems: 'center',
  },
  waitButtonText: {
    color: COLORS.supportText,
    fontSize: 16,
  },
});

