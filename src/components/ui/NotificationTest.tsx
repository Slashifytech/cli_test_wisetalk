import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../constants/Colors';
import { systemNotificationService } from '../../services/systemNotification.service';
import logger from '../../utils/logger';
import NotificationBanner from './NotificationBanner';

const NotificationTest: React.FC = () => {
  const [notification, setNotification] = useState({
    visible: false,
    title: '',
    message: '',
    type: 'info' as 'info' | 'success' | 'warning' | 'error',
  });

  const showNotification = (type: 'info' | 'success' | 'warning' | 'error', title: string, message: string) => {
    setNotification({
      visible: true,
      title,
      message,
      type,
    });
  };

  const testSystemNotification = async () => {
    try {
      logger.log('Testing system notification', {
        component: 'components.ui.NotificationTest',
        action: 'testSystemNotification'
      });
      const success = await systemNotificationService.testSystemNotification();
      if (success) {
        showNotification('success', 'System Notification Test', 'System notification sent successfully! Check your notification tray.');
      } else {
        showNotification('error', 'System Notification Test', 'Failed to send system notification. Check console for details.');
      }
    } catch (error) {
      logger.error('Error testing system notification', {
        component: 'components.ui.NotificationTest',
        action: 'testSystemNotification',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showNotification('error', 'System Notification Test', 'Error testing system notification.');
    }
  };

  const handleNotificationPress = () => {
    logger.debug('Notification pressed', {
      component: 'components.ui.NotificationTest',
      action: 'handleNotificationPress'
    });
    setNotification(prev => ({ ...prev, visible: false }));
  };

  const handleNotificationDismiss = () => {
    logger.debug('Notification dismissed', {
      component: 'components.ui.NotificationTest',
      action: 'handleNotificationDismiss'
    });
    setNotification(prev => ({ ...prev, visible: false }));
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Notification Banner Test</Text>
      
      <TouchableOpacity
        style={[styles.button, { backgroundColor: COLORS.buttonBackground }]}
        onPress={() => showNotification('info', 'New Message', 'You have received a new chat message from John Doe')}
      >
        <Text style={styles.buttonText}>Show Info Notification</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: '#4CAF50' }]}
        onPress={() => showNotification('success', 'Booking Confirmed', 'Your session with Dr. Smith has been confirmed for tomorrow at 2:00 PM')}
      >
        <Text style={styles.buttonText}>Show Success Notification</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: '#FF9800' }]}
        onPress={() => showNotification('warning', 'Session Reminder', 'Your session starts in 10 minutes. Please join the call.')}
      >
        <Text style={styles.buttonText}>Show Warning Notification</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: '#F44336' }]}
        onPress={() => showNotification('error', 'Payment Failed', 'Your payment could not be processed. Please try again with a different method.')}
      >
        <Text style={styles.buttonText}>Show Error Notification</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: COLORS.cardBackground }]}
        onPress={() => showNotification('info', 'Long Message Test', 'This is a very long notification message to test how the banner handles text overflow and multiple lines of content. It should wrap properly and look good.')}
      >
        <Text style={styles.buttonText}>Show Long Message</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: '#007BFF' }]}
        onPress={testSystemNotification}
      >
        <Text style={styles.buttonText}>Test System Notification</Text>
      </TouchableOpacity>

      <NotificationBanner
        visible={notification.visible}
        title={notification.title}
        message={notification.message}
        type={notification.type}
        onPress={handleNotificationPress}
        onDismiss={handleNotificationDismiss}
        autoHide={true}
        duration={5000}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.titleWhite,
    textAlign: 'center',
    marginBottom: 30,
  },
  button: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginBottom: 15,
    alignItems: 'center',
  },
  buttonText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default NotificationTest; 