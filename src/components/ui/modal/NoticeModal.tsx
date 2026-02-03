import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface NoticeModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  message: string;
  type?: 'success' | 'error' | 'info';
  buttonText?: string;
  onButtonPress?: () => void;
  showBackToHome?: boolean;
}

const typeColors = {
  success: COLORS.buttonBackground,
  error: '#D32F2F',
  info: COLORS.buttonBackground,
};

export default function NoticeModal({ 
  visible, 
  onClose, 
  title, 
  message, 
  type = 'info',
  buttonText,
  onButtonPress,
  showBackToHome = false
}: NoticeModalProps) {
  const navigation = useNavigation();

  const handleButtonPress = () => {
    if (showBackToHome) {
      onClose();
      navigation.navigate('MainTabs' as never);
    } else if (onButtonPress) {
      onButtonPress();
    } else {
      onClose();
    }
  };

  const displayButtonText = buttonText || (showBackToHome ? 'Back to Home' : 'OK');

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.modal, { borderColor: typeColors[type] }]}> 
          {title && <Text style={styles.title}>{title}</Text>}
          <Text style={styles.message}>{message}</Text>
          <TouchableOpacity style={styles.button} onPress={handleButtonPress}>
            <Text style={styles.buttonText}>{displayButtonText}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 11, 37, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    width: 320,
    backgroundColor: COLORS.modalBackground,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    shadowColor: COLORS.boxShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 2,
  },
  title: {
    color: COLORS.titleWhite,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 10,
    textAlign: 'center',
  },
  message: {
    color: COLORS.textWhite,
    fontSize: 16,
    marginBottom: 24,
    textAlign: 'center',
  },
  button: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  buttonText: {
    color: COLORS.buttonTextWhite,
    fontWeight: '600',
    fontSize: 16,
  },
}); 