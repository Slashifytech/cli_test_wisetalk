import { useFocusEffect } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useCallback, useMemo, useState } from 'react';
import { BackHandler, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage, WarningImage } from '../../src/assets/icons';
import DateTimeSelector, { DateData } from '../../src/components/pages/DateTimeSelector';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import { COLORS } from '../../src/constants/Colors';
import { useToken } from '../../src/hooks/useToken';
import { getAvailabilityService } from '../../src/services';
import { extractErrorMessage } from '../../src/utils/errorHandler';
import logger from '../../src/utils/logger';

// Utility functions for date/time formatting
// Updated to match book-slot.tsx parsing logic
const convertTimeTo24Hour = (time12h: string): { hour24: number; minutes: number } => {
  // Parse time - handle cases with or without space (like book-slot.tsx)
  let timeStr, period;
  if (time12h.includes(' ')) {
    [timeStr, period] = time12h.split(' ');
  } else {
    // If no space, try to extract period from the end
    if (time12h.includes('PM')) {
      timeStr = time12h.replace('PM', '').trim();
      period = 'PM';
    } else if (time12h.includes('AM')) {
      timeStr = time12h.replace('AM', '').trim();
      period = 'AM';
    } else {
      timeStr = time12h;
      period = undefined;
    }
  }

  const [hours, minutes] = timeStr.split(':');
  let hour24 = parseInt(hours);
  
  if (period === 'PM' && hour24 !== 12) {
    hour24 += 12;
  } else if (period === 'AM' && hour24 === 12) {
    hour24 = 0;
  }
  
  return { hour24, minutes: parseInt(minutes) };
};

const formatDateTimeToISO = (dateObj: Date, time: string): string => {
  // Parse time using the same logic as book-slot.tsx
  const { hour24, minutes } = convertTimeTo24Hour(time);
  
  // Create a new date object to avoid mutating the original
  const finalDate = new Date(dateObj);
  finalDate.setHours(hour24, minutes, 0, 0);
  
  return finalDate.toISOString();
};

// Generate dates dynamically (today + next 6 days)
const generateDates = (): { dates: DateData[], monthYear: string, dateMapping: Map<number, Date> } => {
  const today = new Date();
  const dates: DateData[] = [];
  const dateMapping = new Map<number, Date>();
  
  for (let i = 0; i < 7; i++) {
    const currentDate = new Date(today);
    currentDate.setDate(today.getDate() + i);
    
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayName = dayNames[currentDate.getDay()];
    
    const dateNum = currentDate.getDate();
    dates.push({
      date: dateNum,
      day: dayName,
      isSelected: i === 0, // First date (today) is selected by default
    });
    
    // Store the mapping from date number to full Date object
    dateMapping.set(dateNum, currentDate);
  }
  
  // Get month and year from today's date
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  const monthYear = `${monthNames[today.getMonth()]} ${today.getFullYear()}`;
  
  return { dates, monthYear, dateMapping };
};

