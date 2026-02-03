import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BackImage } from '../../src/assets/icons';
import DateTimeSelector, { DateData } from '../../src/components/pages/DateTimeSelector';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import { COLORS } from '../../src/constants/Colors';
import { getProfileService } from '../../src/services';
import { setAvailableSlots, setLoading, setSelectedSlot } from '../../src/store/slices/bookingSlice';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

const BookSlotPage = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { reschedule, sessionId, sessionType: rescheduleSessionType } = (route.params as any) || {};
  const dispatch = useDispatch();
  const profileService = getProfileService();
  
  // Check if this is reschedule mode
  const isRescheduleMode = reschedule === 'true';
  
  // Redux state
  const { selectedExpert, sessionType, availableSlots, loading } = useSelector(
    (state: RootState) => state.booking
  );

  // Local state
  const [selectedDate, setSelectedDate] = useState<number>(0);
  const [startTime, setStartTime] = useState<string>('');
  const [endTime, setEndTime] = useState<string>('');
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [availableDates, setAvailableDates] = useState<DateData[]>([]);
  const [startTimeOptions, setStartTimeOptions] = useState<string[]>([]);
  const [endTimeOptions, setEndTimeOptions] = useState<string[]>([]);
  const [monthText, setMonthText] = useState<string>('June 2025');
  const [matchingSlotData, setMatchingSlotData] = useState<any>(null);
  const [isViewingToday, setIsViewingToday] = useState<boolean>(false);

  // Filter time options based on selected date
  const filterTimeOptionsByDate = (selectedDateNum: number, slots: any[]) => {
    
    const filteredSlots = slots.filter((slot: any) => {
      const slotDate = new Date(slot.startTime);
      const isDateMatch = slotDate.getDate() === selectedDateNum;
      return isDateMatch;
    });

    // Get current date and time for comparison
    const now = new Date();
    const currentDate = now.getDate();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    const isToday = (selectedDateNum === currentDate && 
                     filteredSlots.length > 0 && 
                     new Date(filteredSlots[0].startTime).getMonth() === currentMonth &&
                     new Date(filteredSlots[0].startTime).getFullYear() === currentYear);

    logger.debug('Time filtering debug', {
      component: 'BookSession.book-slot',
      action: 'filterTimeOptions',
      selectedDate: selectedDateNum,
      currentDate: currentDate,
      isToday: isToday,
      currentTime: now.toLocaleTimeString()
    });

    // Generate all possible start times with 15-minute intervals for each slot
    const allStartTimes: string[] = [];
    
    filteredSlots.forEach((slot: any, index: number) => {
      logger.debug('Processing slot', {
        component: 'BookSession.book-slot',
        action: 'filterTimeOptions',
        slotIndex: index + 1,
        slotId: slot.id || 'unknown'
      });
      const startTime = new Date(slot.startTime);
      const endTime = new Date(slot.endTime);
      
      logger.debug('Slot time range', {
        component: 'BookSession.book-slot',
        action: 'filterTimeOptions',
        startTime: startTime.toLocaleTimeString(),
        endTime: endTime.toLocaleTimeString()
      });
      
      // Generate 15-minute intervals from start time to end time (excluding last 15 min)
      let currentTime = new Date(startTime);
      let intervalCount = 0;
      
      while (currentTime < endTime) {
        const timeString = currentTime.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });
        
        // For today, only show times that haven't passed yet (no buffer)
        // For future dates, show all times
        const hasTimePassed = isToday && currentTime <= now;
        
        if (!hasTimePassed) {
          // Only add if it's not already in the array (to avoid duplicates)
          if (!allStartTimes.includes(timeString)) {
            allStartTimes.push(timeString);
          }
        } else {
          const actualTimeUntilSlot = Math.round((currentTime.getTime() - now.getTime()) / (1000 * 60));
          logger.debug('Time slot passed', {
            component: 'BookSession.book-slot',
            action: 'filterTimeOptions',
            timeString: timeString,
            timeDifferenceMinutes: actualTimeUntilSlot
          });
        }
        
        // Move to next 15-minute interval
        currentTime.setMinutes(currentTime.getMinutes() + 15);
        intervalCount++;
        
        // Stop if adding 15 minutes would exceed the end time
        if (currentTime >= endTime) {
          logger.debug('Reached end time, stopping intervals', {
            component: 'BookSession.book-slot',
            action: 'filterTimeOptions'
          });
          break;
        }
      }
    });

    // Sort the times chronologically
    allStartTimes.sort((a, b) => {
      const timeA = new Date(`2000-01-01 ${a}`);
      const timeB = new Date(`2000-01-01 ${b}`);
      return timeA.getTime() - timeB.getTime();
    });

    logger.debug('Final sorted start times', {
      component: 'BookSession.book-slot',
      action: 'filterTimeOptions',
      startTimesCount: allStartTimes.length,
      isToday: isToday
    });
    
    // If no times are available for today, show a helpful message
    if (isToday && allStartTimes.length === 0) {
      logger.warn('No available start times for today (all times have passed)', {
        component: 'BookSession.book-slot',
        action: 'filterTimeOptions'
      });
    }

    setStartTimeOptions(allStartTimes);
    setEndTimeOptions([]); // Clear end times initially
    setIsViewingToday(isToday); // Track if we're viewing today's slots
    
    // Reset selected times when date changes
    setStartTime('');
    setEndTime('');
  };

  // Generate 15-minute intervals from start time to end time
  const generateEndTimeOptions = (selectedStartTime: string, selectedDateNum: number, slots: any[]) => {
    logger.debug('Generate end time options', {
      component: 'BookSession.book-slot',
      action: 'generateEndTimeOptions',
      selectedStartTime: selectedStartTime,
      selectedDate: selectedDateNum
    });
    
    // Convert selected start time to a Date object for comparison
    let time, period;
    if (selectedStartTime.includes(' ')) {
      [time, period] = selectedStartTime.split(' ');
    } else {
      // If no space, try to extract period from the end
      if (selectedStartTime.includes('PM')) {
        time = selectedStartTime.replace('PM', '').trim();
        period = 'PM';
      } else if (selectedStartTime.includes('AM')) {
        time = selectedStartTime.replace('AM', '').trim();
        period = 'AM';
      } else {
        time = selectedStartTime;
        period = undefined;
      }
    }
    
    const [hours, minutes] = time.split(':');
    let hour24 = parseInt(hours);
    
    if (period === 'PM' && hour24 !== 12) {
      hour24 += 12;
    } else if (period === 'AM' && hour24 === 12) {
      hour24 = 0;
    }
    
    // Find the slot that contains the selected start time
    const matchingSlot = slots.find((slot: any) => {
      const slotDate = new Date(slot.startTime);
      const slotStartTime = new Date(slot.startTime);
      const slotEndTime = new Date(slot.endTime);
      
      // Check if date matches
      const isDateMatch = slotDate.getDate() === selectedDateNum;
      
      // Create a date object for the selected time using the slot's actual date
      const selectedTimeDate = new Date(slot.startTime); // Use slot's date as base
      selectedTimeDate.setHours(hour24, parseInt(minutes), 0, 0);
      
      // Check if selected time falls within this slot's time range
      // Use a more flexible comparison that accounts for timezone differences
      const slotStartHour = slotStartTime.getHours();
      const slotStartMinute = slotStartTime.getMinutes();
      const slotEndHour = slotEndTime.getHours();
      const slotEndMinute = slotEndTime.getMinutes();
      
      const selectedHour = selectedTimeDate.getHours();
      const selectedMinute = selectedTimeDate.getMinutes();
      
      // Convert to minutes for easier comparison
      const slotStartMinutes = slotStartHour * 60 + slotStartMinute;
      const slotEndMinutes = slotEndHour * 60 + slotEndMinute;
      const selectedMinutes = selectedHour * 60 + selectedMinute;
      
      const isTimeInSlot = selectedMinutes >= slotStartMinutes && selectedMinutes < slotEndMinutes;
      
      logger.debug('Slot check', {
        component: 'BookSession.book-slot',
        action: 'generateEndTimeOptions',
        slotDate: slotDate.getDate(),
        selectedDate: selectedDateNum,
        isDateMatch: isDateMatch,
        isTimeInSlot: isTimeInSlot
      });
      
      return isDateMatch && isTimeInSlot;
    });

    if (!matchingSlot) {
      logger.warn('No slot found for date and time', {
        component: 'BookSession.book-slot',
        action: 'generateEndTimeOptions',
        selectedDate: selectedDateNum,
        selectedStartTime: selectedStartTime
      });
      setEndTimeOptions([]);
      setMatchingSlotData(null);
      return;
    }

    logger.debug('Found matching slot', {
      component: 'BookSession.book-slot',
      action: 'generateEndTimeOptions',
      slotId: matchingSlot.id || 'unknown'
    });
    
    // Store the selected slot for later use
    setMatchingSlotData(matchingSlot);

    const slotStartTime = new Date(matchingSlot.startTime);
    const slotEndTime = new Date(matchingSlot.endTime);
    
    logger.debug('Slot time range', {
      component: 'BookSession.book-slot',
      action: 'generateEndTimeOptions',
      slotStart: slotStartTime.toLocaleTimeString(),
      slotEnd: slotEndTime.toLocaleTimeString()
    });
    
    // Create a new date object for the selected time using the slot's actual date
    const actualStartTime = new Date(matchingSlot.startTime); // Use matching slot's date
    actualStartTime.setHours(hour24, parseInt(minutes), 0, 0);
    
    logger.debug('Time conversion', {
      component: 'BookSession.book-slot',
      action: 'generateEndTimeOptions',
      originalTime: selectedStartTime,
      hour24: hour24,
      actualStartTime: actualStartTime.toLocaleTimeString()
    });
    
    // Generate 15-minute intervals from the selected start time
    // Allow for longer durations by extending beyond the slot if needed
    const intervals = [];
    let currentTime = new Date(actualStartTime);
    currentTime.setMinutes(currentTime.getMinutes() + 15); // Start from 15 minutes after selected start time
    let intervalCount = 0;
    const maxDuration = 4 * 60; // Maximum 4 hours (240 minutes)
    const maxEndTime = new Date(actualStartTime.getTime() + maxDuration * 60 * 1000);

    logger.debug('Starting interval generation', {
      component: 'BookSession.book-slot',
      action: 'generateEndTimeOptions',
      startTime: currentTime.toLocaleTimeString(),
      maxEndTime: maxEndTime.toLocaleTimeString()
    });

    // Generate intervals up to either slot end time or max duration, whichever comes first
    while (currentTime <= slotEndTime && currentTime <= maxEndTime) {
      const timeString = currentTime.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
      intervals.push(timeString);
      currentTime.setMinutes(currentTime.getMinutes() + 15);
      intervalCount++;
    }

    logger.debug('Final end time options generated', {
      component: 'BookSession.book-slot',
      action: 'generateEndTimeOptions',
      intervalsCount: intervals.length
    });
    setEndTimeOptions(intervals);
    setEndTime(''); // Reset end time selection
  };

  // Fetch access token on mount
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const token = await AsyncStorage.getItem('accessToken');
        if (!token) {
          Alert.alert('Error', 'Please login again');
          navigation.replace('Auth', { screen: 'Login' });
          return;
        }
        setAccessToken(token);
      } catch (error) {
        logger.error('Error fetching access token', {
          component: 'BookSession.book-slot',
          action: 'fetchToken',
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
        Alert.alert('Error', 'Failed to fetch access token');
      }
    };
    fetchToken();
  }, [navigation]);

  // Check if expert is selected
  useEffect(() => {
    if (!selectedExpert) {
      navigation.replace('MainTabs');
      return;
    }
  }, [selectedExpert, navigation]);

  // Fetch available slots when we have token and expert
  useEffect(() => {
    const fetchAvailableSlots = async () => {
      if (!accessToken || !selectedExpert) return;

      try {
        dispatch(setLoading(true));
        logger.debug('Fetching available slots', {
          component: 'BookSession.book-slot',
          action: 'fetchAvailableSlots',
          expertId: selectedExpert.id
        });
        const data = await profileService.getScheduledSlots(accessToken, selectedExpert.id);
        
        if (data?.getExpertAvailabilities) {
          dispatch(setAvailableSlots(data.getExpertAvailabilities));
          
          // Process availability data to create dates
          const slots = data.getExpertAvailabilities;
          const uniqueDates = new Map();
          
          slots.forEach((slot: any) => {
            const date = new Date(slot.startTime);
            const dayNumber = date.getDate();
            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
            
            if (!uniqueDates.has(dayNumber)) {
              uniqueDates.set(dayNumber, {
                date: dayNumber,
                day: dayName,
                isSelected: false
              });
            }
          });
          
          // Convert to array and set first date as selected
          const datesArray = Array.from(uniqueDates.values());
          if (datesArray.length > 0) {
            datesArray[0].isSelected = true;
            setSelectedDate(datesArray[0].date);
            
            // Set dynamic month text based on first available date
            const firstSlot = slots[0];
            const monthYear = new Date(firstSlot.startTime).toLocaleDateString('en-US', {
              month: 'long',
              year: 'numeric'
            });
            setMonthText(monthYear);
          }
          
          setAvailableDates(datesArray);
          
          // Set initial time options for the first date
          if (datesArray.length > 0) {
            filterTimeOptionsByDate(datesArray[0].date, slots);
          }
        }
      } catch (error) {
        logger.error('Error fetching available slots', {
          component: 'BookSession.book-slot',
          action: 'fetchAvailableSlots',
          expertId: selectedExpert.id,
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
        Alert.alert('Error', 'Failed to fetch available slots.');
        setAvailableDates([]);
        setStartTimeOptions([]);
        setEndTimeOptions([]);
      } finally {
        dispatch(setLoading(false));
      }
    };

    fetchAvailableSlots();
  }, [accessToken, selectedExpert, dispatch, profileService]);

  // Auto-refresh time options every minute when viewing today's slots
  useEffect(() => {
    if (isViewingToday && availableSlots.length > 0) {
      logger.debug('Setting up auto-refresh for today\'s time slots', {
        component: 'BookSession.book-slot',
        action: 'useEffect'
      });
      
      const interval = setInterval(() => {
        logger.debug('Auto-refreshing time options for today', {
          component: 'BookSession.book-slot',
          action: 'autoRefresh'
        });
        filterTimeOptionsByDate(selectedDate, availableSlots);
      }, 60000); // Refresh every minute

      return () => {
        logger.debug('Clearing auto-refresh interval', {
          component: 'BookSession.book-slot',
          action: 'useEffect'
        });
        clearInterval(interval);
      };
    }
  }, [isViewingToday, availableSlots, selectedDate]);

  const handleBackPress = () => {
    logger.log('Navigating back to home from book slot', {
      component: 'BookSession.book-slot',
      action: 'handleBackPress'
    });
    navigation.replace('MainTabs');
  };

  const handleDateSelect = (date: number) => {
    setSelectedDate(date);
    // Filter time options based on selected date
    if (availableSlots.length > 0) {
      filterTimeOptionsByDate(date, availableSlots);
    }
  };

  const handleStartTimeChange = (time: string) => {
    logger.debug('Start time selected', {
      component: 'BookSession.book-slot',
      action: 'handleStartTimeChange',
      time: time
    });
    setStartTime(time);
    // Generate end time options based on selected start time
    if (time && availableSlots.length > 0) {
      generateEndTimeOptions(time, selectedDate, availableSlots);
    }
  };

  const handleEndTimeChange = (time: string) => {
    logger.debug('End time selected', {
      component: 'BookSession.book-slot',
      action: 'handleEndTimeChange',
      time: time
    });
    setEndTime(time);
    
    // Calculate and log duration when end time is selected
    if (startTime && time && matchingSlotData) {
      // Fix the start time parsing
      let startTimeStr, startPeriod;
      if (startTime.includes(' ')) {
        [startTimeStr, startPeriod] = startTime.split(' ');
      } else {
        // If no space, try to extract period from the end
        if (startTime.includes('PM')) {
          startTimeStr = startTime.replace('PM', '').trim();
          startPeriod = 'PM';
        } else if (startTime.includes('AM')) {
          startTimeStr = startTime.replace('AM', '').trim();
          startPeriod = 'AM';
        } else {
          startTimeStr = startTime;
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
      
      // Fix the time parsing - handle cases where there might not be a space
      let endTimeStr, endPeriod;
      if (time.includes(' ')) {
        [endTimeStr, endPeriod] = time.split(' ');
      } else {
        // If no space, try to extract period from the end
        if (time.includes('PM')) {
          endTimeStr = time.replace('PM', '').trim();
          endPeriod = 'PM';
        } else if (time.includes('AM')) {
          endTimeStr = time.replace('AM', '').trim();
          endPeriod = 'AM';
        } else {
          endTimeStr = time;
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
      
      // Use the matching slot's actual date instead of current date
      const slotDate = new Date(matchingSlotData.startTime);
      
      const startDateTime = new Date(slotDate);
      startDateTime.setHours(startHour24, parseInt(startMinutes), 0, 0);
      
      const endDateTime = new Date(slotDate);
      endDateTime.setHours(endHour24, parseInt(endMinutes), 0, 0);
      

      
      // Handle case where end time is on the next day (e.g., 11:30 PM to 1:00 AM)
      if (endDateTime <= startDateTime) {
        endDateTime.setDate(endDateTime.getDate() + 1);
      }
      
      const durationInMs = endDateTime.getTime() - startDateTime.getTime();
      const durationInMinutes = Math.floor(durationInMs / (1000 * 60));
      
      logger.debug('End time selection', {
        component: 'BookSession.book-slot',
        action: 'handleEndTimeChange',
        startTime: startTime,
        endTime: time,
        startDateTime: startDateTime.toLocaleString(),
        endDateTime: endDateTime.toLocaleString(),
        durationMinutes: durationInMinutes,
        durationHours: (durationInMinutes / 60).toFixed(2)
      });
    }
  };

  const handleProceedToCheckout = () => {
    // Use the matching slot's actual date instead of current date
    const slotDate = new Date(matchingSlotData.startTime);
    
    // Parse start time
    let startTimeStr, startPeriod;
    if (startTime.includes(' ')) {
      [startTimeStr, startPeriod] = startTime.split(' ');
    } else {
      // If no space, try to extract period from the end
      if (startTime.includes('PM')) {
        startTimeStr = startTime.replace('PM', '').trim();
        startPeriod = 'PM';
      } else if (startTime.includes('AM')) {
        startTimeStr = startTime.replace('AM', '').trim();
        startPeriod = 'AM';
      } else {
        startTimeStr = startTime;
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
    
    // Create start datetime using the slot's date and selected time
    // Use local timezone to avoid timezone conversion issues
    const selectedStartDateTime = new Date(slotDate);
    selectedStartDateTime.setHours(startHour24, parseInt(startMinutes), 0, 0);
    
    // Parse end time
    let endTimeStr, endPeriod;
    if (endTime.includes(' ')) {
      [endTimeStr, endPeriod] = endTime.split(' ');
    } else {
      // If no space, try to extract period from the end
      if (endTime.includes('PM')) {
        endTimeStr = endTime.replace('PM', '').trim();
        endPeriod = 'PM';
      } else if (endTime.includes('AM')) {
        endTimeStr = endTime.replace('AM', '').trim();
        endPeriod = 'AM';
      } else {
        endTimeStr = endTime;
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
    

    
    // Create end datetime using the same slot's date and selected time
    const selectedEndDateTime = new Date(slotDate);
    selectedEndDateTime.setHours(endHour24, parseInt(endMinutes), 0, 0);
    
    // Handle case where end time is on the next day (e.g., 11:30 PM to 1:00 AM)
    if (selectedEndDateTime <= selectedStartDateTime) {
      selectedEndDateTime.setDate(selectedEndDateTime.getDate() + 1);
    }
    
    // Ensure both dates are in the same timezone context
    // Use a more reliable approach to avoid timezone issues
    const finalStartDateTime = new Date(selectedStartDateTime);
    const finalEndDateTime = new Date(selectedEndDateTime);
    
    // Calculate duration in minutes and log it
    const durationInMs = finalEndDateTime.getTime() - finalStartDateTime.getTime();
    const durationInMinutes = Math.floor(durationInMs / (1000 * 60));
    
    logger.debug('Duration calculation', {
      component: 'BookSession.book-slot',
      action: 'handleProceedToCheckout',
      startTime: startTime,
      endTime: endTime,
      startDateTimeLocal: finalStartDateTime.toLocaleString('en-US'),
      endDateTimeLocal: finalEndDateTime.toLocaleString('en-US'),
      startDateTimeISO: finalStartDateTime.toISOString(),
      endDateTimeISO: finalEndDateTime.toISOString(),
      durationMs: durationInMs,
      durationMinutes: durationInMinutes,
      durationHours: durationInMinutes / 60
    });
    
    // Validate duration
    if (durationInMinutes <= 0) {
      logger.error('Invalid duration calculated', {
        component: 'BookSession.book-slot',
        action: 'handleProceedToCheckout',
        durationMinutes: durationInMinutes
      });
      Alert.alert('Error', 'Invalid time selection. End time must be after start time.');
      return;
    }
    
    // Store the selected slot in Redux
    const slotInfo = {
      userAvailabilityId: matchingSlotData?.userAvailabilityId || '',
      startTime: finalStartDateTime.toISOString(),
      endTime: finalEndDateTime.toISOString(),
      date: selectedDate.toString(),
    };
    
    dispatch(setSelectedSlot(slotInfo));
    
    // Navigate to the appropriate session type page
    if (isRescheduleMode) {
      // For reschedule mode, always navigate to video page with reschedule params
      navigation.navigate('BookSessionVideo', { reschedule: true, sessionId, sessionType: rescheduleSessionType });
    } else if (sessionType === 'video') {
      navigation.navigate('BookSessionVideo');
    } else {
      navigation.navigate('BookSessionChat');
    }
  };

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
          <Text style={styles.headerTitle}>{isRescheduleMode ? 'Reschedule Session' : 'Book a Slot'}</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.buttonBackground} />
          <Text style={styles.loadingText}>Loading available slots...</Text>
        </View>
      ) : availableDates.length === 0 || startTimeOptions.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>No Available Slots</Text>
          <Text style={styles.emptyText}>
            {isRescheduleMode 
              ? "This expert doesn't have any available slots for rescheduling at the moment."
              : "This expert doesn't have any available slots at the moment."
            }
          </Text>
          <Text style={styles.emptySubtext}>
            Please check back later or contact the expert directly.
          </Text>
        </View>
      ) : (
        <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          <DateTimeSelector
            selectedDate={selectedDate}
            onDateSelect={handleDateSelect}
            startTime={startTime}
            endTime={endTime}
            onStartTimeChange={handleStartTimeChange}
            onEndTimeChange={handleEndTimeChange}
            dates={availableDates}
            startTimeOptions={startTimeOptions}
            endTimeOptions={endTimeOptions}
            monthText={monthText}
          />
        </ScrollView>
      )}

             {/* Bottom Button - Only show when slots are available */}
       {(availableDates.length > 0 && startTimeOptions.length > 0) && (
         <View style={styles.bottomContainer}>
           <FilledButton
             title={isRescheduleMode ? "Continue to Reschedule" : "Proceed to Checkout"}
             onPress={handleProceedToCheckout}
             disabled={!startTime || !endTime || loading}
           />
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
    fontSize: 22,
    letterSpacing: 0.5,
    fontWeight: '500',
  },
  expertInfo: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  expertName: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  sessionTypeText: {
    color: COLORS.buttonBackground,
    fontSize: 14,
    fontWeight: '500',
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 24,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.supportText,
    fontSize: 16,
    marginTop: 12,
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    color: COLORS.titleWhite,
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  emptyText: {
    color: COLORS.supportText,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 24,
  },
  emptySubtext: {
    color: COLORS.supportText,
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.8,
    lineHeight: 20,
  },
  bottomContainer: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: COLORS.background,
  },
});

export default BookSlotPage; 