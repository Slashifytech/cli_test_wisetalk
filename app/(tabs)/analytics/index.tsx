import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalenderImage } from '../../../src/assets/icons';
import DatePickerModal from '../../../src/components/ui/modal/DatePickerModal';
import apolloClient from '../../../src/config/apollo';
import { COLORS } from '../../../src/constants/Colors';
import { useToken } from '../../../src/hooks/useToken';
import { AnalyticsService } from '../../../src/services/analytics.service';
import logger from '../../../src/utils/logger';

interface AnalyticsData {
  textTotalEarning: number;
  textTotalSession: number;
  videoTotalEarning: number;
  videoTotalSession: number;
}

interface DateRange {
  startDate: string | null;
  endDate: string | null;
}

export default function DashboardAnalytics() {
  const navigation = useNavigation();
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasFetchedInitialData, setHasFetchedInitialData] = useState(false);
  
  // Use centralized token management
  const { accessToken, isLoading: tokenLoading, validateAccessToken } = useToken();
  
  // Separate state for earnings section
  const [earningsStartDate, setEarningsStartDate] = useState('');
  const [earningsEndDate, setEarningsEndDate] = useState('');
  const [earningsStartDateObj, setEarningsStartDateObj] = useState<Date | null>(null);
  const [earningsEndDateObj, setEarningsEndDateObj] = useState<Date | null>(null);
  const [showEarningsStartDatePicker, setShowEarningsStartDatePicker] = useState(false);
  const [showEarningsEndDatePicker, setShowEarningsEndDatePicker] = useState(false);
  const [earningsDateError, setEarningsDateError] = useState('');
  
  // Separate state for sessions section
  const [sessionsStartDate, setSessionsStartDate] = useState('');
  const [sessionsEndDate, setSessionsEndDate] = useState('');
  const [sessionsStartDateObj, setSessionsStartDateObj] = useState<Date | null>(null);
  const [sessionsEndDateObj, setSessionsEndDateObj] = useState<Date | null>(null);
  const [showSessionsStartDatePicker, setShowSessionsStartDatePicker] = useState(false);
  const [showSessionsEndDatePicker, setShowSessionsEndDatePicker] = useState(false);
  const [sessionsDateError, setSessionsDateError] = useState('');

  // Helper function to format date to ISO string for API
  const formatDateToISO = (date: Date): string => {
    return date.toISOString();
  };

  // Fetch analytics data with separate date ranges
  const fetchAnalytics = useCallback(async (earningsDateRange?: DateRange | null, sessionsDateRange?: DateRange | null) => {
    logger.log('fetchAnalytics called', {
      component: 'Analytics.index',
      action: 'fetchAnalytics',
      earningsDateRange,
      sessionsDateRange,
      hasAccessToken: !!accessToken,
      tokenLoading
    });
    
    try {
      if (tokenLoading) {
        logger.debug('Token still loading, skipping', {
          component: 'Analytics.index',
          action: 'fetchAnalytics',
          tokenLoading: true
        });
        return;
      }
      
      if (!accessToken) {
        logger.error('No access token found', {
          component: 'Analytics.index',
          action: 'fetchAnalytics',
          hasAccessToken: false
        });
        return;
      }

      setLoading(true);
      const analyticsService = new AnalyticsService(apolloClient);

      // Build input object - only include sections that have both dates selected
      const input: any = {};
      
      // Include totalEarning only if both start and end dates are selected
      if (earningsDateRange?.startDate && earningsDateRange?.endDate) {
        input.totalEarning = {
          startDate: earningsDateRange.startDate,
          endDate: earningsDateRange.endDate
        };
        logger.debug('Adding earnings data to query', {
          component: 'Analytics.index',
          action: 'fetchAnalytics',
          totalEarning: input.totalEarning
        });
      }
      
      // Include totalSession only if both start and end dates are selected
      if (sessionsDateRange?.startDate && sessionsDateRange?.endDate) {
        input.totalSession = {
          startDate: sessionsDateRange.startDate,
          endDate: sessionsDateRange.endDate
        };
        logger.debug('Adding sessions data to query', {
          component: 'Analytics.index',
          action: 'fetchAnalytics',
          totalSession: input.totalSession
        });
      }

      // Send request with variables if we have any complete date ranges, otherwise send empty object
      const variables = Object.keys(input).length > 0 ? { input } : {};

      logger.log('Sending analytics request with variables', {
        component: 'Analytics.index',
        action: 'fetchAnalytics',
        variables
      });
      const response = await analyticsService.getAnalyticsOfEarning(variables, accessToken);
      logger.log('Analytics response received', {
        component: 'Analytics.index',
        action: 'fetchAnalytics',
        response: response.getAnalyticsOfEarning
      });
      setAnalyticsData(response.getAnalyticsOfEarning);

    } catch (error) {
      logger.error('Error fetching analytics', {
        component: 'Analytics.index',
        action: 'fetchAnalytics',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    } finally {
      setLoading(false);
      logger.debug('Analytics fetch completed', {
        component: 'Analytics.index',
        action: 'fetchAnalytics'
      });
    }
  }, [tokenLoading, accessToken]); // Add dependencies to useCallback

  // Handle earnings start date selection
  const handleEarningsStartDateSelect = (date: Date) => {
    setEarningsStartDateObj(date);
    setEarningsStartDate(date.toLocaleDateString());
    // Clear error when start date is selected
    setEarningsDateError('');
    // If end date exists and is now invalid, clear it
    if (earningsEndDateObj && earningsEndDateObj < date) {
      setEarningsEndDateObj(null);
      setEarningsEndDate('');
      setEarningsDateError('');
    }
  };

  // Handle earnings end date selection
  const handleEarningsEndDateSelect = (date: Date) => {
    // Validate that end date is not earlier than start date
    if (earningsStartDateObj && date < earningsStartDateObj) {
      setEarningsDateError('End date must be on or after the start date');
      logger.warn('Invalid earnings date range', {
        component: 'Analytics.index',
        action: 'handleEarningsEndDateSelect',
        startDate: earningsStartDateObj.toLocaleDateString(),
        endDate: date.toLocaleDateString()
      });
      return; // Don't set the date if invalid
    }
    
    // Clear error if validation passes
    setEarningsDateError('');
    setEarningsEndDateObj(date);
    setEarningsEndDate(date.toLocaleDateString());
    logger.log('Earnings End Date Selected', {
      component: 'Analytics.index',
      action: 'handleEarningsEndDateSelect',
      endDate: date.toLocaleDateString()
    });
    
    // Check if both start and end dates are selected for earnings
    if (earningsStartDateObj && date) {
      logger.log('Both earnings dates selected - fetching earnings data', {
        component: 'Analytics.index',
        action: 'handleEarningsEndDateSelect',
        hasStartDate: true,
        hasEndDate: true
      });
      const earningsDateRange: DateRange = {
        startDate: formatDateToISO(earningsStartDateObj),
        endDate: formatDateToISO(date)
      };
      logger.debug('Earnings Date Range', {
        component: 'Analytics.index',
        action: 'handleEarningsEndDateSelect',
        earningsDateRange
      });
      
      // Send earnings data and preserve sessions data if it exists
      const sessionsDateRange = (sessionsStartDateObj && sessionsEndDateObj) ? {
        startDate: formatDateToISO(sessionsStartDateObj),
        endDate: formatDateToISO(sessionsEndDateObj)
      } : null;
      
      fetchAnalytics(earningsDateRange, sessionsDateRange);
    } else {
      logger.debug('Earnings start date missing - cannot fetch data yet', {
        component: 'Analytics.index',
        action: 'handleEarningsEndDateSelect',
        hasStartDate: !!earningsStartDateObj,
        hasEndDate: !!date
      });
    }
  };

  // Handle sessions start date selection
  const handleSessionsStartDateSelect = (date: Date) => {
    setSessionsStartDateObj(date);
    setSessionsStartDate(date.toLocaleDateString());
    // Clear error when start date is selected
    setSessionsDateError('');
    // If end date exists and is now invalid, clear it
    if (sessionsEndDateObj && sessionsEndDateObj < date) {
      setSessionsEndDateObj(null);
      setSessionsEndDate('');
      setSessionsDateError('');
    }
  };

  // Handle sessions end date selection
  const handleSessionsEndDateSelect = (date: Date) => {
    // Validate that end date is not earlier than start date
    if (sessionsStartDateObj && date < sessionsStartDateObj) {
      setSessionsDateError('End date must be on or after the start date');
      logger.warn('Invalid sessions date range', {
        component: 'Analytics.index',
        action: 'handleSessionsEndDateSelect',
        startDate: sessionsStartDateObj.toLocaleDateString(),
        endDate: date.toLocaleDateString()
      });
      return; // Don't set the date if invalid
    }
    
    // Clear error if validation passes
    setSessionsDateError('');
    setSessionsEndDateObj(date);
    setSessionsEndDate(date.toLocaleDateString());
    logger.log('Sessions End Date Selected', {
      component: 'Analytics.index',
      action: 'handleSessionsEndDateSelect',
      endDate: date.toLocaleDateString()
    });
    
    // Check if both start and end dates are selected for sessions
    if (sessionsStartDateObj && date) {
      logger.log('Both sessions dates selected - fetching sessions data', {
        component: 'Analytics.index',
        action: 'handleSessionsEndDateSelect',
        hasStartDate: true,
        hasEndDate: true
      });
      const sessionsDateRange: DateRange = {
        startDate: formatDateToISO(sessionsStartDateObj),
        endDate: formatDateToISO(date)
      };
      logger.debug('Sessions Date Range', {
        component: 'Analytics.index',
        action: 'handleSessionsEndDateSelect',
        sessionsDateRange
      });
      
      // Send sessions data and preserve earnings data if it exists
      const earningsDateRange = (earningsStartDateObj && earningsEndDateObj) ? {
        startDate: formatDateToISO(earningsStartDateObj),
        endDate: formatDateToISO(earningsEndDateObj)
      } : null;
      
      fetchAnalytics(earningsDateRange, sessionsDateRange);
    } else {
      logger.debug('Sessions start date missing - cannot fetch data yet', {
        component: 'Analytics.index',
        action: 'handleSessionsEndDateSelect',
        hasStartDate: !!sessionsStartDateObj,
        hasEndDate: !!date
      });
    }
  };

  // Handle earnings start date picker close
  const handleEarningsStartDatePickerClose = () => {
    setShowEarningsStartDatePicker(false);
    // Don't fetch data here - wait for end date selection
  };

  // Handle earnings end date picker close
  const handleEarningsEndDatePickerClose = () => {
    setShowEarningsEndDatePicker(false);
    // API call logic moved to handleEarningsEndDateSelect
  };

  // Handle sessions start date picker close
  const handleSessionsStartDatePickerClose = () => {
    setShowSessionsStartDatePicker(false);
    // Don't fetch data here - wait for end date selection
  };

  // Handle sessions end date picker close
  const handleSessionsEndDatePickerClose = () => {
    setShowSessionsEndDatePicker(false);
    // API call logic moved to handleSessionsEndDateSelect
  };

  // Only reset UI state (date pickers) when page comes into focus, NOT the data
  // This prevents flickering by keeping existing data visible
  useFocusEffect(
    useCallback(() => {
      logger.debug('Page focused, resetting only UI state (date pickers)', {
        component: 'Analytics.index',
        action: 'useFocusEffect'
      });
      
      // Only reset date picker UI state, NOT the data or fetch flags
      // This prevents flickering - data stays visible while only UI controls reset
      setShowEarningsStartDatePicker(false);
      setShowEarningsEndDatePicker(false);
      setShowSessionsStartDatePicker(false);
      setShowSessionsEndDatePicker(false);
      
      // Don't reset dates, data, or fetch flags - keep existing data visible
      // This prevents the screen from flickering back to loading state
    }, []) // No dependencies needed for UI state reset
  );

  // Fetch data when token becomes available (only once)
  useEffect(() => {
    if (!tokenLoading && accessToken && !hasFetchedInitialData) {
      logger.log('Token loaded, fetching initial data', {
        component: 'Analytics.index',
        action: 'useEffect',
        tokenLoading: false,
        hasAccessToken: true,
        hasFetchedInitialData: false
      });
      setHasFetchedInitialData(true);
      fetchAnalytics();
    }
  }, [tokenLoading, accessToken, fetchAnalytics, hasFetchedInitialData]);

  // Show loading state only if token is loading AND we don't have data yet
  // This prevents flickering when data already exists
  if ((tokenLoading || !accessToken) && !analyticsData && !hasFetchedInitialData) {
    logger.debug('Token still loading or no token, showing loading state', {
      component: 'Analytics.index',
      action: 'render',
      tokenLoading,
      hasAccessToken: !!accessToken,
      hasData: !!analyticsData
    });
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Dashboard Analytics</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Total Session Earnings Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Total Session Earnings</Text>
          
          {/* Date Pickers */}
          <View style={styles.datePickerRow}>
            <TouchableOpacity
              style={styles.datePickerButton}
              onPress={() => setShowEarningsStartDatePicker(true)}
            >
              <Text style={styles.datePickerText}>
                {earningsStartDate || 'Start Date'}
              </Text>
              <Image source={CalenderImage} style={styles.calendarIcon} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.datePickerButton}
              onPress={() => setShowEarningsEndDatePicker(true)}
            >
              <Text style={styles.datePickerText}>
                {earningsEndDate || 'End Date'}
              </Text>
              <Image source={CalenderImage} style={styles.calendarIcon} />
            </TouchableOpacity>
          </View>
          
          {/* Error Message */}
          {earningsDateError ? (
            <Text style={styles.errorText}>{earningsDateError}</Text>
          ) : null}

          {/* Earnings Cards */}
          <View style={styles.cardsRow}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Chat Sessions</Text>
              {loading ? (
                <ActivityIndicator size="small" color={COLORS.buttonBackground} />
              ) : (
                <Text style={styles.cardAmount}>₹{analyticsData?.textTotalEarning || 0}</Text>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Video Sessions</Text>
              {loading ? (
                <ActivityIndicator size="small" color={COLORS.buttonBackground} />
              ) : (
                <Text style={styles.cardAmount}>₹{analyticsData?.videoTotalEarning || 0}</Text>
              )}
            </View>
          </View>
        </View>

        {/* Total Number of Sessions Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Total Number of Sessions</Text>
          
          {/* Date Pickers */}
          <View style={styles.datePickerRow}>
            <TouchableOpacity
              style={styles.datePickerButton}
              onPress={() => setShowSessionsStartDatePicker(true)}
            >
              <Text style={styles.datePickerText}>
                {sessionsStartDate || 'Start Date'}
              </Text>
              <Image source={CalenderImage} style={styles.calendarIcon} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.datePickerButton}
              onPress={() => setShowSessionsEndDatePicker(true)}
            >
              <Text style={styles.datePickerText}>
                {sessionsEndDate || 'End Date'}
              </Text>
              <Image source={CalenderImage} style={styles.calendarIcon} />
            </TouchableOpacity>
          </View>
          
          {/* Error Message */}
          {sessionsDateError ? (
            <Text style={styles.errorText}>{sessionsDateError}</Text>
          ) : null}

          {/* Session Count Cards */}
          <View style={styles.cardsRow}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Chat Sessions</Text>
              {loading ? (
                <ActivityIndicator size="small" color={COLORS.buttonBackground} />
              ) : (
                <Text style={styles.cardAmount}>{analyticsData?.textTotalSession || 0}</Text>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Video Sessions</Text>
              {loading ? (
                <ActivityIndicator size="small" color={COLORS.buttonBackground} />
              ) : (
                <Text style={styles.cardAmount}>{analyticsData?.videoTotalSession || 0}</Text>
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Date Pickers */}
      <DatePickerModal
        visible={showEarningsStartDatePicker}
        onClose={handleEarningsStartDatePickerClose}
        onDateSelect={handleEarningsStartDateSelect}
        title="Select Start Date"
        selectedDate={earningsStartDateObj || undefined}
      />

      <DatePickerModal
        visible={showEarningsEndDatePicker}
        onClose={handleEarningsEndDatePickerClose}
        onDateSelect={handleEarningsEndDateSelect}
        title="Select End Date"
        selectedDate={earningsEndDateObj || undefined}
      />

      <DatePickerModal
        visible={showSessionsStartDatePicker}
        onClose={handleSessionsStartDatePickerClose}
        onDateSelect={handleSessionsStartDateSelect}
        title="Select Start Date"
        selectedDate={sessionsStartDateObj || undefined}
      />

      <DatePickerModal
        visible={showSessionsEndDatePicker}
        onClose={handleSessionsEndDatePickerClose}
        onDateSelect={handleSessionsEndDateSelect}
        title="Select End Date"
        selectedDate={sessionsEndDateObj || undefined}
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
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '500',
    color: COLORS.titleWhite,
    letterSpacing: 0.5,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    marginTop: 20,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textWhite,
    marginBottom: 16,
  },
  datePickerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 12,
    marginBottom: 20,
  },
  datePickerButton: {
    width: 110,
    backgroundColor: COLORS.chipBackground,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.chipBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  datePickerText: {
    fontSize: 14,
    fontWeight: '400',
    color: COLORS.textValue,
    flex: 1,
  },
  calendarIcon: {
    width: 16,
    height: 16,
    tintColor: COLORS.supportText,
  },
  cardsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  card: {
    flex: 1,
    backgroundColor: COLORS.chipBackground,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.chipBorder,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 140,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: COLORS.labelText,
    marginBottom: 8,
    textAlign: 'center',
  },
  cardAmount: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textWhite,
    textAlign: 'center',
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
});
