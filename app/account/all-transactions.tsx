import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage } from '../../src/assets/icons';
import TransactionCard from '../../src/components/ui/cards/TransactionCard';
import DatePickerModal from '../../src/components/ui/modal/DatePickerModal';
import TransactionDetailsModal from '../../src/components/ui/modal/TransactionDetailsModal';
import { TransactionCardSkeleton } from '../../src/components/ui/skeleton';
import { COLORS } from '../../src/constants/Colors';
import { PaymentTransaction } from '../../src/interfaces/transaction.interface';
import { getTransactionService } from '../../src/services';
import logger from '../../src/utils/logger';

interface Transaction {
  id: string;
  type: string;
  transactionId: string; // paymentUniqueId
  transactionHistoryId?: string; // Numeric transaction history ID for matching
  status: string;
  paymentStatus: string;
  amount: number;
  platformFee: number;
  date: string;
  time: string;
  paymentMethod: string;
  invoiceUrl?: string;
}

// Helper function to format date for display
const formatDateForDisplay = (dateString: string) => {
  const date = new Date(dateString);
  const day = date.getDate();
  const suffix = getDaySuffix(day);
  const month = date.toLocaleDateString('en-US', { month: 'long' });
  const year = date.getFullYear();
  return `${day}${suffix} ${month} ${year}`;
};

// Helper function to format time for display
const formatTimeForDisplay = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

// Helper function to get day suffix
const getDaySuffix = (day: number) => {
  if (day >= 11 && day <= 13) return 'th';
  switch (day % 10) {
    case 1: return 'st';
    case 2: return 'nd';
    case 3: return 'rd';
    default: return 'th';
  }
};

// Helper function to convert PaymentTransaction to Transaction
const convertPaymentToTransaction = (payment: PaymentTransaction): Transaction => {
  return {
    id: payment.transactionHistoryId,
    type: payment.paymentTitle || payment.paymentType,
    transactionId: payment.paymentUniqueId,
    transactionHistoryId: payment.transactionHistoryId, // Store for matching with metadata transactionId
    status: payment.paymentStatus, // Use the actual status from API
    paymentStatus: payment.paymentStatus,
    amount: payment.amount,
    platformFee: payment.platformFee,
    date: formatDateForDisplay(payment.createdAt),
    time: formatTimeForDisplay(payment.createdAt),
    paymentMethod: payment.paymentMethod,
    invoiceUrl: payment.invoiceUrl,
  };
};

interface OverlayDropdownProps {
  options: string[];
  selectedValue: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  style?: any;
}