const AddSlotPage = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { mode } = (route.params as any) || {};
  
  // Use centralized token management
  const { accessToken, validateAccessToken } = useToken();
  
  // Use useMemo to make dates stable and prevent recreation on every render
  const { dates, monthYear, dateMapping } = useMemo(() => generateDates(), []);
  
  const [selectedDate, setSelectedDate] = useState<number>(dates[0].date);
  const [startTime, setStartTime] = useState<string>('');
  const [endTime, setEndTime] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingAvailabilities, setExistingAvailabilities] = useState<any[]>([]);
  const [filteredEndTimeOptions, setFilteredEndTimeOptions] = useState<string[]>([]);
  const [resetKey, setResetKey] = useState<number>(0);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // Generate time options function with 15-minute intervals
  const generateTimeOptions = useCallback((): string[] => {
    const options: string[] = [];
    const isAllDayMode = mode === 'all-day';


      // Add slot mode: Generate times from 12:00 AM to 11:45 PM in chronological order
      // Generate times from 12:00 AM to 11:45 AM
      for (let hour = 0; hour <= 11; hour++) {
        for (let minute = 0; minute < 60; minute += 15) {
          const period = 'AM';
          let displayHour: string;
          if (hour === 0) {
            displayHour = '12';
          } else if (hour < 10) {
            displayHour = `0${hour}`;
          } else {
            displayHour = hour.toString();
          }
          const timeString = `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
          options.push(timeString);
        }
      }
      
      // Generate times from 12:00 PM to 11:45 PM
      for (let hour = 12; hour <= 23; hour++) {
        for (let minute = 0; minute < 60; minute += 15) {
          const period = 'PM';
          let displayHour: string;
          if (hour === 12) {
            displayHour = '12';
          } else {
            const hour12 = hour - 12;
            displayHour = hour12 < 10 ? `0${hour12}` : hour12.toString();
          }
          const timeString = `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
          options.push(timeString);
        }
      }
    
    return options;
  }, [mode]);

  const timeOptions = useMemo(() => generateTimeOptions(), [generateTimeOptions]);

  // Check if there are unsaved changes
  const hasUnsavedChanges = () => {
    return startTime !== '' || endTime !== '';
  };

  // Reset state function
  const resetState = useCallback(() => {
    setSelectedDate(dates[0].date);
    setStartTime('');
    setEndTime('');
    setFilteredEndTimeOptions([]);
    setError(null);
    setResetKey(prev => prev + 1); // Increment resetKey to force dropdown reset
  }, [dates]); // Now dates is stable thanks to useMemo

  // Handle Android back button
  React.useEffect(() => {
    const backAction = () => {
      if (hasUnsavedChanges()) {
        setShowDiscardModal(true);
        return true; // Prevent default behavior
      }
      return false; // Allow default behavior
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);

    return () => backHandler.remove();
  }, [startTime, endTime]);

  // Wait for token to be ready before fetching
  React.useEffect(() => {
    if (accessToken) {
      const fetchExistingAvailabilities = async () => {
        try {
          const availabilityService = getAvailabilityService();
          const response = await availabilityService.getUserAvailabilities(accessToken);
          
          if (response.getUserAvailabilities) {
            setExistingAvailabilities(response.getUserAvailabilities);
          }
        } catch (error) {
          logger.error('Error fetching existing availabilities', {
            component: 'Account.add-slot',
            action: 'fetchExistingAvailabilities',
            error: error instanceof Error ? error.message : 'Unknown error',
            errorStack: error instanceof Error ? error.stack : undefined
          });
        }
      };

      fetchExistingAvailabilities();
    }
  }, [accessToken]);

  // Reset state and fetch fresh data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      // Reset state on focus
      resetState();
      
      // Silently refresh availabilities if token is available
      if (accessToken) {
        const fetchExistingAvailabilities = async () => {
          try {
            const availabilityService = getAvailabilityService();
            const response = await availabilityService.getUserAvailabilities(accessToken);
            
            if (response.getUserAvailabilities) {
              setExistingAvailabilities(response.getUserAvailabilities);
            }
            } catch (error) {
            logger.error('Error fetching existing availabilities', {
              component: 'Account.add-slot',
              action: 'fetchExistingAvailabilities',
              error: error instanceof Error ? error.message : 'Unknown error',
              errorStack: error instanceof Error ? error.stack : undefined
            });
          }
        };

        fetchExistingAvailabilities();
      }
    }, [resetState, accessToken])
  );

  // Filter start time options to exclude times that conflict with existing availabilities
  const getFilteredStartTimeOptions = () => {
    return timeOptions.filter(time => {
      const [timeStr, period] = time.split(' ');
      const [hours, minutes] = timeStr.split(':');
      let hour24 = parseInt(hours);
      
      if (period === 'PM' && hour24 !== 12) {
        hour24 += 12;
      } else if (period === 'AM' && hour24 === 12) {
        hour24 = 0;
      }

      // Check if this time conflicts with any existing availability for the selected date
      return !existingAvailabilities.some((availability: any) => {
        const availabilityDate = new Date(availability.startTime);
        const selectedDateObj = dateMapping.get(selectedDate);
        
        if (!selectedDateObj) return false;
        
        // Compare dates properly (convert UTC to local date)
        const availabilityLocalDate = new Date(availability.startTime);
        const isDateMatch = availabilityLocalDate.getDate() === selectedDateObj.getDate() &&
                           availabilityLocalDate.getMonth() === selectedDateObj.getMonth() &&
                           availabilityLocalDate.getFullYear() === selectedDateObj.getFullYear();
        
        if (!isDateMatch) return false;
        
        // Convert UTC times to local times for comparison
        const availabilityStart = new Date(availability.startTime);
        const availabilityEnd = new Date(availability.endTime);
        
        // Get local hours from the UTC times
        const availabilityStartHour = availabilityStart.getHours();
        const availabilityEndHour = availabilityEnd.getHours();
        
        
        
        // Check if the time falls within any existing availability slot
        // OR if selecting this time would create an overlapping slot
        const isWithinExistingSlot = hour24 >= availabilityStartHour && hour24 < availabilityEndHour;
        
        // Check if selecting this time would create an overlapping slot
        // We need to check if any reasonable end time would overlap
        const timeIndex = timeOptions.findIndex(option => option === time);
        if (timeIndex === -1) return isWithinExistingSlot;
        
        // Check if selecting this start time would create a slot that overlaps with existing slot
        // We'll check a few reasonable end times (next 30 min, 1 hour, 1.5 hours)
        const reasonableEndTimes = timeOptions.slice(timeIndex + 1, timeIndex + 4); // Check next 3 time slots
        
        const wouldCreateOverlap = reasonableEndTimes.some(endTime => {
          const [endTimeStr, endPeriod] = endTime.split(' ');
          const [endHours, endMinutes] = endTimeStr.split(':');
          let endHour24 = parseInt(endHours);
          
          if (endPeriod === 'PM' && endHour24 !== 12) {
            endHour24 += 12;
          } else if (endPeriod === 'AM' && endHour24 === 12) {
            endHour24 = 0;
          }
          
          // Check if this time range would overlap with existing slot
          return (
            (hour24 < availabilityEndHour && endHour24 > availabilityStartHour) ||
            (hour24 >= availabilityStartHour && hour24 < availabilityEndHour) ||
            (endHour24 > availabilityStartHour && endHour24 <= availabilityEndHour)
          );
        });
        
        return isWithinExistingSlot || wouldCreateOverlap;
      });
    });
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

  const handleDateSelect = (date: number) => {
    setSelectedDate(date);
    // Reset times when date changes
    setStartTime('');
    setEndTime('');
    setFilteredEndTimeOptions([]);
  };

  // Check if a time conflicts with existing availabilities
  const isTimeConflicting = (time: string, selectedDateNum: number): boolean => {
    const [timeStr, period] = time.split(' ');
    const [hours, minutes] = timeStr.split(':');
    let hour24 = parseInt(hours);
    
    if (period === 'PM' && hour24 !== 12) {
      hour24 += 12;
    } else if (period === 'AM' && hour24 === 12) {
      hour24 = 0;
    }
    
    // Check against existing availabilities for the selected date
    return existingAvailabilities.some((availability: any) => {
      const availabilityDate = new Date(availability.startTime);
      const isDateMatch = availabilityDate.getDate() === selectedDateNum;
      
      if (!isDateMatch) return false;
      
      const availabilityStart = new Date(availability.startTime);
      const availabilityEnd = new Date(availability.endTime);
      
      // Create a date object for the time to check
      const checkTime = new Date(availability.startTime); // Use availability date as base
      checkTime.setHours(hour24, parseInt(minutes), 0, 0);
      
      // Check if the time falls within any existing availability slot
      return checkTime >= availabilityStart && checkTime < availabilityEnd;
    });
  };

  // Generate filtered end time options based on selected start time
  // This follows the same logic as book-slot.tsx
  const generateFilteredEndTimeOptions = (selectedStartTime: string) => {
    if (!selectedStartTime) {
      setFilteredEndTimeOptions([]);
      return;
    }

    // Parse start time - handle cases with or without space (like book-slot.tsx)
    let startTimeStr, startPeriod;
    if (selectedStartTime.includes(' ')) {
      [startTimeStr, startPeriod] = selectedStartTime.split(' ');
    } else {
      // If no space, try to extract period from the end
      if (selectedStartTime.includes('PM')) {
        startTimeStr = selectedStartTime.replace('PM', '').trim();
        startPeriod = 'PM';
      } else if (selectedStartTime.includes('AM')) {
        startTimeStr = selectedStartTime.replace('AM', '').trim();
        startPeriod = 'AM';
      } else {
        startTimeStr = selectedStartTime;
        startPeriod = undefined;
      }
    }

    const [startHours, startMinutes] = startTimeStr.split(':');
    let startHour24 = parseInt(startHours);
    
    if (startPeriod === 'PM' && startHour24 !== 12) {
      startHour24 += 12;
    } else if (startPeriod === 'AM' && startHour24 === 12) {
      startHour24 = 0;
    }

    // Find the position of start time in timeOptions
    const startTimeIndex = timeOptions.findIndex(option => option === selectedStartTime);
    if (startTimeIndex === -1) {
      setFilteredEndTimeOptions([]);
      return;
    }

    // Get all time options after the start time (minimum 15 minutes later since we use 15-min intervals)
    // This ensures end time is always after start time
    const availableEndTimes = timeOptions.slice(startTimeIndex + 1);
    const selectedDateObj = dateMapping.get(selectedDate);
    
    if (!selectedDateObj) {
      setFilteredEndTimeOptions([]);
      return;
    }
    
    // Filter out times that conflict with existing availabilities
    const filteredTimes = availableEndTimes.filter(endTimeOption => {
      // Parse end time - handle cases with or without space (like book-slot.tsx)
      let endTimeStr, endPeriod;
      if (endTimeOption.includes(' ')) {
        [endTimeStr, endPeriod] = endTimeOption.split(' ');
      } else {
        if (endTimeOption.includes('PM')) {
          endTimeStr = endTimeOption.replace('PM', '').trim();
          endPeriod = 'PM';
        } else if (endTimeOption.includes('AM')) {
          endTimeStr = endTimeOption.replace('AM', '').trim();
          endPeriod = 'AM';
        } else {
          endTimeStr = endTimeOption;
          endPeriod = undefined;
        }
      }

      const [endHours, endMinutes] = endTimeStr.split(':');
      let endHour24 = parseInt(endHours);
      
      if (endPeriod === 'PM' && endHour24 !== 12) {
        endHour24 += 12;
      } else if (endPeriod === 'AM' && endHour24 === 12) {
        endHour24 = 0;
      }

      // Create date objects for the selected time range using the selected date
      const selectedStartDateTime = new Date(selectedDateObj);
      selectedStartDateTime.setHours(startHour24, parseInt(startMinutes), 0, 0);
      
      const selectedEndDateTime = new Date(selectedDateObj);
      selectedEndDateTime.setHours(endHour24, parseInt(endMinutes), 0, 0);
      
      // Ensure end time is after start time (handle next day case)
      if (selectedEndDateTime <= selectedStartDateTime) {
        selectedEndDateTime.setDate(selectedEndDateTime.getDate() + 1);
      }

      // Check if the time range (startTime to this end time) conflicts with existing availabilities
      return !existingAvailabilities.some((availability: any) => {
        // Compare dates properly (convert UTC to local date)
        const availabilityLocalDate = new Date(availability.startTime);
        const isDateMatch = availabilityLocalDate.getDate() === selectedDateObj.getDate() &&
                           availabilityLocalDate.getMonth() === selectedDateObj.getMonth() &&
                           availabilityLocalDate.getFullYear() === selectedDateObj.getFullYear();
        
        if (!isDateMatch) return false;
        
        // Convert UTC times to local times for comparison
        const availabilityStart = new Date(availability.startTime);
        const availabilityEnd = new Date(availability.endTime);
        
        // Check for overlap: if the new slot overlaps with existing slot
        // Two time ranges overlap if: start1 < end2 && start2 < end1
        const hasOverlap = selectedStartDateTime < availabilityEnd && availabilityStart < selectedEndDateTime;
        
        return hasOverlap;
      });
    });

    setFilteredEndTimeOptions(filteredTimes);
  };

     const handleStartTimeChange = (time: string) => {
     setStartTime(time);
     setEndTime(''); // Reset end time when start time changes
     generateFilteredEndTimeOptions(time);
   };

   const handleEndTimeChange = (time: string) => {
     setEndTime(time);
   };

  const handleProceedToCheckout = async () => {
    if (!startTime || !endTime) {
      setError('Please select both start and end time');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      if (!accessToken) {
        throw new Error('No access token found');
      }

      // Format dates to ISO strings
      const startTimeISO = formatDateTimeToISO(dateMapping.get(selectedDate) || new Date(), startTime);
      const endTimeISO = formatDateTimeToISO(dateMapping.get(selectedDate) || new Date(), endTime);

      const availabilityService = getAvailabilityService();
             const response = await availabilityService.setAvailability(
        startTimeISO,
        endTimeISO,
        false, // deleteOverlaps set to false by default
        accessToken
      );

      logger.log('Availability set successfully', {
        component: 'Account.add-slot',
        action: 'handleSubmit',
        slotsCount: existingAvailabilities.length
      });
      
      // Reset form after successful submission
      resetState();
      
      // Show success modal and then navigate back
      setShowSuccessModal(true);
      
    } catch (err) {
      logger.error('Error setting availability', {
        component: 'Account.add-slot',
        action: 'handleSubmit',
        error: err instanceof Error ? err.message : 'Unknown error',
        errorStack: err instanceof Error ? err.stack : undefined
      });
      const errorMsg = extractErrorMessage(err);
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={[styles.backIcon, { tintColor: COLORS.titleWhite }]} />
          <Text style={styles.headerTitle}>Add Slot</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
        
        <DateTimeSelector
          selectedDate={selectedDate}
          onDateSelect={handleDateSelect}
          startTime={startTime}
          endTime={endTime}
          onStartTimeChange={handleStartTimeChange}
          onEndTimeChange={handleEndTimeChange}
          dates={dates}
          startTimeOptions={getFilteredStartTimeOptions()}
          endTimeOptions={filteredEndTimeOptions}
          monthText={monthYear}
          resetKey={resetKey}
        />
      </ScrollView>

      {/* Bottom Button */}
      <View style={styles.bottomContainer}>
        <FilledButton
          title={loading ? "Saving..." : "Save Slot"}
          onPress={handleProceedToCheckout}
          disabled={!startTime || !endTime || loading}
        />
      </View>

      {/* Success Modal */}
      <NoticeModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        message="Time slot has been added successfully!"
        title="Success"
        type="success"
      />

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
                Your changes haven&apos;t been saved.{'\n'}Are you sure you want to exit without saving?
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
    paddingHorizontal: 24,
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
    fontSize: 20,
    letterSpacing: 0.5,
    fontWeight: '500',
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 24,
  },
  bottomContainer: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: COLORS.background,
  },
  errorContainer: {
    backgroundColor: '#130B34',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FF6B6B',
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 14,
    textAlign: 'center',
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

export default AddSlotPage; 