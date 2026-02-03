import Icon from 'react-native-vector-icons/Ionicons';
// Removed expo-notifications - using Firebase Messaging instead
import messaging from '@react-native-firebase/messaging';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../constants/Colors';
import logger from '../utils/logger';

interface NotificationPermissionModalProps {
  visible: boolean;
  onClose: () => void;
  onPermissionGranted: () => void;
  onPermissionDenied: () => void;
}

export const NotificationPermissionModal: React.FC<NotificationPermissionModalProps> = ({
  visible,
  onClose,
  onPermissionGranted,
  onPermissionDenied,
}) => {
  const [isRequesting, setIsRequesting] = useState(false);

  const handleRequestPermission = async () => {
    setIsRequesting(true);
    
    try {
      logger.log('Requesting notification permissions from modal', {
        component: 'components.NotificationPermissionModal',
        action: 'handleRequestPermission'
      });
      
      // Check if Firebase is initialized before using messaging
      const { getApps } = require('@react-native-firebase/app');
      const apps = getApps();
      
      if (apps.length === 0) {
        logger.warn('Firebase not initialized, cannot request notification permissions', {
          component: 'components.NotificationPermissionModal',
          action: 'handleRequestPermission',
          appsCount: 0
        });
        onPermissionDenied();
        return;
      }
      
      // Check current permission status using Firebase Messaging
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;
      
      logger.debug('Current notification permission status', {
        component: 'components.NotificationPermissionModal',
        action: 'handleRequestPermission',
        authStatus,
        enabled
      });
      
      if (enabled) {
        logger.log('Notification permissions granted for Wisetalk', {
          component: 'components.NotificationPermissionModal',
          action: 'handleRequestPermission'
        });
        onPermissionGranted();
      } else {
        logger.warn('Notification permissions denied by user', {
          component: 'components.NotificationPermissionModal',
          action: 'handleRequestPermission',
          finalStatus
        });
        
        // Show alert to user about enabling notifications
        Alert.alert(
          'Enable Notifications',
          'Wisetalk needs notification permissions to keep you updated with new messages and calls. You can enable notifications in your device settings.',
          [
            {
              text: 'Settings',
              onPress: () => {
                // For Android, we can open notification settings
                if (Platform.OS === 'android') {
                  logger.debug('Opening notification settings', {
                    component: 'components.NotificationPermissionModal',
                    action: 'handleRequestPermission',
                    platform: Platform.OS
                  });
                  // You can use Linking.openSettings() here if needed
                } else {
                  logger.debug('Please go to Settings > Wisetalk > Notifications to enable notifications', {
                    component: 'components.NotificationPermissionModal',
                    action: 'handleRequestPermission',
                    platform: Platform.OS
                  });
                }
              },
            },
            {
              text: 'Later',
              style: 'cancel',
              onPress: onPermissionDenied,
            },
          ]
        );
        
        onPermissionDenied();
      }
    } catch (error) {
      logger.error('Error requesting notification permissions', {
        component: 'components.NotificationPermissionModal',
        action: 'handleRequestPermission',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      onPermissionDenied();
    } finally {
      setIsRequesting(false);
    }
  };

  const handleSkip = () => {
    logger.debug('User skipped notification permission request', {
      component: 'components.NotificationPermissionModal',
      action: 'handleSkip'
    });
    onPermissionDenied();
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <View style={styles.iconContainer}>
            <Icon name="notifications" size={60} color={COLORS.textWhite} />
          </View>
          
          <Text style={styles.title}>Enable Notifications</Text>
          
          <Text style={styles.description}>
            Stay connected with Wisetalk! Get notified about new messages, calls, and important updates.
          </Text>
          
          <View style={styles.benefitsContainer}>
            <View style={styles.benefitItem}>
              <Icon name="chatbubble" size={20} color={COLORS.textWhite} />
              <Text style={styles.benefitText}>New message notifications</Text>
            </View>
            
            <View style={styles.benefitItem}>
              <Icon name="call" size={20} color={COLORS.textWhite} />
              <Text style={styles.benefitText}>Incoming call alerts</Text>
            </View>
            
            <View style={styles.benefitItem}>
              <Icon name="time" size={20} color={COLORS.textWhite} />
              <Text style={styles.benefitText}>Session reminders</Text>
            </View>
          </View>
          
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.primaryButton]}
              onPress={handleRequestPermission}
              disabled={isRequesting}
            >
              <Text style={styles.primaryButtonText}>
                {isRequesting ? 'Requesting...' : 'Enable Notifications'}
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.button, styles.secondaryButton]}
              onPress={handleSkip}
              disabled={isRequesting}
            >
              <Text style={styles.secondaryButtonText}>Not Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: COLORS.background,
    borderRadius: 20,
    padding: 24,
    margin: 20,
    alignItems: 'center',
    maxWidth: 400,
    width: '100%',
  },
  iconContainer: {
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.textWhite,
    textAlign: 'center',
    marginBottom: 12,
  },
  description: {
    fontSize: 16,
    color: COLORS.textValue,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  benefitsContainer: {
    width: '100%',
    marginBottom: 24,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  benefitText: {
    fontSize: 14,
    color: COLORS.textValue,
    marginLeft: 12,
  },
  buttonContainer: {
    width: '100%',
    gap: 12,
  },
  button: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: COLORS.buttonBackground,
  },
  primaryButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryButtonText: {
    color: COLORS.textValue,
    fontSize: 16,
    fontWeight: '500',
  },
}); 