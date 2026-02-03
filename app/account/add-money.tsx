import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import RazorpayCheckout from 'react-native-razorpay';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BackImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import Chip from '../../src/components/ui/chips/Chip';
import { COLORS } from '../../src/constants/Colors';
import { getDepositService } from '../../src/services';
import { clearPendingBooking, resetBooking } from '../../src/store/slices/bookingSlice';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

export default function AddMoney() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [inputAmount, setInputAmount] = useState('');
  const [loading, setLoading] = useState(false);

  const amountOptions = [200, 500, 1000, 1200, 2000, 2500, 5000];

  const accessToken = useSelector((state: RootState) => state.auth.accessToken);
  const { selectedExpert, sessionType, pendingBooking } = useSelector((state: RootState) => state.booking);
  const depositService = getDepositService();

  // Reset state when page comes into focus
  useFocusEffect(
    useCallback(() => {
      setSelectedAmount(null);
      setInputAmount('');
      setLoading(false);
    }, [])
  );

  const handleAmountSelect = (amount: number) => {
    setSelectedAmount(amount);
    setInputAmount(amount.toString());
  };

  const handleInputChange = (text: string) => {
    // Only allow numbers
    const cleaned = text.replace(/[^0-9]/g, '');
    const numericValue = cleaned ? parseInt(cleaned, 10) : null;
    
    // Allow entering amounts, but we'll show warning if >= 10000
    setInputAmount(cleaned);
    setSelectedAmount(numericValue);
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
    logger.log('Navigating back from add money page', {
      component: 'Account.add-money',
      action: 'handleBackPress'
    });
    navigation.goBack();
  };

  const handleAddMoney = async () => {
    const maximumAmount = 9999; // Maximum deposit amount per transaction (under ₹10,000)
    
    if (!selectedAmount || selectedAmount < 1) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount.');
      return;
    }
    
    // Check maximum amount limit - must be under ₹10,000
    if (selectedAmount >= 10000) {
      Alert.alert('Amount Limit Exceeded', `Maximum deposit amount per transaction is under ₹10,000. Please enter a lower amount.`);
      return;
    }
    
    if (!accessToken) {
      Alert.alert('Not Authenticated', 'Please log in again.');
      return;
    }
    setLoading(true);
    try {
      // 1. Call service to get Razorpay order id
      const data = await depositService.depositFromRazorpay("INR", selectedAmount, accessToken);
      logger.debug('Razorpay order data received', {
        component: 'Account.add-money',
        action: 'handleAddMoney',
        selectedAmount: selectedAmount
      });
      const order = data?.DepositFromRazorpay;
      if (!order?.id) throw new Error('Failed to create order');
      
      logger.debug('Razorpay order details', {
        component: 'Account.add-money',
        action: 'handleAddMoney',
        selectedAmount: selectedAmount,
        orderAmount: order.amount,
        orderCurrency: order.currency,
        orderId: order.id
      });

      // 2. Open Razorpay checkout
      const options = {
        description: 'Add money to wallet',
        image: '',
        currency: order.currency,
        key: 'rzp_test_WocoN1oGVLtQav',
        amount: order.amount * 100,
        name: 'Wisetalk',
        order_id: order.id,
        prefill: {},
        theme: { color: '#6C4EEA' },
      };
      logger.debug('Opening Razorpay checkout', {
        component: 'Account.add-money',
        action: 'handleAddMoney',
        amountInPaise: order.amount * 100,
        orderId: order.id
      });
      RazorpayCheckout.open(options)
        .then(() => {
          logger.log('Payment success', {
            component: 'Account.add-money',
            action: 'handleAddMoney',
            orderId: order.id,
            amount: selectedAmount,
            hasPendingBooking: !!pendingBooking
          });
          
          // Check if there's a pending booking (user came from insufficient balance flow)
          if (pendingBooking) {
            logger.log('Found pending booking, proceeding with automatic booking', {
              component: 'Account.add-money',
              action: 'handleAddMoney',
              sessionType: pendingBooking.sessionType
            });
            // Don't clear pending booking here - let the booking page clear it after successful booking
            // This ensures the booking page has access to all booking data
            if (pendingBooking.sessionType === 'video') {
              navigation.replace('BookSessionVideo', { autoBook: true });
            } else if (pendingBooking.sessionType === 'chat') {
              navigation.replace('BookSessionChat', { autoBook: true });
            }
          }
          // Check if user came from booking flow
          else if (selectedExpert && sessionType) {
            // User came from booking flow, redirect to appropriate booking page
            if (sessionType === 'video') {
              navigation.replace('BookSlot');
            } else if (sessionType === 'chat') {
              navigation.replace('BookSessionChat');
            }
          } else {
            // Normal flow, go to wallet
            navigation.replace('Wallet');
          }
        })
        .catch((err: any) => {
          setLoading(false);
          logger.error('Razorpay error', {
            component: 'Account.add-money',
            action: 'handleAddMoney',
            error: err?.error?.description || err?.error?.reason || 'Unknown error',
            errorCode: err?.error?.code,
            errorSource: err?.error?.source,
            errorStep: err?.error?.step,
            errorMetadata: err?.error?.metadata
          });
          
          // Check if user came from booking flow
          if (selectedExpert && sessionType) {
            // Clear booking state and redirect to wallet on failure
            dispatch(resetBooking());
            navigation.replace('Wallet');
          } else {
            Alert.alert('Payment Cancelled', 'You cancelled the payment.');
          }
        });
    } catch (err: any) {
      setLoading(false);
      
      // Check if user came from booking flow
      if (selectedExpert && sessionType) {
        // Clear booking state and redirect to wallet on failure
        dispatch(resetBooking());
        navigation.replace('Wallet');
      } else {
        Alert.alert('Error', err.message || 'Something went wrong');
      }
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Deposit Money</Text>
        </TouchableOpacity>
      </View>
      {/* Content */}
      <View style={styles.content}>
        {/* Amount Section */}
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
            textAlignVertical="center"
          />
          {selectedAmount && selectedAmount >= 10000 && (
            <Text style={styles.warningText}>
              Maximum deposit amount per transaction is under ₹10,000
            </Text>
          )}
        </View>
        {/* Amount Selection Chips */}
        <View style={styles.amountChipsContainer}>
          {amountOptions.map((amount) => (
            <TouchableOpacity
              key={amount}
              onPress={() => handleAmountSelect(amount)}
            >
              <Chip
                label={amount.toString()}
                style={selectedAmount === amount ? styles.selectedChip : styles.chip}
              />
            </TouchableOpacity>
          ))}
        </View>
      </View>
      {/* Add Money Button */}
      <View style={styles.buttonContainer}>
        <FilledButton
          title={loading ? '' : 'Deposit Money'}
          onPress={handleAddMoney}
          disabled={loading || (selectedAmount !== null && selectedAmount >= 10000)}
        />
        {loading && <ActivityIndicator color="#fff" style={{ position: 'absolute', alignSelf: 'center', top: 16 }} />}
      </View>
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
    letterSpacing: 0.5,
    color: COLORS.titleWhite,
    marginLeft: 18,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 80,
  },
  amountSection: {
    alignItems: 'center',
    marginBottom: 60,
  },
  amountLabel: {
    fontSize: 18,
    color: COLORS.textWhite,
    fontWeight: '400',
    marginBottom: 2,
  },
  amountValue: {
    fontSize: 36,
    fontWeight: '600',
    color: '#E3DDFD',
  },
  amountChipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 24,
    borderRadius: 24,
  },
  selectedChip: {
    backgroundColor: COLORS.buttonBackground,
    borderColor: COLORS.buttonBackground,
  },
  buttonContainer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  amountInput: {
    fontSize: 36,
    fontWeight: '600',
    color: '#E3DDFD',
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: '#E3DDFD33',
    width: 180,
    marginBottom: 2,
    textAlign: 'center',
  },
  amountInputError: {
    color: '#FF4444',
    borderBottomColor: '#FF4444',
  },
  warningText: {
    color: '#FF4444',
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
  },
}); 