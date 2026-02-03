import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useState } from 'react';
import {
    BackHandler,
    Image,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import CustomInput from '../../src/components/ui/inputs/CustomInput';
import BankDetailsSuccessModal from '../../src/components/ui/modal/BankDetailsSuccessModal';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import { COLORS } from '../../src/constants/Colors';
import { getBankDetailsService } from '../../src/services';
import logger from '../../src/utils/logger';

export default function AddBankDetails() {
  const navigation = useNavigation();
  const bankDetailsService = getBankDetailsService();
  const [customerName, setCustomerName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Notice modal state
  const [notice, setNotice] = useState({
    visible: false,
    message: '',
    title: '',
    type: 'error' as 'success' | 'error' | 'info',
  });
  
  // Validation errors
  const [errors, setErrors] = useState({
    customerName: '',
    bankName: '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifscCode: '',
    panNumber: '',
  });

  // Validation functions
  const validateCustomerName = (name: string): string => {
    if (!name.trim()) {
      return 'Customer name is required';
    }
    // Only letters and spaces allowed
    const nameRegex = /^[a-zA-Z\s]+$/;
    if (!nameRegex.test(name)) {
      return 'Customer name should only contain letters and spaces';
    }
    return '';
  };

  const validateAccountNumber = (account: string): string => {
    if (!account.trim()) {
      return 'Account number is required';
    }
    // Indian bank account numbers are typically 9-18 digits
    const accountRegex = /^\d{9,18}$/;
    if (!accountRegex.test(account)) {
      return 'Account number must be between 9 and 18 digits';
    }
    return '';
  };

  const validateIFSC = (ifsc: string): string => {
    if (!ifsc.trim()) {
      return 'IFSC code is required';
    }
    // IFSC format: 4 letters, 0, then 6 alphanumeric characters (exactly 11 characters)
    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/i;
    if (ifsc.length !== 11) {
      return 'IFSC code must be exactly 11 characters';
    }
    if (!ifscRegex.test(ifsc)) {
      return 'IFSC code format is invalid (e.g., ABCD0123456)';
    }
    return '';
  };

  const validatePAN = (pan: string): string => {
    if (!pan.trim()) {
      return 'PAN number is required';
    }
    // PAN format: 5 letters, 4 digits, 1 letter (e.g., ABCDE1234F)
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i;
    if (!panRegex.test(pan)) {
      return 'PAN number format is invalid (e.g., ABCDE1234F)';
    }
    return '';
  };

  // Handlers with validation
  const handleCustomerNameChange = (text: string) => {
    // Only allow letters and spaces
    const filteredText = text.replace(/[^a-zA-Z\s]/g, '');
    setCustomerName(filteredText);
    setErrors(prev => ({ ...prev, customerName: validateCustomerName(filteredText) }));
  };

  const handleAccountNumberChange = (text: string) => {
    // Only allow digits
    const numericText = text.replace(/[^0-9]/g, '');
    setAccountNumber(numericText);
    setErrors(prev => ({ ...prev, accountNumber: validateAccountNumber(numericText) }));
    // Also validate confirm if it exists
    if (confirmAccountNumber) {
      setErrors(prev => ({ 
        ...prev, 
        confirmAccountNumber: numericText !== confirmAccountNumber 
          ? 'Account numbers do not match' 
          : '' 
      }));
    }
  };

  const handleConfirmAccountNumberChange = (text: string) => {
    // Only allow digits
    const numericText = text.replace(/[^0-9]/g, '');
    setConfirmAccountNumber(numericText);
    if (numericText && accountNumber) {
      setErrors(prev => ({ 
        ...prev, 
        confirmAccountNumber: numericText !== accountNumber 
          ? 'Account numbers do not match' 
          : '' 
      }));
    } else {
      setErrors(prev => ({ ...prev, confirmAccountNumber: '' }));
    }
  };

  const handleIFSCChange = (text: string) => {
    // Convert to uppercase and only allow alphanumeric
    const upperText = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
    setIfscCode(upperText);
    setErrors(prev => ({ ...prev, ifscCode: validateIFSC(upperText) }));
  };

  const handlePANChange = (text: string) => {
    // Convert to uppercase and only allow alphanumeric
    const upperText = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
    setPanNumber(upperText);
    setErrors(prev => ({ ...prev, panNumber: validatePAN(upperText) }));
  };

  const validateAllFields = (): boolean => {
    const newErrors = {
      customerName: validateCustomerName(customerName),
      bankName: bankName.trim() ? '' : 'Bank name is required',
      accountNumber: validateAccountNumber(accountNumber),
      confirmAccountNumber: confirmAccountNumber.trim() 
        ? (confirmAccountNumber !== accountNumber ? 'Account numbers do not match' : '')
        : 'Please confirm account number',
      ifscCode: validateIFSC(ifscCode),
      panNumber: validatePAN(panNumber),
    };
    
    setErrors(newErrors);
    return !Object.values(newErrors).some(error => error !== '');
  };

  const handleSubmit = async () => {
    if (!validateAllFields()) {
      setNotice({
        visible: true,
        message: 'Please fix all validation errors before submitting',
        title: 'Error',
        type: 'error',
      });
      return;
    }

    try {
      setLoading(true);
      const accessToken = await AsyncStorage.getItem('accessToken');
      if (!accessToken) {
        setNotice({
          visible: true,
          message: 'Authentication required. Please login again.',
          title: 'Error',
          type: 'error',
        });
        setLoading(false);
        return;
      }

      const data = await bankDetailsService.addBankDetails({
        holderName: customerName,
        bankName: bankName,
        accountNumber: accountNumber,
        ifsc: ifscCode,
        panCard: panNumber,
      }, accessToken);

      if (data?.addBankDetails) {
        setShowSuccessModal(true);
      }
    } catch (error) {
      logger.error('Error adding bank details', {
        component: 'Account.add-bank-details',
        action: 'handleSubmit',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      setNotice({
        visible: true,
        message: 'Failed to add bank details. Please try again.',
        title: 'Error',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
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
    logger.log('Navigating back from add bank details page', {
      component: 'Account.add-bank-details',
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
            <Text style={styles.headerTitle}>Add Bank Details</Text>
            </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.formContainer}>
            <CustomInput
                label="Customer Name"
                value={customerName}
                onChangeText={handleCustomerNameChange}
                placeholder="Customer name"
                error={errors.customerName}
                autoCapitalize="words"
            />

            <CustomInput
                label="Bank Name"
                value={bankName}
                onChangeText={setBankName}
                placeholder="Bank name"
                error={errors.bankName}
                autoCapitalize="words"
            />

            <CustomInput
                label="Account Number"
                value={accountNumber}
                onChangeText={handleAccountNumberChange}
                placeholder="Account number (9-18 digits)"
                keyboardType="phone-pad"
                error={errors.accountNumber}
                maxLength={18}
            />

            <CustomInput
                label="Confirm Account Number"
                value={confirmAccountNumber}
                onChangeText={handleConfirmAccountNumberChange}
                placeholder="Confirm account number"
                keyboardType="phone-pad"
                error={errors.confirmAccountNumber}
                maxLength={18}
            />

            <CustomInput
                label="IFSC Code"
                value={ifscCode}
                onChangeText={handleIFSCChange}
                placeholder="IFSC code (e.g., ABCD0123456)"
                error={errors.ifscCode}
                autoCapitalize="characters"
                maxLength={11}
            />

            <CustomInput
                label="Pan Number"
                value={panNumber}
                onChangeText={handlePANChange}
                placeholder="PAN Number (e.g., ABCDE1234F)"
                error={errors.panNumber}
                autoCapitalize="characters"
                maxLength={10}
            />
            </View>

        </ScrollView>

        {/* Submit Button */}
        <View style={styles.submitContainer}>
            <FilledButton
            title={loading ? "Adding..." : "Submit"}
            onPress={handleSubmit}
            style={styles.submitButton}
            disabled={loading}
            />
        </View>

        {/* Success Modal */}
        <BankDetailsSuccessModal
          visible={showSuccessModal}
          onClose={handleSuccessModalClose}
        />

        {/* Notice Modal */}
        <NoticeModal
          visible={notice.visible}
          onClose={() => setNotice({ visible: false, message: '', title: '', type: 'error' })}
          message={notice.message}
          title={notice.title}
          type={notice.type}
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
    gap: 18,
    paddingTop: 20,
  },
  backButton: {
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIcon: {
    width: 12,
    height: 20,
    tintColor: COLORS.titleWhite,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '500',
    color: COLORS.titleWhite,
    letterSpacing: 0.5,
  },
  content: {
    flex: 1,
  },
  formContainer: {
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  submitContainer: {
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  submitButton: {
    width: '100%',
    paddingVertical: 16,
  },
}); 