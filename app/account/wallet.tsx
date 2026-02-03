import { maskAccountNumber } from '../../src/utils/sanitize';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BackImage } from '../../src/assets/icons';
import SmFilledButton from '../../src/components/ui/buttons/SmFilledButton';
import NoBankDetailsModal from '../../src/components/ui/modal/NoBankDetailsModal';
import SelectBankAccountModal from '../../src/components/ui/modal/SelectBankAccountModal';
import WithdrawalSuccessModal from '../../src/components/ui/modal/WithdrawalSuccessModal';
import { COLORS } from '../../src/constants/Colors';
import { BankDetails } from '../../src/interfaces/bankDetails.interface';
import { getBankDetailsService, getProfileService } from '../../src/services';
import { setUserData } from '../../src/store/slices/userSlice';
import { clearWithdrawalData, setSelectedBankDetails } from '../../src/store/slices/withdrawalSlice';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

export default function Wallet() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const bankDetailsService = getBankDetailsService();
  const profileService = getProfileService();
  const userState = useSelector((state: RootState) => state.user);
  const [bankDetails, setBankDetails] = useState<BankDetails[]>([]);
  const [showNoBankDetailsModal, setShowNoBankDetailsModal] = useState(false);
  const [showBankSelectionModal, setShowBankSelectionModal] = useState(false);
  const [showWithdrawalSuccessModal, setShowWithdrawalSuccessModal] = useState(false);
  const [loading, setLoading] = useState(false);

  // Click guard to prevent rapid navigation
  const isNavigatingRef = useRef(false);

  // Get wallet amount from Redux store, show 0 if null
  const walletAmount = userState.wallet?.[0]?.amount || 0;

  const fetchBankDetails = async () => {
    try {
      setLoading(true);
      const accessToken = await AsyncStorage.getItem('accessToken');
      if (!accessToken) {
        logger.warn('No access token found', {
          component: 'Account.wallet',
          action: 'fetchBankDetails'
        });
        return;
      }

      const data = await bankDetailsService.getUserBankDetails(accessToken);
      logger.debug('Bank details fetched', {
        component: 'Account.wallet',
        action: 'fetchBankDetails',
        bankDetailsCount: data?.getUserBankDetails?.length || 0
      });
      
      if (data?.getUserBankDetails && Array.isArray(data.getUserBankDetails)) {
        setBankDetails(data.getUserBankDetails);
      } else {
        setBankDetails([]);
      }
    } catch (error) {
      logger.error('Error fetching bank details', {
        component: 'Account.wallet',
        action: 'fetchBankDetails',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      setBankDetails([]);
    } finally {
      setLoading(false);
    }
  };

  const refreshUserProfile = async () => {
    try {
      const accessToken = await AsyncStorage.getItem('accessToken');
      if (!accessToken) {
        logger.warn('No access token found for profile refresh', {
          component: 'Account.wallet',
          action: 'refreshUserProfile'
        });
        return;
      }

      logger.log('Refreshing user profile data', {
        component: 'Account.wallet',
        action: 'refreshUserProfile'
      });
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
          completeProfilePath: userData.me.completeProfilePath || null,
          wallet: userData.me.wallet || null,
          profilePicture: userData.me.profilePicture || null,
        }));
        logger.log('User profile refreshed successfully', {
          component: 'Account.wallet',
          action: 'refreshUserProfile',
          walletAmount: userData.me.wallet?.[0]?.amount || 0
        });
      }
    } catch (error) {
      logger.error('Error refreshing user profile', {
        component: 'Account.wallet',
        action: 'refreshUserProfile',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  // Fetch bank details on component mount
  useEffect(() => {
    fetchBankDetails();
  }, []);

  // Refresh data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      logger.log('Wallet page focused - refreshing data', {
        component: 'Account.wallet',
        action: 'useFocusEffect'
      });
      fetchBankDetails();
      refreshUserProfile();
    }, [])
  );

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, []);

  const handleBackPress = () => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping back press', {
        component: 'Account.wallet',
        action: 'handleBackPress'
      });
      return;
    }
    
    isNavigatingRef.current = true;
    logger.log('Navigating back from wallet page', {
      component: 'Account.wallet',
      action: 'handleBackPress'
    });
    navigation.goBack();
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };

  const handleDeposit = () => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping deposit', {
        component: 'Account.wallet',
        action: 'handleDeposit'
      });
      return;
    }
    
    isNavigatingRef.current = true;
    navigation.navigate('AddMoney');
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };

  const handleWithdraw = () => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping withdraw', {
        component: 'Account.wallet',
        action: 'handleWithdraw'
      });
      return;
    }
    
    if (bankDetails.length === 0) {
      setShowNoBankDetailsModal(true);
      return;
    }
    
    isNavigatingRef.current = true;
    
    if (bankDetails.length === 1) {
      // If only one bank account, auto-select it
      dispatch(setSelectedBankDetails(bankDetails[0]));
      navigation.navigate('WithdrawMoney');
    } else {
      // If multiple bank accounts, show selection modal
      setShowBankSelectionModal(true);
    }
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };

  const handleBankSelection = (selectedBank: BankDetails) => {
    if (isNavigatingRef.current) {
      return;
    }
    
    isNavigatingRef.current = true;
    dispatch(setSelectedBankDetails(selectedBank));
    setShowBankSelectionModal(false);
    navigation.navigate('WithdrawMoney');
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };

  const handleWalletTransactions = () => {
    if (isNavigatingRef.current) {
      return;
    }
    
    isNavigatingRef.current = true;
    navigation.navigate('WalletTransactions');
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };

  const handleAddBankDetails = () => {
    if (isNavigatingRef.current) {
      return;
    }
    
    isNavigatingRef.current = true;
    setShowNoBankDetailsModal(false);
    navigation.navigate('AddBankDetails');
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };

  const handleCloseNoBankDetailsModal = () => {
    setShowNoBankDetailsModal(false);
  };

  const handleCloseBankSelectionModal = () => {
    setShowBankSelectionModal(false);
    // Clear withdrawal data when modal is closed without proceeding
    dispatch(clearWithdrawalData());
  };

  const handleCloseWithdrawalSuccessModal = () => {
    setShowWithdrawalSuccessModal(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Wallet</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {/* Available Credits Section */}
        <View style={styles.creditsSection}>
          <Text style={styles.creditsLabel}>Available Credits</Text>
          <Text style={styles.creditsAmount}>₹ {walletAmount}</Text>
        </View>

        {/* Deposit and Withdraw Buttons */}
        <View style={styles.buttonsContainer}>
          <SmFilledButton
            title="Deposit"
            onPress={handleDeposit}
            style={styles.depositButton}
            textStyle={styles.depositButtonText}
          />
          <SmFilledButton
            title="Withdraw"
            onPress={handleWithdraw}
            style={styles.withdrawButton}
            textStyle={styles.withdrawButtonText}
          />
        </View>

        {/* Wallet Transactions Link */}
        <TouchableOpacity 
          style={styles.transactionsContainer}
          onPress={handleWalletTransactions}
        >
          <Text style={styles.transactionsText}>Wallet Transactions</Text>
          <Text style={styles.transactionsArrow}>→</Text>
        </TouchableOpacity>

        {/* Add Bank Details Button */}
        <TouchableOpacity 
          style={styles.addBankButton}
          onPress={handleAddBankDetails}
        >
          <Text style={styles.addBankButtonText}>Add Bank Details</Text>
        </TouchableOpacity>

        {/* Bank Account Details Section */}
        {loading ? (
          <View style={styles.noBankDetailsSection}>
            <Text style={styles.noBankDetailsText}>Loading bank details...</Text>
          </View>
        ) : bankDetails.length > 0 ? (
          <View style={styles.bankDetailsSection}>
            <Text style={styles.bankDetailsTitle}>Bank Account Details</Text>
            
            {bankDetails.map((bank, index) => (
              <View key={bank.userBankDetailsId} style={styles.bankDetailCard}>
                {/* {bankDetails.length > 1 && (
                  <Text style={styles.bankDetailCardTitle}>Bank Account {index + 1}</Text>
                )} */}
                
                <View style={styles.bankDetailItem}>
                  <Text style={styles.bankDetailLabel}>Bank Name :</Text>
                  <Text style={styles.bankDetailValue}>{bank.bankName}</Text>
                </View>

                <View style={styles.bankDetailItem}>
                  <Text style={styles.bankDetailLabel}>Customer Name :</Text>
                  <Text style={styles.bankDetailValue}>{bank.holderName}</Text>
                </View>

                <View style={styles.bankDetailItem}>
                  <Text style={styles.bankDetailLabel}>Account Number :</Text>
                  <Text style={styles.bankDetailValue}>{maskAccountNumber(bank.accountNumber)}</Text>
                </View>

                <View style={styles.bankDetailItem}>
                  <Text style={styles.bankDetailLabel}>IFSC Code :</Text>
                  <Text style={styles.bankDetailValue}>{bank.ifsc}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.noBankDetailsSection}>
            <Text style={styles.noBankDetailsText}>
              No bank details added yet. Add your bank details to enable withdrawals.
            </Text>
          </View>
        )}
      </View>

      {/* No Bank Details Modal */}
      <NoBankDetailsModal
        visible={showNoBankDetailsModal}
        onClose={handleCloseNoBankDetailsModal}
        onAddBankDetails={handleAddBankDetails}
      />

      {/* Bank Selection Modal */}
      <SelectBankAccountModal
        visible={showBankSelectionModal}
        onClose={handleCloseBankSelectionModal}
        bankAccounts={bankDetails}
        onProceed={handleBankSelection}
      />

      {/* Withdrawal Success Modal */}
      <WithdrawalSuccessModal
        visible={showWithdrawalSuccessModal}
        onClose={handleCloseWithdrawalSuccessModal}
      />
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
    letterSpacing: 0.5,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  creditsSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  creditsLabel: {
    fontSize: 18,
    color: COLORS.textWhite,
    fontWeight: '400',
    marginBottom: 2,
  },
  creditsAmount: {
    fontSize: 50,
    fontWeight: '600',
    color: COLORS.titleWhite,
  },
  buttonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 32,
    gap: 16,
  },
  depositButton: {
    flex: 1,
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 14,
  },
  depositButtonText: {
    color: COLORS.textWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  withdrawButton: {
    flex: 1,
    backgroundColor: 'transparent',
    borderRadius: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  withdrawButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  transactionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 54,
  },
  transactionsText: {
    fontSize: 16,
    color: '#E3DDFD',
    fontWeight: '400',
  },
  transactionsArrow: {
    fontSize: 16,
    color: COLORS.titleWhite,
    fontWeight: '500',
    marginTop: -0.5,
    marginLeft: 6
  },
  addBankButton: {
    backgroundColor: 'transparent',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 18,
    width: '50%',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addBankButtonText: {
    fontSize: 14,
    color: COLORS.titleWhite,
    fontWeight: '500',
  },
  bankDetailsSection: {
    flex: 1,
  },
  bankDetailsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.titleWhite,
    marginBottom: 12,
  },
  bankDetailCard: {
    backgroundColor: '#140D36',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bankDetailCardTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.titleWhite,
    marginBottom: 12,
  },
  bankDetailItem: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 10,
    alignItems: 'center',
    marginBottom: 6,
  },
  bankDetailLabel: {
    fontSize: 14,
    color: COLORS.labelText,
    fontWeight: '400',
  },
  bankDetailValue: {
    fontSize: 14,
    color: '#E3DDFD',
    fontWeight: '500',
  },
  noBankDetailsSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  noBankDetailsText: {
    fontSize: 16,
    color: COLORS.textWhite,
    textAlign: 'center',
    lineHeight: 22,
  },
}); 