const OverlayDropdown: React.FC<OverlayDropdownProps> = ({
  options,
  selectedValue,
  onValueChange,
  placeholder,
  style
}) => {
  const [isVisible, setIsVisible] = useState(false);

  const handleSelect = (value: string) => {
    onValueChange(value);
    setIsVisible(false);
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.filterDropdown, style]}
        onPress={() => setIsVisible(true)}
      >
        <Text style={styles.dropdownText}>
          {selectedValue || placeholder}
        </Text>
        <Image source={BackImage} style={styles.dropdownArrow} />
      </TouchableOpacity>

      <Modal
        visible={isVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsVisible(false)}
        >
          <View style={styles.modalContent}>
            <ScrollView style={styles.optionsContainer}>
              {options.map((option, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.optionItem}
                  onPress={() => handleSelect(option)}
                >
                  <Text style={styles.optionText}>{option}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

// Remove static data - will be replaced with dynamic data from API

export default function AllTransactions() {
  const navigation = useNavigation();
  const route = useRoute();
  const { transactionId: transactionIdParam } = (route.params as any) || {};
  const [selectedStatus, setSelectedStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [total, setTotal] = useState(0);
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [startDateObj, setStartDateObj] = useState<Date | null>(null);
  const [endDateObj, setEndDateObj] = useState<Date | null>(null);
  const [showTransactionModal, setShowTransactionModal] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [hasAutoOpenedModal, setHasAutoOpenedModal] = useState(false);

  const statusOptions = ['All', 'Completed', 'Pending', 'Failed'];
  const pageSize = 10;

  // Helper function to format date to ISO string for API
  const formatDateToISO = (date: Date): string => {
    return date.toISOString();
  };

  // Fetch transactions from API
  const fetchTransactions = async (page: number = 1, isLoadMore: boolean = false) => {
    try {
      const accessToken = await AsyncStorage.getItem('accessToken');
      if (!accessToken) {
        Alert.alert('Error', 'Authentication required');
        return;
      }

      const transactionService = getTransactionService();

      const variables = {
        page,
        pageSize,
        paymentStatus: selectedStatus === 'All' ? undefined : selectedStatus,
        startDate: startDateObj ? formatDateToISO(startDateObj) : undefined,
        endDate: endDateObj ? formatDateToISO(endDateObj) : undefined,
        // Note: sourceType is intentionally not included here to fetch all transactions
      };

      if (isLoadMore) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      const response = await transactionService.getPaymentTransactionList(variables, accessToken);

      const newTransactions = response.payments.map(convertPaymentToTransaction);

      if (isLoadMore) {
        setTransactions(prev => [...prev, ...newTransactions]);
      } else {
        setTransactions(newTransactions);
      }

      setTotal(response.total);
      setHasMore(response.page * response.pageSize < response.total);
      setCurrentPage(response.page);

    } catch (error) {
      logger.error('Error fetching transactions', {
        component: 'Account.all-transactions',
        action: 'fetchTransactions',
        page: currentPage,
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      Alert.alert('Error', 'Failed to fetch transactions. Please try again.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Load more transactions
  const handleLoadMore = () => {
    if (!loadingMore && hasMore) {
      fetchTransactions(currentPage + 1, true);
    }
  };

  // Handle status filter change
  const handleStatusChange = (status: string) => {
    setSelectedStatus(status);
    setCurrentPage(1);
    setHasMore(true);
  };

  // Handle start date selection
  const handleStartDateSelect = (date: Date) => {
    setStartDateObj(date);
    setStartDate(date.toLocaleDateString());
    setCurrentPage(1);
    setHasMore(true);
  };

  // Handle end date selection
  const handleEndDateSelect = (date: Date) => {
    setEndDateObj(date);
    setEndDate(date.toLocaleDateString());
    setCurrentPage(1);
    setHasMore(true);
  };

  // Handle start date picker close
  const handleStartDatePickerClose = () => {
    setShowStartDatePicker(false);
  };

  // Handle end date picker close
  const handleEndDatePickerClose = () => {
    setShowEndDatePicker(false);
  };

  // Handle transaction card press
  const handleTransactionPress = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setShowTransactionModal(true);
  };

  // Handle transaction modal close
  const handleTransactionModalClose = () => {
    setShowTransactionModal(false);
    setSelectedTransaction(null);
  };

  // Pull to refresh handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchTransactions(1, false);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Fetch transactions on component mount and filter changes
  useEffect(() => {
    fetchTransactions(1, false);
  }, [selectedStatus, startDate, endDate]);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true;
    });

    return () => backHandler.remove();
  }, []);

  const handleBackPress = () => {
    logger.log('Navigating back from all transactions page', {
      component: 'Account.all-transactions',
      action: 'handleBackPress'
    });
    navigation.goBack();
  };

  // Auto-open transaction modal if transactionId query parameter is present
  useEffect(() => {
    if (transactionIdParam && transactions.length > 0 && !hasAutoOpenedModal && !loading) {
      logger.log('Attempting to auto-open transaction modal', {
        component: 'Account.all-transactions',
        action: 'autoOpenModal',
        transactionIdParam: transactionIdParam,
        transactionsCount: transactions.length,
        transactionIdParamType: typeof transactionIdParam
      });

      // Find the transaction with matching transactionId
      // Check multiple fields:
      // 1. transactionId (paymentUniqueId) - e.g., "session_xxx" or "pay_xxx"
      // 2. transactionHistoryId - numeric ID from metadata (e.g., "598")
      // 3. id field - which also contains transactionHistoryId
      const transactionIdParamStr = transactionIdParam.toString();
      const matchingTransaction = transactions.find(
        (tx) => {
          // Check transactionId (paymentUniqueId)
          if (tx.transactionId === transactionIdParam || tx.transactionId === transactionIdParamStr) {
            return true;
          }
          // Check transactionHistoryId if available
          if (tx.transactionHistoryId && (
            tx.transactionHistoryId === transactionIdParam || 
            tx.transactionHistoryId.toString() === transactionIdParamStr
          )) {
            return true;
          }
          // Check id field (which contains transactionHistoryId)
          if (tx.id === transactionIdParam || tx.id === transactionIdParamStr) {
            return true;
          }
          return false;
        }
      );

      if (matchingTransaction) {
        logger.log('Found matching transaction, opening modal', {
          component: 'Account.all-transactions',
          action: 'autoOpenModal',
          transactionId: matchingTransaction.transactionId,
          transactionHistoryId: matchingTransaction.transactionHistoryId || matchingTransaction.id,
          matchedField: matchingTransaction.transactionId === transactionIdParam ? 'transactionId' :
                       matchingTransaction.transactionHistoryId?.toString() === transactionIdParamStr ? 'transactionHistoryId' :
                       matchingTransaction.id === transactionIdParamStr ? 'id' : 'unknown'
        });
        setSelectedTransaction(matchingTransaction);
        setShowTransactionModal(true);
        setHasAutoOpenedModal(true);
      } else {
        // Transaction not found in current page, might need to load more or search
        logger.warn('Transaction not found in current page', {
          component: 'Account.all-transactions',
          action: 'autoOpenModal',
          transactionIdParam: transactionIdParam,
          transactionIdParamType: typeof transactionIdParam,
          availableTransactionIds: transactions.map(tx => tx.transactionId),
          availableTransactionHistoryIds: transactions.map(tx => tx.transactionHistoryId || tx.id),
          sampleTransaction: transactions[0] ? {
            transactionId: transactions[0].transactionId,
            transactionHistoryId: transactions[0].transactionHistoryId,
            id: transactions[0].id
          } : null
        });
        // Still mark as attempted to avoid infinite loops
        setHasAutoOpenedModal(true);
      }
    }
  }, [transactionIdParam, transactions, hasAutoOpenedModal, loading]);

  const renderTransaction = ({ item }: { item: Transaction }) => (
    <TouchableOpacity onPress={() => handleTransactionPress(item)}>
      <TransactionCard
        type={item.type}
        transactionId={item.transactionId}
        status={item.status}
        amount={item.amount}
        date={item.date}
        time={item.time}
      />
    </TouchableOpacity>
  );

  const renderFooter = () => {
    if (loadingMore && transactions.length > 0) {
      return (
        <View style={{ paddingVertical: 10 }}>
          <ActivityIndicator size="small" color={COLORS.buttonBackground} />
        </View>
      );
    }
    return null;
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>All Transactions</Text>
        </TouchableOpacity>
      </View>

      {/* Filters */}
      <View style={styles.filtersContainer}>
        <View style={styles.filterRow}>
          <View style={styles.filterItem}>
            <OverlayDropdown
              options={statusOptions}
              selectedValue={selectedStatus}
              onValueChange={handleStatusChange}
              placeholder="Transaction Status"
            />
          </View>

          <View style={styles.filterItem2}>
            <TouchableOpacity
              style={styles.filterDropdown}
              onPress={() => setShowStartDatePicker(true)}
            >
              <Text style={styles.dropdownText}>
                {startDate || 'Start Date'}
              </Text>
              <Image source={BackImage} style={styles.dropdownArrow} />
            </TouchableOpacity>
          </View>

          <View style={styles.filterItem2}>
            <TouchableOpacity
              style={styles.filterDropdown}
              onPress={() => setShowEndDatePicker(true)}
            >
              <Text style={styles.dropdownText}>
                {endDate || 'End Date'}
              </Text>
              <Image source={BackImage} style={styles.dropdownArrow} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Transactions List */}
      {loading && transactions.length === 0 ? (
        <View style={styles.listContainer}>
          <TransactionCardSkeleton count={5} />
        </View>
      ) : (
        <FlatList
          data={transactions}
          renderItem={renderTransaction}
          keyExtractor={(item, index) => `${item.id}-${index}`}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            loading && transactions.length > 0 
              ? () => <TransactionCardSkeleton count={3} />
              : renderFooter
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.textValue}
              colors={[COLORS.textValue]}
              progressBackgroundColor={COLORS.background}
            />
          }
        />
      )}

      {/* Date Pickers */}
      <DatePickerModal
        visible={showStartDatePicker}
        onClose={handleStartDatePickerClose}
        onDateSelect={handleStartDateSelect}
        title="Select Start Date"
        selectedDate={startDateObj || undefined}
      />

      <DatePickerModal
        visible={showEndDatePicker}
        onClose={handleEndDatePickerClose}
        onDateSelect={handleEndDateSelect}
        title="Select End Date"
        selectedDate={endDateObj || undefined}
      />

      {/* Transaction Details Modal */}
      <TransactionDetailsModal
        visible={showTransactionModal}
        onClose={handleTransactionModalClose}
        transaction={selectedTransaction}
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
    paddingVertical: 20,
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
  filtersContainer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  filterItem: {
    flex: 0.65,
  },
  filterItem2: {
    flex: 0.5,
  },
  filterDropdown: {
    backgroundColor: COLORS.chipBackground,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.chipBorder,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: {
    fontSize: 10,
    fontWeight: '400',
    color: COLORS.textValue,
    flex: 1,
  },
  dropdownArrow: {
    width: 6,
    height: 10,
    tintColor: COLORS.supportText,
    transform: [{ rotate: '-90deg' }],
    marginRight: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#130B34',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    width: '80%',
    maxHeight: '60%',
  },
  optionsContainer: {
    maxHeight: 300,
  },
  optionItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  optionText: {
    fontSize: 14,
    color: COLORS.titleWhite,
    fontWeight: '400',
  },
  listContainer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
}); 