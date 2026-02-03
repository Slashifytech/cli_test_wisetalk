import React, { useState } from 'react';
import { Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TimeImage, WarningImage } from '../../../assets/icons';
import { COLORS } from '../../../constants/Colors';
import { useToken } from '../../../hooks/useToken';
import { getAvailabilityService } from '../../../services';
import { extractErrorMessage } from '../../../utils/errorHandler';
import ShowLogs from '../../../utils/logger';
import logger from '../../../utils/logger';
import CustomCheckbox from '../checkbox/CustomCheckbox';
import TimeDropdown from '../dropdown/TimeDropdown';
import NoticeModal from './NoticeModal';

interface AllDayAvailabilityModalProps {
  visible: boolean;
  onClose: () => void;
  onContinue: (option: 'all-day' | 'custom', startTime?: string, endTime?: string) => void;
}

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

// Generate days list depending on mode (all-day vs custom)
// - all-day: if current time >= 10:45 PM, show next 6 days then current day (as 7th)
//            else, show next 7 days (exclude today)
// - custom: show today + next 6 days (existing behavior)
const generateNext7Days = (mode: 'all-day' | 'custom'): Date[] => {
  const now = new Date();
  const today = new Date(now);
  const dates: Date[] = [];

  if (mode === 'all-day') {
    const isAfterOrAt1045PM =
      now.getHours() > 22 || (now.getHours() === 22 && now.getMinutes() >= 45);

    if (isAfterOrAt1045PM) {
      // Next 6 days first
      for (let i = 1; i <= 6; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        dates.push(d);
      }
      // Then include current day as the 7th (to appear at the end, e.g., Mon..Sun)
      dates.push(new Date(today));
    } else {
      // Include today then next 6 days (always show current day before 10:45 PM)
      dates.push(new Date(today));
      for (let i = 1; i <= 6; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        dates.push(d);
      }
    }
  } else {
    // custom: include today + next 6 days
    for (let i = 0; i <= 6; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      dates.push(d);
    }
  }

  return dates;
};

