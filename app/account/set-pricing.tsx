import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useState } from 'react';
import { BackHandler, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BackImage, WarningImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import SmFilledButton from '../../src/components/ui/buttons/SmFilledButton';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import PricingSuccessModal from '../../src/components/ui/modal/PricingSuccessModal';
import { COLORS } from '../../src/constants/Colors';
import useAvailability from '../../src/hooks/useAvailability';
import { Expertise } from '../../src/interfaces/profile.interface';
import { UserState } from '../../src/interfaces/slices.interface';
import { getProfileService } from '../../src/services';
import { setUserData } from '../../src/store/slices/userSlice';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

export default function SetPricing() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const userData = useSelector((state: RootState) => state.user as UserState);
  const { availabilities } = useAvailability();
  
  const [chatPricing, setChatPricing] = useState(userData.chatRate ? userData.chatRate.toString() : '');
  const [videoPricing, setVideoPricing] = useState(userData.videoRate ? userData.videoRate.toString() : '');
  const [loading, setLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  
  // Modal states
  const [isProfileIncompleteModalVisible, setIsProfileIncompleteModalVisible] = useState(false);
  const [isVerificationSuggestionModalVisible, setIsVerificationSuggestionModalVisible] = useState(false);
  const [isAvailabilityModalVisible, setIsAvailabilityModalVisible] = useState(false);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [noticeModal, setNoticeModal] = useState({ visible: false, message: '', title: '', type: 'error' as 'error' | 'success' | 'info' });
  
  // Track initial values to detect changes
  const [initialChatPricing, setInitialChatPricing] = useState(userData.chatRate ? userData.chatRate.toString() : '');
  const [initialVideoPricing, setInitialVideoPricing] = useState(userData.videoRate ? userData.videoRate.toString() : '');
  
  // Update initial values when Redux store updates
  useEffect(() => {
    if (userData.chatRate !== undefined && userData.chatRate !== null) {
      setInitialChatPricing(userData.chatRate.toString());
    }
    if (userData.videoRate !== undefined && userData.videoRate !== null) {
      setInitialVideoPricing(userData.videoRate.toString());
    }
  }, [userData.chatRate, userData.videoRate]);
  
  // Check if there are unsaved changes
  const hasUnsavedChanges = () => {
    return chatPricing !== initialChatPricing || videoPricing !== initialVideoPricing;
  };
  
  const profileService = getProfileService();

  // Check if user profile is complete (80% completion required)
  const isProfileComplete = () => {
    const completion = userData?.profileCompletion || 0;
    return completion >= 80;
  };

  // Check if user is verified
  const isUserVerified = () => {
    return userData?.wisetalkVerified === true;
  };

  // Check if user has set availability
  const hasAvailabilitySet = () => {
    return availabilities.length > 0;
  };

  // No initial fetching - just show default values

  // Handle Android back button
  useEffect(() => {
    const backAction = () => {
      if (hasUnsavedChanges()) {
        setShowDiscardModal(true);
        return true; // Prevent default behavior
      }
      return false; // Allow default behavior
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);

    return () => backHandler.remove();
  }, [chatPricing, videoPricing, initialChatPricing, initialVideoPricing]);

  const handleSave = async () => {
    // Validate that both pricing fields have values
    if (!chatPricing || chatPricing.trim() === '') {
      setNoticeModal({ visible: true, message: 'Please enter a chat session pricing', title: 'Required Field', type: 'error' });
      return;
    }

    if (!videoPricing || videoPricing.trim() === '') {
      setNoticeModal({ visible: true, message: 'Please enter a video session pricing', title: 'Required Field', type: 'error' });
      return;
    }

    // Validate that pricing values are positive numbers
    const chatRate = parseFloat(chatPricing);
    const videoRate = parseFloat(videoPricing);

    if (isNaN(chatRate) || chatRate <= 0) {
      setNoticeModal({ visible: true, message: 'Please enter a valid chat session pricing greater than 0', title: 'Invalid Input', type: 'error' });
      return;
    }

    if (isNaN(videoRate) || videoRate <= 0) {
      setNoticeModal({ visible: true, message: 'Please enter a valid video session pricing greater than 0', title: 'Invalid Input', type: 'error' });
      return;
    }

    // Check profile completion first
    if (!isProfileComplete()) {
      setIsProfileIncompleteModalVisible(true);
      return;
    }

    // Check verification status
    if (!isUserVerified()) {
      setIsVerificationSuggestionModalVisible(true);
      return;
    }

    // Check availability if not set
    if (!hasAvailabilitySet()) {
      setIsAvailabilityModalVisible(true);
      return;
    }

    // If all checks pass, proceed with actual save
    await performSave();
  };

  const handlePer3Days = async () => {
    if (!chatPricing || chatPricing.trim() === '') {
      setNoticeModal({ visible: true, message: 'Please enter a chat rate first', title: 'Required Field', type: 'error' });
      return;
    }

    const chatRate = parseFloat(chatPricing);
    if (isNaN(chatRate) || chatRate <= 0) {
      setNoticeModal({ visible: true, message: 'Please enter a valid chat rate greater than 0', title: 'Invalid Input', type: 'error' });
      return;
    }

    await performSave(true, false);
  };

  const handlePer15Mins = async () => {
    if (!videoPricing || videoPricing.trim() === '') {
      setNoticeModal({ visible: true, message: 'Please enter a video rate first', title: 'Required Field', type: 'error' });
      return;
    }

    const videoRate = parseFloat(videoPricing);
    if (isNaN(videoRate) || videoRate <= 0) {
      setNoticeModal({ visible: true, message: 'Please enter a valid video rate greater than 0', title: 'Invalid Input', type: 'error' });
      return;
    }

    await performSave(false, true);
  };

  const performSave = async (saveChat?: boolean, saveVideo?: boolean) => {
    const accessToken = await AsyncStorage.getItem('accessToken');
    if (!accessToken) {
      setNoticeModal({ visible: true, message: 'Please log in again', title: 'Error', type: 'error' });
      return;
    }

    // Validate input
    const chatRate = parseFloat(chatPricing);
    const videoRate = parseFloat(videoPricing);

    if (chatPricing && (isNaN(chatRate) || chatRate <= 0)) {
      setNoticeModal({ visible: true, message: 'Please enter a valid chat rate greater than 0', title: 'Invalid Input', type: 'error' });
      return;
    }

    if (videoPricing && (isNaN(videoRate) || videoRate <= 0)) {
      setNoticeModal({ visible: true, message: 'Please enter a valid video rate greater than 0', title: 'Invalid Input', type: 'error' });
      return;
    }

    try {
      setLoading(true);
      logger.log('Saving pricing', {
        component: 'Account.set-pricing',
        action: 'handleSave',
        chatRate: chatRate,
        videoRate: videoRate
      });

      // Prepare the payload with current user data + new rates
      const payload = {
        firstName: userData.firstName || '',
        lastName: userData.lastName || '',
        gender: userData.gender || '',
        email: userData.email || '',
        dateOfBirth: userData.dateOfBirth || undefined,
        bio: userData.bio || undefined,
        city: userData.city || undefined,
        state: userData.state || undefined,
        country: userData.country || undefined,
        designation: userData.designation || undefined,
        yearsOfExperience: userData.yearsOfExperience || undefined,
        currentOrganization: userData.currentOrganization || undefined,
        expertise: userData.expertise?.map((e: Expertise) => e.expertiseId) || [],
        linkedinLink: userData.linkedinLink || undefined,
        xLink: userData.xLink || undefined,
        youtubeLink: userData.youtubeLink || undefined,
        instagramLink: userData.instagramLink || undefined,
        facebookLink: userData.facebookLink || undefined,
        chatRate: chatPricing ? parseFloat(chatPricing) : 0,
        videoRate: videoPricing ? parseFloat(videoPricing) : 0,
      };

      const response = await profileService.updateUserInfo(payload, accessToken);

      if (response?.updateUserInfo) {
        logger.log('Pricing updated successfully', {
          component: 'Account.set-pricing',
          action: 'handleSave',
          chatRate: response.updateUserInfo.chatRate,
          videoRate: response.updateUserInfo.videoRate
        });
        
        // Update Redux store
        dispatch(setUserData({
          chatRate: response.updateUserInfo.chatRate,
          videoRate: response.updateUserInfo.videoRate,
          wallet: response.updateUserInfo.wallet || null,
        }));

        // Show success modal only when saving all (not for individual saves)
        if (!saveChat && !saveVideo) {
          setShowSuccessModal(true);
        }
      }
    } catch (error) {
      logger.error('Error updating pricing', {
        component: 'Account.set-pricing',
        action: 'handleSave',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      setNoticeModal({ visible: true, message: 'Failed to update pricing. Please try again.', title: 'Error', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleModalClose = () => {
    setShowSuccessModal(false);
    navigation.goBack();
  };

  const handleNoticeModalClose = () => {
    setNoticeModal({ visible: false, message: '', title: '', type: 'error' });
  };

  // Modal handlers
  const handleProfileIncompleteModalClose = () => {
    setIsProfileIncompleteModalVisible(false);
  };

  const handleCompleteProfile = () => {
    setIsProfileIncompleteModalVisible(false);
    navigation.navigate('ProfileEdit');
  };

  const handleVerificationSuggestionModalClose = () => {
    setIsVerificationSuggestionModalVisible(false);
  };

  const handleVerifyProfile = () => {
    setIsVerificationSuggestionModalVisible(false);
    navigation.navigate('AddBadgeVerification');
  };

  const handleSkipVerification = () => {
    setIsVerificationSuggestionModalVisible(false);
    // Continue with save after skipping verification, but check availability first
    if (!hasAvailabilitySet()) {
      setIsAvailabilityModalVisible(true);
      return;
    }
    performSave();
  };

  const handleSetAvailability = () => {
    setIsAvailabilityModalVisible(false);
    navigation.navigate('SetAvailability');
  };

  const handleSkipAvailability = () => {
    setIsAvailabilityModalVisible(false);
    // Continue with save after skipping availability
    performSave();
  };

  const handleBackPress = () => {
    if (hasUnsavedChanges()) {
      setShowDiscardModal(true);
    } else {
      navigation.goBack();
    }
  };

  const handleDiscardConfirm = () => {
    setShowDiscardModal(false);
    navigation.goBack();
  };

  const handleDiscardCancel = () => {
    setShowDiscardModal(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Set Pricing</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {/* Chat Pricing Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Chat Session Pricing</Text>
          <View style={styles.inputContainer}>
            <View style={styles.inputWrapper}>
              <View style={styles.inputWithCurrency}>
                <Text style={styles.currencySymbol}>₹</Text>
                <TextInput
                  style={styles.priceInput}
                  value={chatPricing}
                  onChangeText={setChatPricing}
                  placeholder="Enter chat rate"
                  placeholderTextColor={COLORS.placeholder}
                  keyboardType="numeric"
                />
              </View>
            </View>
            <View>
              <SmFilledButton
                title="Per 3 days"
                onPress={handlePer3Days}
                disabled={loading}
                style={{ borderRadius: 16, backgroundColor: '#DBD3FF', paddingVertical: 16 }}
                textStyle={{ color: COLORS.buttonBackground, fontSize: 14, fontWeight: '500' }}
              />
            </View>
          </View>
          <View style={styles.noteContainer}>
            <Text style={styles.noteLabel}>Note:</Text>
            <Text style={styles.noteText}>
              Set the price for your chat session. Once booked, the seeker can chat with you <Text style={styles.noteTextBold}>for 3 days without any additional charge.</Text>
            </Text>
          </View>
        </View>

        {/* Video Session Pricing Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Video Session Pricing</Text>
          <View style={styles.inputContainer}>
            <View style={styles.inputWrapper}>
              <View style={styles.inputWithCurrency}>
                <Text style={styles.currencySymbol}>₹</Text>
                <TextInput
                  style={styles.priceInput}
                  value={videoPricing}
                  onChangeText={setVideoPricing}
                  placeholder="Enter video rate"
                  placeholderTextColor={COLORS.placeholder}
                  keyboardType="numeric"
                />
              </View>
            </View>
            <View>
              <SmFilledButton
                title="Per 15 mins"
                onPress={handlePer15Mins}
                disabled={loading}
                style={{ borderRadius: 16, backgroundColor: '#DBD3FF', paddingVertical: 16 }}
                textStyle={{ color: COLORS.buttonBackground, fontSize: 14, fontWeight: '500' }}
              />
            </View>
          </View>
          <View style={styles.noteContainer}>
            <Text style={styles.noteLabel}>Note:</Text>
            <Text style={styles.noteText}>
              Set your price <Text style={styles.noteTextBold}>for a 15-minute video session.</Text> The final cost will scale based on the duration selected by the seeker.
            </Text>
          </View>
        </View>
      </View>

      {/* Save Button */}
      <View style={styles.buttonContainer}>
        <FilledButton
          title={loading ? "Saving..." : "Save"}
          onPress={handleSave}
          disabled={loading}
        />
      </View>

      {/* Success Modal */}
      <PricingSuccessModal
        visible={showSuccessModal}
        onClose={handleModalClose}
        chatRate={chatPricing}
        videoRate={videoPricing}
      />

      {/* Notice Modal for Validation Errors */}
      <NoticeModal
        visible={noticeModal.visible}
        onClose={handleNoticeModalClose}
        message={noticeModal.message}
        title={noticeModal.title}
        type={noticeModal.type}
      />

      {/* Profile Incomplete Modal */}
      {isProfileIncompleteModalVisible && (
        <View style={styles.modalOverlay}>
          <View style={styles.profileIncompleteModal}>
            <View style={styles.profileIncompleteHeader}>
              <Image source={WarningImage} style={styles.warningIcon} />
              <Text style={styles.profileIncompleteTitle}>Complete Your Profile First</Text>
            </View>
            
            <View style={styles.profileIncompleteContent}>
              <Text style={styles.profileIncompleteDescription}>
                To set your pricing, your profile must be at least{'\n'}80% complete & set you availability as well.{'\n'}A complete profile builds trust, increases your{'\n'}chances of bookings, and helps you get verified{'\n'}faster.
              </Text>
            </View>
            
            <TouchableOpacity 
              style={styles.completeProfileButton}
              onPress={handleCompleteProfile}
            >
              <Text style={styles.completeProfileButtonText}>Complete Your Profile</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.cancelButton}
              onPress={handleProfileIncompleteModalClose}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Verification Suggestion Modal */}
      {isVerificationSuggestionModalVisible && (
        <View style={styles.modalOverlay}>
          <View style={styles.verificationSuggestionModal}>
            <View style={styles.verificationSuggestionHeader}>
              <Image source={WarningImage} style={styles.warningIcon} />
              <Text style={styles.verificationSuggestionTitle}>Verify Your Profile</Text>
            </View>
            
            <View style={styles.verificationSuggestionContent}>
              <Text style={styles.verificationSuggestionDescription}>
                To set your pricing , get your profile verified &{'\n'}set you availability as well.{'\n'}A complete profile builds trust, increases your{'\n'}chances of bookings.
              </Text>
            </View>
            
            <TouchableOpacity 
              style={styles.verifyProfileButton}
              onPress={handleVerifyProfile}
            >
              <Text style={styles.verifyProfileButtonText}>Verify Your Profile</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.skipButton}
              onPress={handleSkipVerification}
            >
              <Text style={styles.skipButtonText}>Skip</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Set Availability Modal */}
      {isAvailabilityModalVisible && (
        <View style={styles.modalOverlay}>
          <View style={styles.availabilityModal}>
            <View style={styles.availabilityHeader}>
              <Image source={WarningImage} style={styles.warningIcon} />
              <Text style={styles.availabilityTitle}>Set Your Availability</Text>
            </View>
            
            <View style={styles.availabilityContent}>
              <Text style={styles.availabilityDescription}>
                After setting your availability, please set your{'\n'}pricing as well.{'\n'}A complete profile builds trust, increases your{'\n'}chances of bookings, and ensures seekers can{'\n'}book sessions with you.
              </Text>
            </View>
            
            <TouchableOpacity 
              style={styles.setAvailabilityButton}
              onPress={handleSetAvailability}
            >
              <Text style={styles.setAvailabilityButtonText}>Set Availability</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.skipAvailabilityButton}
              onPress={handleSkipAvailability}
            >
              <Text style={styles.skipAvailabilityButtonText}>Skip</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Discard Changes Modal */}
      {showDiscardModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.discardModal}>
            <View style={styles.discardModalHeader}>
              <Image source={WarningImage} style={styles.warningIcon} />
              <Text style={styles.discardModalTitle}>Discard Changes?</Text>
            </View>
            
            <View style={styles.discardModalContent}>
              <Text style={styles.discardModalDescription}>
                Your changes haven't been saved.{'\n'}Are you sure you want to exit without saving?
              </Text>
            </View>
            
            <TouchableOpacity 
              style={styles.discardConfirmButton}
              onPress={handleDiscardConfirm}
            >
              <Text style={styles.discardConfirmButtonText}>Exit Without Saving</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.discardCancelButton}
              onPress={handleDiscardCancel}
            >
              <Text style={styles.discardCancelButtonText}>Continue Editing</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIcon: {
    width: 12,
    height: 20,
    tintColor: COLORS.textWhite,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '500',
    color: COLORS.titleWhite,
    marginLeft: 18,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 4,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.titleWhite,
    marginBottom: 10,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 10,
  },
  inputWrapper: {
    flex: 1,
    marginRight: 12,
  },
  customInputContainer: {
    marginTop: -40, // Offset the built-in margin from CustomInput
  },
  inputWithCurrency: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBackground,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  currencySymbol: {
    fontSize: 18,
    color: COLORS.textWhite,
    paddingLeft: 16,
    paddingRight: 4,
  },
  priceInput: {
    flex: 1,
    backgroundColor: 'transparent',
    color: COLORS.textWhite,
    paddingVertical: 14,
    paddingRight: 16,
    fontSize: 16,
  },
  noteContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  noteLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.titleWhite,
    marginRight: 8,
  },
  noteText: {
    fontSize: 12,
    color: COLORS.supportText,
    flex: 1,
    lineHeight: 18,
  },
  noteTextBold: {
    fontSize: 12,
    color: COLORS.textValue,
    fontWeight: '600',
  },
  buttonContainer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  // Modal Styles
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(16, 11, 37, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  warningIcon: {
    width: 20,
    height: 20,
    marginRight: 2,
    tintColor: '#FFB800',
  },
  // Profile Incomplete Modal Styles
  profileIncompleteModal: {
    width: 360,
    backgroundColor: '#170E3B',
    borderRadius: 24,
    padding: 24,
  },
  profileIncompleteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  profileIncompleteTitle: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
    marginLeft: 12,
    textAlign: 'center',
  },
  profileIncompleteContent: {
    marginBottom: 24,
  },
  profileIncompleteDescription: {
    color: COLORS.titleWhite,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  completeProfileButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  completeProfileButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  cancelButton: {
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
  },
  // Verification Suggestion Modal Styles
  verificationSuggestionModal: {
    width: 360,
    backgroundColor: '#170E3B',
    borderRadius: 24,
    padding: 24,
  },
  verificationSuggestionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  verificationSuggestionTitle: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
    marginLeft: 12,
    textAlign: 'center',
  },
  verificationSuggestionContent: {
    marginBottom: 24,
  },
  verificationSuggestionDescription: {
    color: COLORS.titleWhite,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  verifyProfileButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  verifyProfileButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  skipButton: {
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  skipButtonText: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
  },
  // Set Availability Modal Styles
  availabilityModal: {
    width: 360,
    backgroundColor: '#170E3B',
    borderRadius: 24,
    padding: 24,
  },
  availabilityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  availabilityTitle: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
    marginLeft: 12,
    textAlign: 'center',
  },
  availabilityContent: {
    marginBottom: 24,
  },
  availabilityDescription: {
    color: COLORS.titleWhite,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  setAvailabilityButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  setAvailabilityButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  skipAvailabilityButton: {
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  skipAvailabilityButtonText: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
  },
  // Discard Modal Styles
  discardModal: {
    width: 360,
    backgroundColor: '#170E3B',
    borderRadius: 24,
    padding: 24,
  },
  discardModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  discardModalTitle: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
    marginLeft: 12,
    textAlign: 'center',
  },
  discardModalContent: {
    marginBottom: 24,
  },
  discardModalDescription: {
    color: COLORS.titleWhite,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  discardConfirmButton: {
    // backgroundColor: '#FF6B6B',
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  discardConfirmButtonText: {
    color: COLORS.textWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  discardCancelButton: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    paddingVertical: 8,
  },
  discardCancelButtonText: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
  },
}); 