import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BackImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import Chip from '../../src/components/ui/chips/Chip';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import WithdrawalSuccessModal from '../../src/components/ui/modal/WithdrawalSuccessModal';
import { COLORS } from '../../src/constants/Colors';
import { getBankDetailsService, getProfileService } from '../../src/services';
import { setUserData } from '../../src/store/slices/userSlice';
import { clearWithdrawalData } from '../../src/store/slices/withdrawalSlice';
import { RootState } from '../../src/store/store';

export default function WithdrawMoney() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [inputAmount, setInputAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const [notice, setNotice] = useState({
    visible: false,
    message: '',
    title: '',
    type: 'error' as 'success' | 'error' | 'info'
  });

  const bankDetailsService = getBankDetailsService();
  const profileService = getProfileService();
  const userState = useSelector((state: RootState) => state.user);
  const withdrawalState = useSelector((state: RootState) => state.withdrawal);

  // ---------------- Amount Options ----------------
  const getAmountOptions = () => {
    const walletAmount = userState.wallet?.[0]?.amount || 0;
    const baseOptions = [200, 500, 1000, 1200, 2000, 2500, 5000];

    const availableOptions = baseOptions.filter(
      amount => amount <= walletAmount && amount < 10000
    );

    if (availableOptions.length === 0) {
      if (walletAmount > 0 && walletAmount < 200 && walletAmount < 10000) {
        return [walletAmount];
      }
      return [];
    }

    return availableOptions;
  };

  const amountOptions = getAmountOptions();

  // ---------------- Refresh Profile ----------------
  const refreshUserProfile = async () => {
    try {
      const accessToken = await AsyncStorage.getItem('accessToken');
      if (!accessToken) return;

      const userData = await profileService.getUserProfile(accessToken);
      if (userData?.me) {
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
      }
    } catch {}
  };

  useFocusEffect(
    useCallback(() => {
      setSelectedAmount(null);
      setInputAmount('');
      setLoading(false);
      refreshUserProfile();
    }, [withdrawalState.selectedBankDetails])
  );

  // ---------------- Amount Entry ----------------
  const handleAmountSelect = (amount: number) => {
    setSelectedAmount(amount);
    setInputAmount(amount.toString());
  };

  const handleInputChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    const numericValue = cleaned ? parseInt(cleaned, 10) : null;

    setInputAmount(cleaned);
    setSelectedAmount(numericValue);
  };

  // ---------------- Notice ----------------
  const showNotice = (title: string, message: string, type: 'success' | 'error' | 'info' = 'error') => {
    setNotice({ visible: true, title, message, type });
  };

  // ---------------- Withdraw Confirmation Flow ----------------

  const onPressWithdrawButton = () => {
    if (!selectedAmount) {
      showNotice("Invalid Amount", "Please enter a valid withdrawal amount.", "error");
      return;
    }
    setShowConfirmModal(true);
  };

  const confirmProceedWithdrawal = () => {
    setShowConfirmModal(false);
    handleWithdrawMoney();
  };

  const cancelWithdrawal = () => {
    setShowConfirmModal(false);
  };

  // ---------------- Withdraw Money API ----------------
  const handleWithdrawMoney = async () => {
    const walletAmount = userState.wallet?.[0]?.amount || 0;

    if (!selectedAmount || selectedAmount < 1) {
      showNotice('Invalid Amount', 'Please enter a valid amount.', 'error');
      return;
    }

    if (selectedAmount >= 10000) {
      showNotice('Amount Limit Exceeded', 'Withdrawal must be under ₹10,000.', 'error');
      return;
    }

    const selectedBank = withdrawalState.selectedBankDetails;
    if (!selectedBank) {
      showNotice('Error', 'No bank selected. Go back and select a bank account.', 'error');
      return;
    }

    if (selectedAmount > walletAmount) {
      showNotice('Error', `Insufficient balance. Your balance: ₹${walletAmount}.`, 'error');
      return;
    }

    if (selectedAmount < 100) {
      showNotice('Invalid Amount', 'Minimum withdrawal amount is ₹100.', 'error');
      return;
    }

    try {
      setLoading(true);
      const accessToken = await AsyncStorage.getItem('accessToken');
      if (!accessToken) {
        showNotice('Error', 'Login required.', 'error');
        return;
      }

      const payload = {
        userBankDetailsId: parseInt(selectedBank.userBankDetailsId),
        walletId: parseInt(userState.wallet?.[0]?.walletId || '0'),
        currency: userState.wallet?.[0]?.currency || 'INR',
        amount: selectedAmount,
      };

      const response = await bankDetailsService.createWithdrawalRequest(payload, accessToken);

      if (response?.createWithdrawalRequest?.success) {
        setShowSuccessModal(true);
      } else {
        showNotice('Withdrawal Failed', response?.createWithdrawalRequest?.message || 'Try again later.', 'error');
      }
    } catch (error: any) {
      showNotice('Error', 'Failed to create withdrawal request.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    dispatch(clearWithdrawalData());
    refreshUserProfile();
    navigation.goBack();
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
    logger.log('Navigating back from withdraw money page', {
      component: 'Account.withdraw-money',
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
          <Text style={styles.headerTitle}>Withdraw Money</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <View style={styles.content}>
        <View style={styles.walletBalanceSection}>
          <Text style={styles.walletBalanceLabel}>Available Balance</Text>
          <Text style={styles.walletBalanceAmount}>₹ {userState.wallet?.[0]?.amount || 0}</Text>
        </View>

        <View style={styles.amountSection}>
          <Text style={styles.amountLabel}>Amount</Text>
          <TextInput
            style={[
              styles.amountInput,
              selectedAmount !== null && selectedAmount >= 10000 ? styles.amountInputError : null
            ]}
            placeholder="Type here"
            placeholderTextColor="#8884"
            value={inputAmount}
            onChangeText={handleInputChange}
            keyboardType="numeric"
            maxLength={7}
            textAlign="center"
          />
          {selectedAmount && selectedAmount >= 10000 && (
            <Text style={styles.warningText}>
              Maximum withdrawal per transaction is under ₹10,000
            </Text>
          )}
        </View>

        <View style={styles.amountChipsContainer}>
          {amountOptions.length > 0 ? (
            amountOptions.map(amount => (
              <TouchableOpacity key={amount} onPress={() => handleAmountSelect(amount)}>
                <Chip
                  label={amount.toString()}
                  style={selectedAmount === amount ? styles.selectedChip : styles.chip}
                />
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.noOptionsContainer}>
              <Text style={styles.noOptionsText}>
                {userState.wallet?.[0]?.amount === 0
                  ? 'No balance available'
                  : 'Balance too low for quick selection'}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Withdraw Button */}
      <View style={styles.buttonContainer}>
        <FilledButton
          title={
            loading
              ? ''
              : (userState.wallet?.[0]?.amount || 0) < 100
              ? 'Insufficient Balance'
              : 'Withdraw Money'
          }
          onPress={onPressWithdrawButton}
          disabled={
            loading ||
            (userState.wallet?.[0]?.amount || 0) < 100 ||
            (selectedAmount !== null && selectedAmount >= 10000)
          }
        />

        {loading && (
          <ActivityIndicator
            color="#fff"
            style={{ position: 'absolute', alignSelf: 'center', top: 16 }}
          />
        )}
      </View>

      {/* Confirmation Modal */}
      <Modal
        transparent
        visible={showConfirmModal}
        animationType="fade"
        onRequestClose={cancelWithdrawal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModal}>
            <Text style={styles.confirmTitle}>Confirm Withdrawal</Text>

            <Text style={styles.confirmMessage}>
              Are you sure you want to proceed with withdrawal?
            </Text>

            <TouchableOpacity
              style={styles.confirmButton}
              onPress={confirmProceedWithdrawal}
            >
              <Text style={styles.confirmButtonText}>Proceed</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={cancelWithdrawal}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Notice Modal */}
      <NoticeModal
        visible={notice.visible}
        onClose={() =>
          setNotice({ visible: false, message: '', title: '', type: 'error' })
        }
        title={notice.title}
        message={notice.message}
        type={notice.type}
      />

      {/* Success Modal */}
      <WithdrawalSuccessModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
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
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 80 },
  walletBalanceSection: { alignItems: 'center', marginBottom: 20 },
  walletBalanceLabel: { fontSize: 16, color: COLORS.textWhite },
  walletBalanceAmount: { fontSize: 36, fontWeight: '600', color: '#E3DDFD' },
  amountSection: { alignItems: 'center', marginBottom: 60 },
  amountLabel: { fontSize: 18, color: COLORS.textWhite },
  amountInput: {
    fontSize: 36,
    fontWeight: '600',
    color: '#E3DDFD',
    borderBottomWidth: 1,
    borderBottomColor: '#E3DDFD33',
    width: 180,
  },
  amountInputError: { color: '#FF4444', borderBottomColor: '#FF4444' },
  warningText: { color: '#FF4444', marginTop: 8 },
  amountChipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  selectedChip: { backgroundColor: COLORS.buttonBackground },
  chip: { paddingHorizontal: 24, borderRadius: 24 },
  noOptionsContainer: { alignItems: 'center', paddingVertical: 20 },
  noOptionsText: { color: COLORS.textWhite },
  buttonContainer: { paddingHorizontal: 24, paddingBottom: 24 },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  confirmModal: {
    backgroundColor: COLORS.modalBackground || '#170E3B',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
  },
  confirmTitle: {
    color: COLORS.textWhite,
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 26,
  },
  confirmMessage: {
    color: COLORS.textWhite,
    textAlign: 'center',
    marginBottom: 20,
  },
  confirmButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 24,
    width: '100%',
    alignItems: 'center',
    marginBottom: 16,
  },
  confirmButtonText: {
    textAlign: 'center',
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    width: '100%',
    borderWidth: 1,
    borderColor: COLORS.buttonBackground,
    paddingVertical: 12,
    borderRadius: 8,
  },
  cancelButtonText: {
    textAlign: 'center',
    color: COLORS.textWhite,
    fontSize: 16,
  },
});