const AllDayAvailabilityModal: React.FC<AllDayAvailabilityModalProps> = ({
  visible,
  onClose,
  onContinue,
}) => {
  // Use centralized token management
  const { accessToken, validateAccessToken } = useToken();
  const [selectedOption, setSelectedOption] = useState<'all-day' | 'custom'>('all-day');
  const [startTime, setStartTime] = useState<string>('');
  const [endTime, setEndTime] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [filteredEndTimeOptions, setFilteredEndTimeOptions] = useState<string[]>([]);
  const [errorModalVisible, setErrorModalVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successDetails, setSuccessDetails] = useState<{
    option: 'all-day' | 'custom';
    windowText: string;
  } | null>(null);
  
  // Generate next 7 days - behavior depends on selected option
  const next7Days = React.useMemo(
    () => generateNext7Days(selectedOption),
    [visible, selectedOption]
  );
  
  // Day selection state - initialize all days as selected by default
  const [selectedDays, setSelectedDays] = useState<boolean[]>(() => 
    new Array(7).fill(true)
  );
  
  // Reset days selection and times when modal opens/closes
  React.useEffect(() => {
    if (visible) {
      setSelectedDays(new Array(7).fill(true));
      setSelectedOption('all-day');
      setStartTime('');
      setEndTime('');
      setFilteredEndTimeOptions([]);
      setErrorModalVisible(false);
      setErrorMessage('');
      setShowConfirmation(false);
      setShowSuccessModal(false);
      setSuccessDetails(null);
    }
  }, [visible]);

  // Generate time options with 15-minute intervals
  const generateTimeOptions = React.useCallback((): string[] => {
    const options: string[] = [];
    
    // If custom time slots are selected, generate times in chronological order (12:00 AM to 11:45 PM)
    if (selectedOption === 'custom') {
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
    } else {
      // All-day mode: Generate times from 11:00 AM to 11:45 PM with 15-minute intervals
      for (let hour = 11; hour <= 23; hour++) {
        for (let minute = 0; minute < 60; minute += 15) {
          const period = hour >= 12 ? 'PM' : 'AM';
          const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
          const timeString = `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
          options.push(timeString);
        }
      }
      
      // Generate times from 12:00 AM to 10:45 AM with 15-minute intervals
      for (let hour = 0; hour <= 10; hour++) {
        for (let minute = 0; minute < 60; minute += 15) {
          const period = hour >= 12 ? 'PM' : 'AM';
          const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
          const timeString = `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
          options.push(timeString);
        }
      }
    }
    
    return options;
  }, [selectedOption]);

  const timeOptions = React.useMemo(() => generateTimeOptions(), [generateTimeOptions]);

  // Generate filtered end time options based on selected start time
  // This ensures end time only shows times after start time (15 minutes minimum gap)
  React.useEffect(() => {
    if (!startTime) {
      setFilteredEndTimeOptions([]);
      return;
    }

    // Find the position of start time in timeOptions
    const startTimeIndex = timeOptions.findIndex(option => option === startTime);
    if (startTimeIndex === -1) {
      setFilteredEndTimeOptions([]);
      return;
    }

    // Get all time options after the start time (minimum 15 minutes later)
    // This ensures end time is always after start time
    const availableEndTimes = timeOptions.slice(startTimeIndex + 1);
    setFilteredEndTimeOptions(availableEndTimes);
  }, [startTime, timeOptions]);

  // Reset end time if current selection becomes invalid when start time changes
  React.useEffect(() => {
    if (endTime && filteredEndTimeOptions.length > 0 && !filteredEndTimeOptions.includes(endTime)) {
      setEndTime('');
    }
  }, [filteredEndTimeOptions, endTime]);

  const handleStartTimeChange = (time: string) => {
    setStartTime(time);
    setEndTime(''); // Reset end time when start time changes
  };

  const setAllDayAvailability = async () => {
    try {
      setLoading(true);
      
      if (!accessToken) {
        throw new Error('No access token found');
      }

      const availabilityService = getAvailabilityService();
      
      // Set availability only for selected days (11:00 AM - 11:00 PM)
      const promises = next7Days
        .filter((_, index) => selectedDays[index])
        .map(async (date) => {
          const startTimeISO = formatDateTimeToISO(date, '11:00 AM');
          const endTimeISO = formatDateTimeToISO(date, '11:00 PM');
          
          return availabilityService.setAvailability(
            startTimeISO,
            endTimeISO,
            true, // deleteOverlaps set to true for all-day availability
            accessToken
          );
        });

      await Promise.all(promises);
      
    } catch (err) {
      logger.error('Error setting all day availability', {
        component: 'components.ui.modal.AllDayAvailabilityModal',
        action: 'setAllDayAvailability',
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const setCustomTimeAvailability = async (customStartTime: string, customEndTime: string) => {
    try {
      setLoading(true);
      
      if (!accessToken) {
        throw new Error('No access token found');
      }

      const availabilityService = getAvailabilityService();
      
      // Set availability only for selected days with custom time slots
      const promises = next7Days
        .filter((_, index) => selectedDays[index])
        .map(async (date) => {
          const startTimeISO = formatDateTimeToISO(date, customStartTime);
          const endTimeISO = formatDateTimeToISO(date, customEndTime);
          
          return availabilityService.setAvailability(
            startTimeISO,
            endTimeISO,
            false, // deleteOverlaps set to false for custom time slots
            accessToken
          );
        });

      await Promise.all(promises);
      
    } catch (err) {
      logger.error('Error setting custom time availability', {
        component: 'components.ui.modal.AllDayAvailabilityModal',
        action: 'setCustomTimeAvailability',
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = async () => {
    // Show confirmation modal first
    setShowConfirmation(true);
  };

  const handleConfirmationContinue = async () => {
    try {
      if (selectedOption === 'all-day') {
        await setAllDayAvailability();
        onContinue('all-day');
        setSuccessDetails({
          option: 'all-day',
          windowText: '11:00 AM to 11:00 PM',
        });
      } else {
        if (!startTime || !endTime) {
          throw new Error('Please select both start and end time');
        }
        await setCustomTimeAvailability(startTime, endTime);
        onContinue('custom', startTime, endTime);
        setSuccessDetails({
          option: 'custom',
          windowText: `${startTime} to ${endTime}`,
        });
      }

      setShowConfirmation(false);
      setShowSuccessModal(true);
    } catch (error) {
      // Handle error - extract error message and show modal
      logger.error('Failed to set availability', {
        component: 'components.ui.modal.AllDayAvailabilityModal',
        action: 'handleConfirmationContinue',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
        selectedOption
      });
      const errorMsg = extractErrorMessage(error);
      setErrorMessage(errorMsg);
      setErrorModalVisible(true);
      // Don't close modal on error so user can retry
    }
  };

  const handleConfirmationCancel = () => {
    setShowConfirmation(false);
    onClose();
  };

  const resetState = () => {
    setSelectedOption('all-day');
    setStartTime('');
    setEndTime('');
    setFilteredEndTimeOptions([]);
    setSelectedDays(new Array(7).fill(true));
    setShowConfirmation(false);
    setSuccessDetails(null);
  };

  const handleSuccessAcknowledge = () => {
    setShowSuccessModal(false);
    resetState();
    onClose();
  };

  const handleOverlayPress = () => {
    if (!loading) {
      onClose();
    }
  };

  const handleModalPress = (e: any) => {
    e.stopPropagation();
  };

  const RadioButton = ({ selected }: { selected: boolean }) => (
    <View style={styles.radioButton}>
      <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
        {selected && <View style={styles.radioInner} />}
      </View>
    </View>
  );

  // Format day name for display
  const formatDayName = (date: Date): string => {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayName = dayNames[date.getDay()];
    const dayNumber = date.getDate();
    const monthName = date.toLocaleDateString('en-US', { month: 'short' });
    return `${dayName}, ${monthName} ${dayNumber}`;
  };

  // Toggle individual day selection
  const toggleDay = (index: number) => {
    const newSelectedDays = [...selectedDays];
    newSelectedDays[index] = !newSelectedDays[index];
    setSelectedDays(newSelectedDays);
  };

  // Select all days
  const selectAllDays = () => {
    setSelectedDays(new Array(7).fill(true));
  };

  // Deselect all days
  const deselectAllDays = () => {
    setSelectedDays(new Array(7).fill(false));
  };

  const allDaysSelected = selectedDays.every(selected => selected);
  const someDaysSelected = selectedDays.some(selected => selected);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity 
        style={styles.overlay} 
        activeOpacity={1} 
        onPress={handleOverlayPress}
      >
        <TouchableOpacity 
          style={styles.modal} 
          activeOpacity={1} 
          onPress={handleModalPress}
        >
          {showSuccessModal && successDetails ? (
            <>
              <View style={styles.successContent}>
                <Text style={styles.successTitle}>
                  {successDetails.option === 'all-day'
                    ? 'All Day Availability Activated'
                    : 'Custom Availability Activated'}
                </Text>
                <View style={styles.successBullet}>
                  <Text style={styles.successBulletText}>
                    <Text style={styles.bulletDot}>•</Text> Your availability has been successfully
                    updated.
                  </Text>
                </View>
                <View style={styles.successBullet}>
                  <Text style={styles.successBulletText}>
                    <Text style={styles.bulletDot}>•</Text> You’re now available from{' '}
                    <Text style={styles.boldText}>{successDetails.windowText}</Text> IST for the next
                    7 days.
                  </Text>
                </View>
                <Text style={styles.successHelperText}>
                  Seekers can now book sessions with you anytime within this window.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.successButton}
                onPress={handleSuccessAcknowledge}
                disabled={loading}
              >
                <Text style={styles.successButtonText}>Got it</Text>
              </TouchableOpacity>
            </>
          ) : !showConfirmation ? (
            <>
              <Text style={styles.title}>Choose One Option</Text>
              
              {/* All Day Option */}
              <TouchableOpacity
                style={styles.optionContainer}
                onPress={() => setSelectedOption('all-day')}
                disabled={loading}
              >
                <Text style={styles.optionText}>All day ( 11:00 AM - 11:00 PM )</Text>
                <RadioButton selected={selectedOption === 'all-day'} />
              </TouchableOpacity>

              {/* Custom Time Slots Option */}
              <TouchableOpacity
                style={styles.optionContainer}
                onPress={() => setSelectedOption('custom')}
                disabled={loading}
              >
                <Text style={styles.optionText}>Custom Time Slots</Text>
                <RadioButton selected={selectedOption === 'custom'} />
              </TouchableOpacity>

              {/* Day Selection Section */}
              <View style={styles.daySelectionSection}>
                <View style={styles.daySelectionHeader}>
                  <Text style={styles.daySelectionTitle}>Select Days</Text>
                  <View style={styles.selectAllButtons}>
                    <TouchableOpacity
                      style={styles.selectAllButton}
                      onPress={selectAllDays}
                      disabled={loading || allDaysSelected}
                    >
                      <Text style={[styles.selectAllButtonText, allDaysSelected && styles.selectAllButtonTextDisabled]}>
                        Select All
                      </Text>
                    </TouchableOpacity>
                    <Text style={styles.selectAllDivider}>|</Text>
                    <TouchableOpacity
                      style={styles.selectAllButton}
                      onPress={deselectAllDays}
                      disabled={loading || !someDaysSelected}
                    >
                      <Text style={[styles.selectAllButtonText, !someDaysSelected && styles.selectAllButtonTextDisabled]}>
                        Deselect All
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                
                <View style={styles.daysListGrid}>
                  {next7Days.map((date, index) => (
                    <TouchableOpacity
                      key={index}
                      style={styles.dayItemCompact}
                      onPress={() => toggleDay(index)}
                      disabled={loading}
                    >
                      <CustomCheckbox
                        value={selectedDays[index]}
                        onValueChange={() => toggleDay(index)}
                      />
                      <Text style={[styles.dayItemTextCompact, !selectedDays[index] && styles.dayItemTextCompactDisabled]}>
                        {formatDayName(date)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Custom Time Selection */}
              {selectedOption === 'custom' && (
                <View style={styles.timeSection}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Choose Time</Text>
                    <Image source={TimeImage} style={styles.timeIcon} />
                  </View>
                  
                  <View style={styles.timeContainer}>
                    <View style={styles.timeInputContainer}>
                      <Text style={styles.timeLabel}>Start Time</Text>
                      <TimeDropdown
                        placeholder="Select time"
                        selectedValue={startTime}
                        onValueChange={handleStartTimeChange}
                        options={timeOptions}
                        style={{ paddingVertical: 8, borderRadius: 8 }}
                      />
                    </View>
                    
                    <View style={styles.timeInputContainer}>
                      <Text style={styles.timeLabel}>End Time</Text>
                      <TimeDropdown
                        placeholder="Select time"
                        selectedValue={endTime}
                        onValueChange={setEndTime}
                        options={filteredEndTimeOptions}
                        disabled={!startTime}
                        style={{ paddingVertical: 8, borderRadius: 8 }}
                      />
                    </View>
                  </View>
                </View>
              )}

              {/* Continue Button */}
              <TouchableOpacity 
                style={[styles.continueButton, (loading || !someDaysSelected || (selectedOption === 'custom' && (!startTime || !endTime))) && styles.continueButtonDisabled]} 
                onPress={handleContinue}
                disabled={loading || !someDaysSelected || (selectedOption === 'custom' && (!startTime || !endTime))}
              >
                <Text style={styles.continueButtonText}>
                  {loading 
                    ? (selectedOption === 'all-day' ? 'Setting All Day Availability...' : 'Setting Custom Time Slots...') 
                    : 'Continue'
                  }
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {/* Confirmation Modal Content */}
              <View style={styles.confirmationHeader}>
                <Image source={WarningImage} style={styles.warningIcon} />
                <Text style={styles.confirmationTitle}>
                  {selectedOption === 'all-day'
                    ? 'Alert on All Day Availability'
                    : 'Alert on Custom Availability'}
                </Text>
              </View>
              
              <View style={styles.confirmationContent}>
                <View style={styles.bulletPoint}>
                  <Text style={styles.bulletText}>
                    <Text style={styles.bulletDot}>•</Text> Already booked sessions in your current slots will{' '}
                    <Text style={styles.boldText}>not be cancelled</Text> – you&apos;ll still need to attend them or cancel manually.
                  </Text>
                </View>
                
                <View style={styles.bulletPoint}>
                  <Text style={styles.bulletText}>
                    <Text style={styles.bulletDot}>•</Text> Any slots that overlap with this new timing and are not booked will be{' '}
                    <Text style={styles.boldText}>automatically removed</Text>.
                  </Text>
                </View>
              </View>
              
              <TouchableOpacity 
                style={styles.confirmationContinueButton}
                onPress={handleConfirmationContinue}
                disabled={loading}
              >
                <Text style={styles.confirmationContinueText}>
                  {loading 
                    ? (selectedOption === 'all-day' ? 'Setting All Day Availability...' : 'Setting Custom Time Slots...') 
                    : 'Want to Continue ?'
                  }
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.confirmationCancelButton}
                onPress={handleConfirmationCancel}
                disabled={loading}
              >
                <Text style={styles.confirmationCancelText}>Cancel</Text>
              </TouchableOpacity>
            </>
          )}
        </TouchableOpacity>
      </TouchableOpacity>

      {/* Error Modal */}
      <NoticeModal
        visible={errorModalVisible}
        onClose={() => setErrorModalVisible(false)}
        message={errorMessage}
        type="error"
        title="Error"
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 11, 37, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    width: '90%',
    maxWidth: 320,
    backgroundColor: '#170E3B',
    borderRadius: 24,
    padding: 24,
  },
  title: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
    marginBottom: 12,
    textAlign: 'left',
  },
  optionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  radioButton: {
    marginRight: 12,
  },
  radioOuter: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.supportText,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: COLORS.buttonBackground,
  },
  radioInner: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.buttonBackground,
  },
  optionText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
  },
  timeSection: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 8,
  },
  sectionTitle: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
    marginRight: 8,
  },
  timeIcon: {
    width: 16,
    height: 16,
    tintColor: COLORS.titleWhite,
  },
  timeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  timeInputContainer: {
    flex: 1,
  },
  timeLabel: {
    color: COLORS.titleWhite,
    fontSize: 14,
    fontWeight: '400',
    marginBottom: 8,
  },
  continueButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginTop: 20,
  },
  continueButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  continueButtonDisabled: {
    backgroundColor: COLORS.supportText,
    opacity: 0.5,
  },
  confirmationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  warningIcon: {
    width: 20,
    height: 20,
    marginRight: 12,
  },
  confirmationTitle: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
  },
  confirmationContent: {
    marginBottom: 24,
  },
  bulletPoint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  bulletDot: {
    color: COLORS.titleWhite,
    fontSize: 16,
    marginRight: 8,
    marginTop: 2,
  },
  bulletText: {
    color: COLORS.titleWhite,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    flex: 1,
  },
  boldText: {
    fontWeight: '600',
  },
  confirmationContinueButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  confirmationContinueText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  confirmationCancelButton: {
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  confirmationCancelText: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
  },
  successContent: {
    alignItems: 'center',
    marginBottom: 24,
  },
  successTitle: {
    color: COLORS.titleWhite,
    fontSize: 20,
    fontWeight: '500',
    marginBottom: 16,
    textAlign: 'center',
  },
  successBullet: {
    width: '100%',
    marginBottom: 12,
  },
  successBulletText: {
    color: COLORS.titleWhite,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'left',
  },
  successHelperText: {
    color: COLORS.supportText,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  successButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  successButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  daySelectionSection: {
    marginTop: 20,
    marginBottom: 16,
  },
  daySelectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  daySelectionTitle: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  selectAllButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectAllButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  selectAllButtonText: {
    color: COLORS.buttonBackground,
    fontSize: 14,
    fontWeight: '500',
  },
  selectAllButtonTextDisabled: {
    color: COLORS.supportText,
    opacity: 0.5,
  },
  selectAllDivider: {
    color: COLORS.supportText,
    fontSize: 14,
  },
  daysList: {
    gap: 8,
  },
  daysListGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dayItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  dayItemCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    width: '48%',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: COLORS.supportText,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxCompact: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.supportText,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    borderColor: COLORS.buttonBackground,
    backgroundColor: COLORS.buttonBackground,
  },
  checkboxInner: {
    width: 12,
    height: 12,
    borderRadius: 2,
    backgroundColor: COLORS.buttonTextWhite,
  },
  checkboxInnerCompact: {
    width: 10,
    height: 10,
    borderRadius: 2,
    backgroundColor: COLORS.buttonTextWhite,
  },
  dayItemText: {
    color: COLORS.titleWhite,
    fontSize: 15,
    fontWeight: '400',
  },
  dayItemTextCompact: {
    color: COLORS.titleWhite,
    fontSize: 13,
    fontWeight: '400',
  },
  dayItemTextDisabled: {
    color: COLORS.supportText,
    opacity: 0.6,
  },
  dayItemTextCompactDisabled: {
    color: COLORS.supportText,
    opacity: 0.6,
  },
});

export default AllDayAvailabilityModal; 