import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { BackHandler, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BackImage, BadgeImage } from '../../../src/assets/icons';
import FilledButton from '../../../src/components/ui/buttons/FilledButton';
import InsufficientBalanceModal from '../../../src/components/ui/modal/InsufficientBalanceModal';
import NoticeModal from '../../../src/components/ui/modal/NoticeModal';
import SessionCreatedModal from '../../../src/components/ui/modal/SessionCreatedModal';
import { COLORS } from '../../../src/constants/Colors';
import { useToken } from '../../../src/hooks/useToken';
import { CreateUserSessionVariables } from '../../../src/interfaces/sessions.interface';
import { getProfileService, getSessionsService } from '../../../src/services';
import { clearPendingBooking, hideInsufficientBalanceModal, resetBooking, setPendingBooking, showInsufficientBalanceModal } from '../../../src/store/slices/bookingSlice';
import { setUserData } from '../../../src/store/slices/userSlice';
import { RootState } from '../../../src/store/store';
import { extractErrorMessage } from '../../../src/utils/errorHandler';
import logger from '../../../src/utils/logger';

const ChatBookingPage = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const { autoBook } = (route.params as any) || {};

  // Use centralized token management
  const { accessToken, validateAccessToken } = useToken();

  // Local state for modal
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  const [errorModalVisible, setErrorModalVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  
  // Store expert and session data locally for modal display
  const [expertNameForModal, setExpertNameForModal] = useState<string>('');
  const [sessionTypeForModal, setSessionTypeForModal] = useState<string>('');
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);

  // Get booking data from Redux store
  const { selectedExpert, selectedSlot, sessionType, showInsufficientBalanceModal: showModal, requiredAmount, currentBalance, pendingBooking } = useSelector(
    (state: RootState) => state.booking
  );
  
  // Get user data from Redux store for wallet balance
  const userData = useSelector((state: RootState) => state.user);

  const sessionsService = getSessionsService();
  const profileService = getProfileService();

  // Check if booking data exists
  useEffect(() => {
    if (!selectedExpert) {
      logger.warn('No expert selected, redirecting to homepage', {
        component: 'BookSession.chat',
        action: 'useEffect',
        reason: 'missing_expert_data'
      });
      // Silently redirect to homepage without showing error modal
      navigation.replace('MainTabs');
      return;
    }
  }, [selectedExpert, navigation]);

  // Handle automatic booking after adding money
  useEffect(() => {
    if (autoBook === 'true' && selectedExpert && accessToken) {
      logger.log('Auto-booking chat session after adding money', {
        component: 'BookSession.chat',
        action: 'useEffect',
        expertId: selectedExpert.id,
        hasAccessToken: !!accessToken
      });
      // First fetch updated user profile to get latest wallet balance
      handleAutoBookingWithFreshBalance();
    } else if (autoBook === 'true' && (!accessToken)) {
      logger.debug('Auto-booking triggered but waiting for access token', {
        component: 'BookSession.chat',
        action: 'useEffect',
        hasAccessToken: !!accessToken
      });
    }
  }, [autoBook, selectedExpert, accessToken]);

  // Function to handle auto-booking with fresh balance check
  const handleAutoBookingWithFreshBalance = async () => {
    try {
      logger.debug('Fetching updated user profile for fresh balance check', {
        component: 'BookSession.chat',
        action: 'handleAutoBookingWithFreshBalance'
      });
      
      // Check access token
      if (!accessToken) {
        logger.error('No access token found for profile refresh', {
          component: 'BookSession.chat',
          action: 'handleAutoBookingWithFreshBalance'
        });
        setErrorMessage('Authentication required. Please login again.');
        setErrorModalVisible(true);
        setTimeout(() => {
        navigation.replace('Auth', { screen: 'Login' });
        }, 2000);
        return;
      }

      // Fetch fresh user profile data
      const userData = await profileService.getUserProfile(accessToken);
      
      if (userData?.me) {
        logger.debug('Fresh user profile data received', {
          component: 'BookSession.chat',
          action: 'handleAutoBookingWithFreshBalance',
          userId: userData.me.userId
        });
        
        // Update Redux state with fresh data
        dispatch(setUserData({
          userId: userData.me.userId || '',
          firstName: userData.me.firstName || '',
          lastName: userData.me.lastName || '',
          dateOfBirth: userData.me.dateOfBirth || '',
          gender: userData.me.gender || '',
          email: userData.me.email || '',
          bio: userData.me.bio || '',
          cityId: userData.me.cityId || null,
          stateId: userData.me.stateId || null,
          countryId: userData.me.countryId || null,
          designation: userData.me.designation || '',
          yearsOfExperience: userData.me.yearsOfExperience || 0,
          currentOrganization: userData.me.currentOrganization || '',
          expertise: userData.me.expertise || null,
          linkedinLink: userData.me.linkedinLink || '',
          websiteLink: userData.me.websiteLink || '',
          xLink: userData.me.xLink || '',
          youtubeLink: userData.me.youtubeLink || '',
          instagramLink: userData.me.instagramLink || '',
          facebookLink: userData.me.facebookLink || '',
          chatRate: userData.me.chatRate || 0,
          videoRate: userData.me.videoRate || 0,
          wisetalkVerified: userData.me.wisetalkVerified || false,
          profileCompletion: userData.me.profileCompletion || null,
          wallet: userData.me.wallet || null,
          profilePicture: userData.me.profilePicture || null,
        }));
        
        logger.debug('Redux state updated with fresh data', {
          component: 'BookSession.chat',
          action: 'handleAutoBookingWithFreshBalance'
        });
        
        // Now check if the fresh balance is sufficient
        const freshBalance = userData.me.wallet?.[0]?.amount || 0;
        const requiredAmount = pendingBooking?.requiredAmount || 0;
        
        logger.debug('Fresh balance check', {
          component: 'BookSession.chat',
          action: 'handleAutoBookingWithFreshBalance',
          freshBalance: freshBalance,
          requiredAmount: requiredAmount
        });
        
        // Just update the balance, don't auto-book
        // Let the user manually click the booking button
        logger.log('Balance updated, user can now proceed with booking', {
          component: 'BookSession.chat',
          action: 'handleAutoBookingWithFreshBalance',
          freshBalance: freshBalance,
          requiredAmount: requiredAmount,
          isSufficient: freshBalance >= requiredAmount
        });
      } else {
        logger.error('No user profile data received from API', {
          component: 'BookSession.chat',
          action: 'handleAutoBookingWithFreshBalance'
        });
        setErrorMessage('Failed to fetch updated profile. Please try again.');
        setErrorModalVisible(true);
      }
    } catch (error) {
      logger.error('Error fetching fresh user profile', {
        component: 'BookSession.chat',
        action: 'handleAutoBookingWithFreshBalance',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      const errorMsg = extractErrorMessage(error);
      setErrorMessage(errorMsg);
      setErrorModalVisible(true);
    }
  };

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, []);

  const handleBackPress = () => {
    logger.log('Navigating back to home from booking summary', {
      component: 'BookSession.chat',
      action: 'handleBackPress'
    });
    // Clear all booking state when navigating back
    dispatch(clearPendingBooking());
    dispatch(resetBooking());
    navigation.replace('MainTabs');
  };

  // Check wallet balance before proceeding
  const checkWalletBalance = (requiredAmount: number): boolean => {
    const currentBalance = userData?.wallet?.[0]?.amount || 0;
    return currentBalance >= requiredAmount;
  };

  // Handle insufficient balance
  const handleInsufficientBalance = (requiredAmount: number) => {
    try {
      const currentBalance = userData?.wallet?.[0]?.amount || 0;
      logger.debug('Checking balance', {
        component: 'BookSession.chat',
        action: 'handleInsufficientBalance',
        requiredAmount: requiredAmount,
        currentBalance: currentBalance
      });
      
      // Store pending booking data for after add money
      if (selectedExpert) {
        dispatch(setPendingBooking({
          expert: selectedExpert,
          slot: selectedSlot || { userAvailabilityId: '', startTime: '', endTime: '' },
          sessionType: sessionType || 'chat',
          requiredAmount: requiredAmount
        }));
        logger.debug('Pending booking stored for after add money', {
          component: 'BookSession.chat',
          action: 'handleInsufficientBalance',
          expertId: selectedExpert.id
        });
      }
      
      dispatch(showInsufficientBalanceModal({ requiredAmount, currentBalance }));
    } catch (error) {
      logger.error('Error in handleInsufficientBalance', {
        component: 'BookSession.chat',
        action: 'handleInsufficientBalance',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  // Handle add money action
  const handleAddMoney = () => {
    dispatch(hideInsufficientBalanceModal());
    navigation.navigate('AddMoney');
  };

  // Handle direct booking with fresh balance (for auto-booking after adding money)
  const handleDirectBooking = async (freshBalance: number) => {
    if (!selectedExpert) {
      setErrorMessage('No expert selected');
      setErrorModalVisible(true);
      return;
    }

    // Calculate required amount based on session type
    const requiredAmount = sessionType === 'chat' 
      ? (selectedExpert?.chatRate || 1500)
      : (selectedExpert?.videoRate || 1500);

    logger.debug('Direct booking with fresh balance', {
      component: 'BookSession.chat',
      action: 'handleDirectBooking',
      freshBalance: freshBalance,
      requiredAmount: requiredAmount
    });

    // Double-check balance is sufficient
    if (freshBalance < requiredAmount) {
      logger.warn('Fresh balance is still insufficient for direct booking', {
        component: 'BookSession.chat',
        action: 'handleDirectBooking',
        freshBalance: freshBalance,
        requiredAmount: requiredAmount
      });
      dispatch(showInsufficientBalanceModal({ 
        requiredAmount, 
        currentBalance: freshBalance 
      }));
      return;
    }

    try {
      // Prepare mutation variables
      const variables: CreateUserSessionVariables = {
        sessionType: 'Text',
        startsAt: new Date().toISOString(), // For chat, use current time
        durationInMins: 15, // Default 15 minutes for chat
        expertId: parseFloat(selectedExpert.id)
      };

      logger.debug('Direct chat booking data', {
        component: 'BookSession.chat',
        action: 'handleDirectBooking',
        expertId: selectedExpert.id,
        sessionType: sessionType,
        requiredAmount: requiredAmount,
        freshBalance: freshBalance
      });

      // Check access token
      if (!accessToken) {
        setErrorMessage('Authentication required. Please login again.');
        setErrorModalVisible(true);
        setTimeout(() => {
        navigation.replace('Auth', { screen: 'Login' });
        }, 2000);
        return;
      }

      // Store expert and session data locally before clearing Redux
      setExpertNameForModal(selectedExpert?.name || '');
      setSessionTypeForModal(sessionType || 'Chat');

      // Create session
      setCreatingSession(true);
      const result = await sessionsService.createUserSession(variables, accessToken);

      logger.log('Chat session created successfully', {
        component: 'BookSession.chat',
        action: 'handleDirectBooking',
        hasUserSessionId: !!result?.createUserSession?.userSessionId
      });

      // Store session ID if available in the response
      let newSessionId = null;
      if (result?.createUserSession?.userSessionId) {
        newSessionId = result.createUserSession.userSessionId;
        logger.debug('New Chat Session ID', {
          component: 'BookSession.chat',
          action: 'handleDirectBooking',
          sessionId: newSessionId
        });
        setCurrentSessionId(newSessionId);
      }

      setCreatingSession(false);
      
      // Clear pending booking since it's now completed
      dispatch(clearPendingBooking());
      
      // Show success modal
      setShowSuccessModal(true);

    } catch (error) {
      logger.error('Error in direct chat booking', {
        component: 'BookSession.chat',
        action: 'handleDirectBooking',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      const errorMsg = extractErrorMessage(error);
      setErrorMessage(errorMsg);
      setErrorModalVisible(true);
      setCreatingSession(false);
    }
  };

  // Handle cancel action - just close the modal
  const handleCancel = () => {
    logger.log('Closing insufficient balance modal', {
      component: 'BookSession.chat',
      action: 'handleCancel'
    });
    dispatch(hideInsufficientBalanceModal());
  };

  const handleProceedToPayment = async () => {
    if (!selectedExpert) {
      setErrorMessage('No expert selected');
      setErrorModalVisible(true);
      return;
    }

    // Calculate required amount based on session type
    const requiredAmount = sessionType === 'chat' 
      ? (selectedExpert?.chatRate || 1500)
      : (selectedExpert?.videoRate || 1500);

    // Check wallet balance before proceeding
    if (!checkWalletBalance(requiredAmount)) {
      handleInsufficientBalance(requiredAmount);
      return;
    }

    try {
      setCreatingSession(true);

      // Store expert and session data locally before clearing Redux
      setExpertNameForModal(selectedExpert.name);
      setSessionTypeForModal(sessionType === 'chat' ? 'Chat' : 'Video');

      // For chat sessions, prepare simplified mutation variables
      const variables: CreateUserSessionVariables = {
        // Note: Not sending startsAt and durationInMins for chat sessions
        sessionType: sessionType === 'chat' ? 'Text' : 'Video',
        expertId: parseFloat(selectedExpert.id)
      };

      logger.debug('Chat session creation data', {
        component: 'BookSession.chat',
        action: 'handleProceedToPayment',
        sessionType: variables.sessionType,
        expertId: variables.expertId,
        requiredAmount: requiredAmount,
        currentBalance: userData?.wallet?.[0]?.amount || 0
      });

      // Check access token
      if (!accessToken) {
        setErrorMessage('Authentication required. Please login again.');
        setErrorModalVisible(true);
        setTimeout(() => {
        navigation.replace('Auth', { screen: 'Login' });
        }, 2000);
        return;
      }

      // Create session using sessions service
      const result = await sessionsService.createUserSession(variables, accessToken);

      logger.log('Chat session created successfully', {
        component: 'BookSession.chat',
        action: 'handleProceedToPayment',
        hasUserSessionId: !!result?.createUserSession?.userSessionId
      });

      // Store session ID if available in the response
      if (result?.createUserSession?.userSessionId) {
        const sessionId = result.createUserSession.userSessionId;
        setCurrentSessionId(sessionId);
        logger.debug('Session ID', {
          component: 'BookSession.chat',
          action: 'handleProceedToPayment',
          sessionId: sessionId
        });
      }

      setCreatingSession(false);
      
      // Show success modal
      setShowSuccessModal(true);

    } catch (error) {
      logger.error('Error creating chat session', {
        component: 'BookSession.chat',
        action: 'handleProceedToPayment',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      const errorMsg = extractErrorMessage(error);
      setErrorMessage(errorMsg);
      setErrorModalVisible(true);
      setCreatingSession(false);
    }
  };

  const handleViewSessionDetails = () => {
    setShowSuccessModal(false);
    logger.debug('View session details', {
      component: 'BookSession.chat',
      action: 'handleViewSessionDetails',
      sessionId: currentSessionId
    });
    if (currentSessionId) {
      // Use replace to remove summary page from stack
      navigation.replace('SessionDetail', { id: currentSessionId });
    } else {
      navigation.replace('MainTabs', { screen: 'Chat' });
    }
  };

  const handleCloseModal = () => {
    setShowSuccessModal(false);
    navigation.replace('MainTabs', { screen: 'Chat' });
  };

  const handleViewTerms = () => {
    navigation.navigate('TermsOfService');
  };

  const handleViewRefundPolicy = () => {
    navigation.navigate('RefundPolicy');
  };

  // Format booking details for chat session (hardcoded 3 days)
  const formatChatBookingDetails = () => {
    const today = new Date();
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + 3);
    
    const formatDateWithOrdinal = (date: Date) => {
      const day = date.getDate();
      const month = date.toLocaleDateString('en-US', { month: 'long' });
      const year = date.getFullYear();
      const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
      
      // Add ordinal suffix to day
      const getOrdinal = (n: number) => {
        const s = ["th", "st", "nd", "rd"];
        const v = n % 100;
        return n + (s[(v - 20) % 10] || s[v] || s[0]);
      };
      
      return `${getOrdinal(day)} ${month} ${year} ( ${weekday} )`;
    };

    return {
      dateRange: `${formatDateWithOrdinal(today)} - ${formatDateWithOrdinal(endDate)}`,
      duration: '3 days',
      sessionType: 'Chat'
    };
  };

  const bookingDetails = formatChatBookingDetails();
  const chatRate = selectedExpert?.chatRate || 1500; // Use expert's chat rate or default

  if (!selectedExpert) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>No expert selected</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={[styles.backIcon, { tintColor: COLORS.titleWhite }]} />
          <Text style={styles.headerTitle}>Booking Summary</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Expert Profile Section */}
        <View style={styles.expertSection}>
            <View style={styles.expertProfile}>
              <View style={styles.avatarContainer}>
                {selectedExpert.avatar ? (
                  <Image source={{ uri: selectedExpert.avatar }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.buttonBackground }]}>
                    <Icon name="person" size={40} color={COLORS.textWhite} />
                  </View>
                )}
              </View>
            <View style={styles.expertInfo}>
              <View style={styles.nameContainer}>
                <Text style={styles.expertName}>{selectedExpert.name}</Text>
                {selectedExpert.wisetalkVerified && (
                  <Image 
                    source={BadgeImage} 
                    style={[styles.verifiedIcon, { tintColor: COLORS.buttonBackground }]} 
                  />
                )}
              </View>
              <Text style={styles.slotText}>(Host)</Text>
            </View>
          </View>
        </View>

        {/* Session Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Session Info</Text>
          <View style={styles.infoRow}>
            <Text style={styles.labelText}>Date:</Text>
            <Text style={styles.valueText}>{bookingDetails?.dateRange}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.labelText}>Duration:</Text>
            <Text style={styles.valueText}>{bookingDetails?.duration}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.labelText}>Session Type:</Text>
            <Text style={styles.valueText}>{bookingDetails?.sessionType}</Text>
          </View>
        </View>

        {/* Payment Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment Info</Text>
          <View style={styles.infoRow}>
            <Text style={styles.labelText}>Price Per Session:</Text>
            <Text style={styles.priceText}>₹{chatRate}</Text>
          </View>
          {sessionType === 'chat' && (
            <>
              <View style={styles.infoRow}>
                <Text style={styles.labelText}>Selected Duration:</Text>
                <Text style={styles.priceText}>{bookingDetails?.duration}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.labelText}>Total Amount:</Text>
                <Text style={styles.priceText}>₹{chatRate}</Text>
              </View>
            </>
          )}
          {sessionType === 'video' && (
            <View style={styles.infoRow}>
              <Text style={styles.labelText}>Total Amount:</Text>
              <Text style={styles.priceText}>₹{selectedExpert?.videoRate || chatRate}</Text>
            </View>
          )}
          <Text style={styles.disclaimerText}>
            {sessionType === 'chat' 
              ? `Chat Session price is calculated based on ₹${chatRate} per ${bookingDetails?.duration}. You can start chatting with this expert immediately. Your chat access will remain valid for ${bookingDetails?.duration} from the time of booking. Once this period ends, the session will expire and further messages will require a new booking.`
              : `Video Session is scheduled for ${bookingDetails?.duration} on ${bookingDetails?.dateRange}. Please join the session at the scheduled time.`
            }
          </Text>
        </View>

        {/* Terms & Conditions */}
        <View style={styles.policyRow}>
          <Text style={styles.policyText}>Terms & Conditions: </Text>
          <TouchableOpacity onPress={handleViewTerms}>
            <Text style={styles.policyLink}>View Policy</Text>
          </TouchableOpacity>
        </View>

        {/* Refund & Cancellation */}
        <View style={styles.policyRow}>
          <Text style={styles.policyText}>Refund & Cancellation: </Text>
          <TouchableOpacity onPress={handleViewRefundPolicy}>
            <Text style={styles.policyLink}>View Policy</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Bottom Button */}
      <View style={styles.bottomContainer}>
        <FilledButton
          title={creatingSession ? "Creating Session..." : "Proceed to Payment"}
          onPress={handleProceedToPayment}
          disabled={creatingSession}
        />
      </View>

      <SessionCreatedModal
        visible={showSuccessModal}
        onClose={handleCloseModal}
        onViewDetails={handleViewSessionDetails}
        expertName={expertNameForModal}
        sessionType={sessionTypeForModal}
      />

      {/* Insufficient Balance Modal */}
      <InsufficientBalanceModal
        visible={showModal}
        onClose={handleCancel}
        onAddMoney={handleAddMoney}
        requiredAmount={requiredAmount}
        currentBalance={currentBalance}
        sessionType={sessionType || 'chat'}
      />

      {/* Error Modal */}
      <NoticeModal
        visible={errorModalVisible}
        onClose={() => setErrorModalVisible(false)}
        message={errorMessage}
        type="error"
        title="Error"
      />

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 18,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backButton: {
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIcon: {
    width: 12,
    height: 20,
  },
  headerTitle: {
    color: COLORS.titleWhite,
    fontSize: 22,
    letterSpacing: 0.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  expertSection: {
    marginTop: 10,
    marginBottom: 24,
  },
  expertProfile: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 16,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: COLORS.buttonBackground,
  },
  badge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
  },
  expertInfo: {
    flex: 1,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  expertName: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '500',
    marginRight: 6,
  },
  verifiedIcon: {
    width: 16,
    height: 16,
  },
  slotText: {
    color: COLORS.labelText,
    fontSize: 14,
    marginTop: -4,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 8,
  },
  labelText: {
    color: COLORS.labelText,
    fontSize: 12,
    flexShrink: 0,
  },
  valueText: {
    color: COLORS.supportText,
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  priceText: {
    color: COLORS.supportText,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
    flex: 1,
  },
  disclaimerText: {
    color: COLORS.supportText,
    fontSize: 10,
    lineHeight: 16,
  },
  highlightText: {
    color: COLORS.supportText,
    fontWeight: '600',
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  policyText: {
    color: COLORS.textValue,
    fontSize: 14,
  },
  policyLink: {
    color: '#2759EF',
    fontSize: 14,
    fontWeight: '500',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: COLORS.supportText,
    fontSize: 16,
  },
  bottomContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
});

export default ChatBookingPage; 


