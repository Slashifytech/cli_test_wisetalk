import { useNavigation, useRoute } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useState } from 'react';
import { BackHandler, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { BackImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import RefundRequestSuccessModal from '../../src/components/ui/modal/RefundRequestSuccessModal';
import { COLORS } from '../../src/constants/Colors';
import { NoticeState } from '../../src/interfaces/support.interface';
import { getSupportService } from '../../src/services';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

const RefundRequestPage = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { sessionId, expertName } = (route.params as any) || {};
  const accessToken = useSelector((state: RootState) => state.auth.accessToken);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [notice, setNotice] = useState<NoticeState>({ visible: false, message: '' });

  const supportService = getSupportService();

  const showNotice = (title: string, message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNotice({
      visible: true,
      message,
      type,
      title
    });
  };

  const handleSubmit = async () => {
    if (!comment.trim()) {
      showNotice('Error', 'Please describe the refund reason', 'error');
      return;
    }

    try {
      setLoading(true);
      if (!accessToken) {
        showNotice('Error', 'Please login again', 'error');
        navigation.replace('Auth', { screen: 'Login' });
        return;
      }

      const sessionIdNum = Array.isArray(sessionId) ? parseInt(sessionId[0]) : parseInt(sessionId as string);
      if (isNaN(sessionIdNum)) {
        showNotice('Error', 'Invalid session ID', 'error');
        return;
      }

      const response = await supportService.createRefundRequest({
        comment: comment.trim(),
        sessionId: sessionIdNum
      }, accessToken);

      if (response.createRefundRequest.success) {
        setShowSuccessModal(true);
      } else {
        showNotice('Error', response.createRefundRequest.message || 'Failed to submit refund request', 'error');
      }
    } catch (error) {
      logger.error('Error submitting refund request', {
        component: 'Account.refund-request',
        action: 'handleSubmit',
        sessionId: sessionId,
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showNotice('Error', 'Failed to submit refund request. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true;
    });

    return () => backHandler.remove();
  }, []);

  const handleBackPress = () => {
    logger.log('Navigating back from refund request page', {
      component: 'Account.refund-request',
      action: 'handleBackPress'
    });
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Refund Request</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>

        {/* Refund Reason Input */}
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Describe the refund reason</Text>
          <TextInput
            style={styles.textInput}
            placeholder="Write Here......."
            placeholderTextColor={COLORS.supportText}
            value={comment}
            onChangeText={setComment}
            multiline
            numberOfLines={6}
            textAlignVertical="top"
          />
        </View>
      </View>

      {/* Submit Button */}
      <View style={styles.buttonContainer}>
        <FilledButton
          title={loading ? "Submitting..." : "Submit"}
          onPress={handleSubmit}
          disabled={loading}
          style={styles.submitButton}
        />
      </View>

      {/* Success Modal */}
      <RefundRequestSuccessModal
        visible={showSuccessModal}
        onClose={() => {
          setShowSuccessModal(false);
          navigation.goBack();
        }}
      />

      {/* Notice Modal */}
      <NoticeModal
        visible={notice.visible}
        onClose={() => setNotice({ visible: false, message: '' })}
        title={notice.title}
        message={notice.message}
        type={notice.type}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 20,
  },
  backButton: {
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIcon: {
    width: 12,
    height: 20,
    tintColor: COLORS.textWhite,
  },
  headerTitle: {
    color: COLORS.textWhite,
    fontSize: 20,
    letterSpacing: 0.5,
    fontWeight: '500',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  sessionInfo: {
    marginBottom: 24,
  },
  sessionInfoLabel: {
    color: COLORS.labelText,
    fontSize: 14,
    fontWeight: '400',
    marginBottom: 4,
  },
  expertName: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  inputContainer: {
    marginBottom: 24,
  },
  inputLabel: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 12,
  },
  textInput: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: COLORS.textWhite,
    fontSize: 14,
    fontWeight: '400',
    minHeight: 120,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  buttonContainer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  submitButton: {
    paddingVertical: 16,
  },
});

export default RefundRequestPage; 