import React, { useState } from 'react';
import {
    Alert,
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isTroubleshootMode } from '../../config/environment';
import { COLORS } from '../../constants/Colors';
import { logger } from '../../utils/logger';
import LogViewer from './LogViewer';

interface DebugMenuProps {
  visible: boolean;
  onClose: () => void;
}

const DebugMenu: React.FC<DebugMenuProps> = ({ visible, onClose }) => {
  const [showLogViewer, setShowLogViewer] = useState(false);

  const handleTestLogging = () => {
    logger.debug('Test debug log from debug menu', 'DEBUG_MENU', { timestamp: Date.now() });
    logger.info('Test info log from debug menu', 'DEBUG_MENU', { timestamp: Date.now() });
    logger.warn('Test warning log from debug menu', 'DEBUG_MENU', { timestamp: Date.now() });
    logger.error('Test error log from debug menu', 'DEBUG_MENU', { timestamp: Date.now() });
    logger.critical('Test critical log from debug menu', 'DEBUG_MENU', { timestamp: Date.now() });
    
    Alert.alert('Test Logs', 'Test logs have been generated. Check the log viewer to see them.');
  };

  const handleTokenTest = () => {
    logger.tokenDebug('Test token debug log', { test: true, timestamp: Date.now() });
    logger.tokenError('Test token error log', { test: true, timestamp: Date.now() });
    
    Alert.alert('Token Test', 'Token test logs have been generated.');
  };

  const handleNavigationTest = () => {
    logger.navigationDebug('Test navigation debug log', { test: true, timestamp: Date.now() });
    logger.navigationError('Test navigation error log', { test: true, timestamp: Date.now() });
    
    Alert.alert('Navigation Test', 'Navigation test logs have been generated.');
  };

  const handleApiTest = () => {
    logger.apiDebug('Test API debug log', { test: true, timestamp: Date.now() });
    logger.apiError('Test API error log', { test: true, timestamp: Date.now() });
    
    Alert.alert('API Test', 'API test logs have been generated.');
  };

  const handleForceFlush = async () => {
    await logger.forceFlush();
    Alert.alert('Force Flush', 'Logs have been flushed to file.');
  };

  const handleGetLogInfo = async () => {
    const filePath = await logger.getLogFilePath();
    const fileSize = await logger.getLogFileSize();
    
    Alert.alert(
      'Log File Info',
      `Path: ${filePath}\nSize: ${(fileSize / 1024).toFixed(2)} KB`,
      [{ text: 'OK' }]
    );
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Debug Menu</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <Text style={styles.sectionTitle}>Logging Tests</Text>
          
          <TouchableOpacity style={styles.button} onPress={handleTestLogging}>
            <Text style={styles.buttonText}>Test All Log Levels</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={handleTokenTest}>
            <Text style={styles.buttonText}>Test Token Logs</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={handleNavigationTest}>
            <Text style={styles.buttonText}>Test Navigation Logs</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={handleApiTest}>
            <Text style={styles.buttonText}>Test API Logs</Text>
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>Log Management</Text>

          <TouchableOpacity 
            style={[styles.button, styles.primaryButton]} 
            onPress={() => setShowLogViewer(true)}
          >
            <Text style={styles.buttonText}>View Logs</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={handleForceFlush}>
            <Text style={styles.buttonText}>Force Flush Logs</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={handleGetLogInfo}>
            <Text style={styles.buttonText}>Log File Info</Text>
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>Configuration</Text>
          
          <View style={styles.infoContainer}>
            <Text style={styles.infoText}>
              Troubleshoot Mode: {isTroubleshootMode() ? '✅ Enabled' : '❌ Disabled'}
            </Text>
            <Text style={styles.infoText}>
              File Logging: {isTroubleshootMode() ? '✅ Active' : '❌ Inactive'}
            </Text>
          </View>
        </View>

        <LogViewer
          visible={showLogViewer}
          onClose={() => setShowLogViewer(false)}
        />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.textWhite,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.buttonBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textWhite,
    marginTop: 20,
    marginBottom: 12,
  },
  button: {
    backgroundColor: COLORS.inputBackground,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  primaryButton: {
    backgroundColor: COLORS.buttonBackground,
    borderColor: COLORS.buttonBackground,
  },
  buttonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  infoContainer: {
    backgroundColor: COLORS.inputBackground,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  infoText: {
    color: COLORS.textWhite,
    fontSize: 14,
    marginBottom: 8,
  },
});

export default DebugMenu;
