import { useFocusEffect } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import FilledButton from '../..//src/components/ui/buttons/FilledButton';
import { BackImage, WarningImage } from '../../src/assets/icons';
import OutlinedButton from '../../src/components/ui/buttons/OutlinedButton';
import CustomCheckbox from '../../src/components/ui/checkbox/CustomCheckbox';
import AllDayAvailabilityModal from '../../src/components/ui/modal/AllDayAvailabilityModal';
import BookedTimeSlotsModal from '../../src/components/ui/modal/BookedTimeSlotsModal';
import RemoveSlotAlertModal from '../../src/components/ui/modal/RemoveSlotAlertModal';
import RemoveSlotSuccessModal from '../../src/components/ui/modal/RemoveSlotSuccessModal';
import { SlotCardSkeleton } from '../../src/components/ui/skeleton';
import { COLORS } from '../../src/constants/Colors';
import useAvailability from '../../src/hooks/useAvailability';
import { useToken } from '../../src/hooks/useToken';
import { ScheduledSlot } from '../../src/interfaces/availability.interface';
import { UserState } from '../../src/interfaces/slices.interface';
import { getAvailabilityService } from '../../src/services';
import { RootState } from '../../src/store/store';
import { extractErrorMessage } from '../../src/utils/errorHandler';
import logger from '../../src/utils/logger';

// Utility functions for formatting
const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  const options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    weekday: 'short'
  };
  const formatted = date.toLocaleDateString('en-US', options);
  const [weekday, month, day, year] = formatted.split(' ');
  return `${day.replace(',', '')} ${month} ${year} (${weekday.slice(0, 3)})`;
};

const formatDateForModal = (dateString: string): string => {
  const date = new Date(dateString);
  const options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    weekday: 'short'
  };
  const formatted = date.toLocaleDateString('en-US', options);
  const [weekday, month, day, year] = formatted.split(' ');
  return `${day.replace(',', '')} ${month} ${year}, ${weekday.slice(0, 3)}`;
};

const formatTime = (startTime: string, endTime: string): string => {
  const start = new Date(startTime);
  const end = new Date(endTime);
  
  const formatTimeString = (date: Date): string => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };
  
  return `${formatTimeString(start)} - ${formatTimeString(end)}`;
};

const transformUserAvailabilityToScheduledSlot = (availability: any): ScheduledSlot => {
  return {
    id: availability.userAvailabilityId.toString(),
    date: formatDate(availability.startTime),
    time: formatTime(availability.startTime, availability.endTime),
    userAvailabilityId: availability.userAvailabilityId,
    modalDate: formatDateForModal(availability.startTime)
  };
};

const SetAvailability = () => {
  const navigation = useNavigation();
  const {
    availabilities,
    loading,
    error,
    setAvailabilities,
    setLoading,
    setError,
    removeAvailability,
    availabilityIds
  } = useAvailability();
  
  // Use centralized token management
  const { accessToken, validateAccessToken } = useToken();
  
  // Get user data from Redux store
  const userData = useSelector((state: RootState) => state.user as UserState);
  
  // Local state for UI components
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isBookedSlotsModalVisible, setIsBookedSlotsModalVisible] = useState(false);
  const [selectedSlotData, setSelectedSlotData] = useState<{
    date: string;
    availabilityId: number;
  } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [isProfileIncompleteModalVisible, setIsProfileIncompleteModalVisible] = useState(false);
  const [isVerificationSuggestionModalVisible, setIsVerificationSuggestionModalVisible] = useState(false);
  const [isPricingModalVisible, setIsPricingModalVisible] = useState(false);
  const [pendingAction, setPendingAction] = useState<'addSlot' | 'allDayAvailability' | null>(null);
  const [refreshAfterModal, setRefreshAfterModal] = useState(false);
  
  // Bulk selection state
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedSlotIds, setSelectedSlotIds] = useState<Set<string>>(new Set());
  const [isRemoveAlertVisible, setIsRemoveAlertVisible] = useState(false);
  const [isRemoveSuccessVisible, setIsRemoveSuccessVisible] = useState(false);
  const [removeContext, setRemoveContext] = useState<{ mode: 'single' | 'bulk'; slotIds: string[] } | null>(null);
  const [isRemovingSlots, setIsRemovingSlots] = useState(false);

  // Transform availabilities to scheduled slots for UI (memoized to prevent unnecessary re-renders)
  const scheduledSlots: ScheduledSlot[] = useMemo(() => 
    availabilities.map(transformUserAvailabilityToScheduledSlot),
    [availabilities]
  );


  // Handle slot press in selection mode - optimized for performance
  const handleSlotPressInSelectionMode = useCallback((slotId: string) => {
    setSelectedSlotIds(prev => {
      // Create new Set only if needed
      if (prev.has(slotId)) {
        const newSet = new Set(prev);
        newSet.delete(slotId);
        return newSet;
      } else {
        const newSet = new Set(prev);
        newSet.add(slotId);
        return newSet;
      }
    });
  }, []);

  // Exit selection mode
  const exitSelectionMode = useCallback(() => {
    setIsSelectionMode(false);
    setSelectedSlotIds(new Set());
  }, []);

  // Bulk delete selected slots
  const handleBulkDelete = () => {
    if (selectedSlotIds.size === 0) return;
    setRemoveContext({ mode: 'bulk', slotIds: Array.from(selectedSlotIds) });
    setIsRemoveAlertVisible(true);
  };

  // Simple slot item component - no memoization
  const renderSlotItem = (slot: ScheduledSlot, isSelected: boolean) => {
    return (
      <View
        style={[
          styles.slotCard,
          isSelectionMode && styles.slotCardSelectionMode,
          isSelected && styles.slotCardSelected
        ]}
      >
        {isSelectionMode ? (
          // In selection mode - card is not clickable, only checkbox is
          <>
            <CustomCheckbox
              value={isSelected}
              onValueChange={() => handleSlotPressInSelectionMode(slot.id)}
            />
            <View style={styles.slotInfo}>
              <View style={styles.slotDetails}>
                <Text style={styles.slotLabel}>Date: <Text style={styles.slotValue}>{slot.date}</Text></Text>
                <Text style={styles.slotLabel}>Time: <Text style={styles.slotValue}>{slot.time}</Text></Text>
              </View>
            </View>
          </>
        ) : (
          // Normal mode - card opens modal, remove button removes
          <>
            <TouchableOpacity
              style={styles.slotCardTouchable}
              onPress={() => handleSlotClick(slot)}
              activeOpacity={0.7}
            >
              <View style={styles.slotInfo}>
                <View style={styles.slotDetails}>
                  <Text style={styles.slotLabel}>Date: <Text style={styles.slotValue}>{slot.date}</Text></Text>
                  <Text style={styles.slotLabel}>Time: <Text style={styles.slotValue}>{slot.time}</Text></Text>
                </View>
              </View>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[
                styles.removeButton,
                isRemovingSlots && styles.removeButtonDisabled
              ]}
              onPress={() => handleRemoveSlot(slot.id)}
              disabled={isRemovingSlots}
              activeOpacity={0.7}
            >
              <Text style={[
                styles.removeButtonText,
                isRemovingSlots && styles.removeButtonTextDisabled
              ]}>
                {isRemovingSlots ? 'Removing...' : 'Remove'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    );
  };

  // Check if user profile is complete (80% completion required)
  const isProfileComplete = () => {
    const completion = userData?.profileCompletion || 0;
    return completion >= 80;
  };

  // Check if user is verified
  const isUserVerified = () => {
    return userData?.wisetalkVerified === true;
  };

  // Check if user has set pricing
  const hasPricingSet = () => {
    return (
      userData?.chatRate !== null &&
      userData?.chatRate !== undefined &&
      userData?.chatRate > 0 &&
      userData?.videoRate !== null &&
      userData?.videoRate !== undefined &&
      userData?.videoRate > 0
    );
  };

  const fetchUserAvailabilities = useCallback(async (showLoading: boolean = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }
      
      if (!accessToken) {
        // If no token yet, don't throw error - just wait for token to be ready
        if (showLoading) {
          setLoading(false);
        }
        return;
      }

      const availabilityService = getAvailabilityService();
      const response = await availabilityService.getUserAvailabilities(accessToken);
      
      if (response.getUserAvailabilities) {
        setAvailabilities(response.getUserAvailabilities);
        // setAvailabilities automatically clears error state
      } else {
        // If no availabilities, set empty array (this will also reset loading state and clear error)
        setAvailabilities([]);
      }
    } catch (err) {
      logger.error('Error fetching user availabilities', {
        component: 'Account.set-availability',
        action: 'fetchUserAvailabilities',
        error: err instanceof Error ? err.message : 'Unknown error',
        errorStack: err instanceof Error ? err.stack : undefined
      });
      if (showLoading) {
        const errorMsg = extractErrorMessage(err);
        setError(errorMsg);
      }
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }, [accessToken, setLoading, setAvailabilities, setError]);

  // Wait for token to be ready before fetching
  React.useEffect(() => {
    if (accessToken) {
      // Only show loading on initial mount, not on token changes
      fetchUserAvailabilities(true);
    }
  }, [accessToken]);

  // Fetch data whenever the screen comes into focus (but only if token is ready)
  useFocusEffect(
    useCallback(() => {
      // Only fetch if token is available
      if (accessToken) {
        // Silent refresh when coming back to screen - don't show loading
        fetchUserAvailabilities(false);
      }
    }, [accessToken, fetchUserAvailabilities])
  );

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true;
    });

    return () => backHandler.remove();
  }, []);

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleAddSlot = () => {
    if (!isProfileComplete()) {
      setIsProfileIncompleteModalVisible(true);
      return;
    }
    
    // Check for pricing if profile is 100% complete
    if ((userData?.profileCompletion || 0) === 100 && !hasPricingSet()) {
      setPendingAction('addSlot');
      setIsPricingModalVisible(true);
      return;
    }
    
    if (!isUserVerified()) {
      setPendingAction('addSlot');
      setIsVerificationSuggestionModalVisible(true);
      return;
    }
    
    navigation.navigate('AddSlot');
  };

  const handleAllDayAvailability = () => {
    if (!isProfileComplete()) {
      setIsProfileIncompleteModalVisible(true);
      return;
    }
    
    // Check for pricing if profile is 100% complete
    if ((userData?.profileCompletion || 0) === 100 && !hasPricingSet()) {
      setPendingAction('allDayAvailability');
      setIsPricingModalVisible(true);
      return;
    }
    
    if (!isUserVerified()) {
      setPendingAction('allDayAvailability');
      setIsVerificationSuggestionModalVisible(true);
      return;
    }
    
    setIsModalVisible(true);
  };

  const handleModalClose = () => {
    setIsModalVisible(false);
    if (refreshAfterModal) {
      setRefreshAfterModal(false);
      setTimeout(() => {
        fetchUserAvailabilities(false);
      }, 200);
    }
  };

  const handleModalContinue = async (option: 'all-day' | 'custom', startTime?: string, endTime?: string) => {
    logger.log('Selected availability option', {
      component: 'account.set-availability',
      action: 'handleModalContinue',
      option,
      startTime,
      endTime
    });
    setRefreshAfterModal(true);
  };

  const handleRemoveSlot = useCallback((id: string) => {
    setRemoveContext({ mode: 'single', slotIds: [id] });
    setIsRemoveAlertVisible(true);
  }, []);

  const handleRemoveConfirmation = async () => {
    if (!removeContext) return;
    
    try {
      if (!accessToken) {
        throw new Error('No access token found');
      }

      setIsRemovingSlots(true);

      const availabilityService = getAvailabilityService();

      for (const slotId of removeContext.slotIds) {
        const userAvailabilityId = parseInt(slotId);
        await availabilityService.deleteAvailability(userAvailabilityId, accessToken);
        removeAvailability(userAvailabilityId);
      }

      await fetchUserAvailabilities(false);

      if (removeContext.mode === 'bulk') {
        exitSelectionMode();
      }

      setIsRemoveAlertVisible(false);
      setIsRemovingSlots(false);
      setIsRemoveSuccessVisible(true);
    } catch (err) {
      logger.error('Error deleting availability slot(s)', {
        component: 'Account.set-availability',
        action: 'handleRemoveSlots',
        slotIds: removeContext?.slotIds || [],
        error: err instanceof Error ? err.message : 'Unknown error',
        errorStack: err instanceof Error ? err.stack : undefined
      });
      const errorMsg = extractErrorMessage(err);
      setError(errorMsg);
      setIsRemovingSlots(false);
      setIsRemoveAlertVisible(false);
      setRemoveContext(null);
    }
  };

  const handleRemoveCancel = () => {
    setIsRemoveAlertVisible(false);
    setRemoveContext(null);
  };

  const handleRemoveSuccessClose = () => {
    setIsRemoveSuccessVisible(false);
    setRemoveContext(null);
  };

  const handleRemoveSuccessAddSlot = () => {
    handleRemoveSuccessClose();
    navigation.navigate('AddSlot');
  };

  const handleRemoveSuccessCancelSession = () => {
    handleRemoveSuccessClose();
    navigation.navigate('MainTabs', { screen: 'Sessions' });
  };

  const handleSlotClick = useCallback((slot: ScheduledSlot) => {
    setSelectedSlotData({
      date: slot.modalDate,
      availabilityId: slot.userAvailabilityId,
    });
    setIsBookedSlotsModalVisible(true);
  }, []);

  const handleBookedSlotsModalClose = () => {
    setIsBookedSlotsModalVisible(false);
    setSelectedSlotData(null);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchUserAvailabilities();
    } finally {
      setRefreshing(false);
    }
  }, [fetchUserAvailabilities]);

  const handleProfileIncompleteModalClose = () => {
    setIsProfileIncompleteModalVisible(false);
  };

  const handleCompleteProfile = () => {
    setIsProfileIncompleteModalVisible(false);
    navigation.navigate('ProfileEdit');
  };

  const handleVerificationSuggestionModalClose = () => {
    setIsVerificationSuggestionModalVisible(false);
    setPendingAction(null);
  };

  const handleVerifyProfile = () => {
    setIsVerificationSuggestionModalVisible(false);
    setPendingAction(null);
    navigation.navigate('AddBadgeVerification');
  };

  const handleSkipVerification = () => {
    setIsVerificationSuggestionModalVisible(false);
    
    // Continue with the original action that was interrupted
    if (pendingAction === 'addSlot') {
      navigation.navigate('AddSlot');
    } else if (pendingAction === 'allDayAvailability') {
      setIsModalVisible(true);
    }
    
    setPendingAction(null);
  };

  const handleSetAvailability = () => {
    setIsPricingModalVisible(false);
    navigation.navigate('SetPricing');
    
    setPendingAction(null);
  };

  const handleSkipPricing = () => {
    setIsPricingModalVisible(false);
    setPendingAction(null);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Set Availability</Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.scrollContainer} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.textValue}
            colors={[COLORS.textValue]}
            progressBackgroundColor={COLORS.background}
          />
        }
      >
        {/* Action Buttons */}
        <View style={styles.buttonSection}>
          <FilledButton
            title="Add Slot"
            onPress={handleAddSlot}
            style={{ paddingVertical: 10, borderRadius: 8 }}
            textStyle={{ fontSize: 18, fontWeight: '500' }}
          />
          
          <View style={styles.buttonSpacing} />
          
          <OutlinedButton
            title="All Day Availability"
            onPress={handleAllDayAvailability}
            style={{ paddingVertical: 10, borderRadius: 8 }}
            textStyle={{ fontSize: 18, fontWeight: '500' }}
          />
        </View>

        {/* Availability Settings Note */}
        <View style={styles.noteSection}>
          <View style={styles.noteHeader}>
            <View style={styles.noteIndicator} />
            <Text style={styles.noteTitle}>Availability Settings Note</Text>
          </View>
          <View style={styles.headerLine} />
          <Text style={styles.noteText}>
            By enabling the "All Day Availability" option, your availability will be automatically set from{' '}
            <Text style={styles.highlightTime}>11:00 AM to 11:00 PM</Text> for{' '}
            <Text style={styles.highlightTime}>the next 7 days</Text> or You can also choose specific time ranges for{' '}
            <Text style={styles.highlightTime}>the next 7 days</Text> if you prefer more control. This ensures that seekers can book sessions with you at any convenient time during the selected.
          </Text>
          <Text style={styles.noteText}>
            If you'd like to customize your availability, you can use the above{' '}
            <Text style={styles.highlightButton}>"Add Slot"</Text> button to define specific time slots based on your preferred timings.
          </Text>
        </View>

        {/* Scheduled Availability */}
        <View>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <Text style={styles.sectionTitle}>Scheduled Availability</Text>
              {!isSelectionMode && scheduledSlots.length > 0 && (
                <TouchableOpacity
                  onPress={() => setIsSelectionMode(true)}
                  style={styles.selectButton}
                >
                  <Text style={styles.selectButtonText}>Select</Text>
                </TouchableOpacity>
              )}
              {isSelectionMode && (
                <TouchableOpacity
                  onPress={exitSelectionMode}
                  style={styles.cancelSelectButton}
                >
                  <Text style={styles.cancelSelectButtonText}>Cancel</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
          <Text style={styles.sectionSubtitle}>
            {isSelectionMode 
              ? 'Tap slots to select/deselect. Use the Delete button below to remove selected slots.'
              : 'These are the time slots you\'re currently offering.'}
          </Text>
          
          {loading && (
            <View style={styles.loadingContainer}>
              <SlotCardSkeleton count={5} />
            </View>
          )}
          
          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity 
                style={styles.retryButton}
                onPress={() => fetchUserAvailabilities(true)}
              >
                <Text style={styles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            </View>
          )}
          
          {!loading && !error && scheduledSlots.length === 0 && (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No availability slots found.</Text>
              <Text style={styles.emptySubtext}>Add slots to start receiving bookings.</Text>
            </View>
          )}
          
          {!loading && !error && scheduledSlots.map((slot) => {
            const isSelected = selectedSlotIds.has(slot.id);
            return (
              <View key={slot.id}>
                {renderSlotItem(slot, isSelected)}
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Selection Mode Bar */}
      {isSelectionMode && (
        <View style={styles.selectionBar}>
          <TouchableOpacity onPress={exitSelectionMode} style={styles.selectionCancelButton}>
            <Text style={styles.selectionCancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.selectionCount}>
            {selectedSlotIds.size} {selectedSlotIds.size === 1 ? 'item' : 'items'} selected
          </Text>
          <TouchableOpacity 
            onPress={handleBulkDelete} 
            style={[
              styles.selectionDeleteButton,
              (selectedSlotIds.size === 0 || isRemovingSlots) && styles.selectionDeleteButtonDisabled
            ]}
            disabled={selectedSlotIds.size === 0 || isRemovingSlots}
          >
            <Text style={[
              styles.selectionDeleteText,
              (selectedSlotIds.size === 0 || isRemovingSlots) && styles.selectionDeleteTextDisabled
            ]}>
              {isRemovingSlots ? 'Removing...' : 'Delete'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* All Day Availability Modal */}
      <AllDayAvailabilityModal
        visible={isModalVisible}
        onClose={handleModalClose}
        onContinue={handleModalContinue}
      />

      {/* Booked Time Slots Modal */}
      <BookedTimeSlotsModal
        visible={isBookedSlotsModalVisible}
        onClose={handleBookedSlotsModalClose}
        selectedDate={selectedSlotData?.date || ''}
        availabilityId={selectedSlotData?.availabilityId || 0}
      />

      <RemoveSlotAlertModal
        visible={isRemoveAlertVisible}
        loading={isRemovingSlots}
        onConfirm={handleRemoveConfirmation}
        onCancel={handleRemoveCancel}
      />

      <RemoveSlotSuccessModal
        visible={isRemoveSuccessVisible}
        onAddNewSlot={handleRemoveSuccessAddSlot}
        onCancelSession={handleRemoveSuccessCancelSession}
        onClose={handleRemoveSuccessClose}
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
                To set your availability, your profile must be at least 80% complete & set you pricing as well.
                A complete profile builds trust, increases your chances of bookings, and helps you get verified faster.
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
                To set your availability, get your profile verified{'\n'}& set you pricing as well.{'\n'}A complete profile builds trust, increases your{'\n'}chances of bookings.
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

      {/* Pricing Modal */}
      {isPricingModalVisible && (
        <View style={styles.modalOverlay}>
          <View style={styles.pricingModal}>
            <View style={styles.pricingHeader}>
              <Image source={WarningImage} style={styles.warningIcon} />
              <Text style={styles.pricingTitle}>Set Your Pricing</Text>
            </View>
            
            <View style={styles.pricingContent}>
              <Text style={styles.pricingDescription}>
                After setting your price, please set your{'\n'}availability as well.{'\n'}A complete profile builds trust, increases your{'\n'}chances of bookings, and ensures seekers can{'\n'}book sessions with you.
              </Text>
            </View>
            
            <TouchableOpacity 
              style={styles.setAvailabilityButton}
              onPress={handleSetAvailability}
            >
              <Text style={styles.setAvailabilityButtonText}>Set Pricing</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.skipPricingButton}
              onPress={handleSkipPricing}
            >
              <Text style={styles.skipPricingButtonText}>Skip</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
    marginTop: 5,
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
    fontWeight: '500',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 24,
  },
  buttonSection: {
    marginTop: 20,
    marginBottom: 20,
  },
  buttonSpacing: {
    height: 12,
  },
  noteSection: {
    backgroundColor: '#130B34',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerLine: {
    height: 0.5,
    backgroundColor: COLORS.border,
    marginBottom: 4,
  },
  noteIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.supportText,
    marginRight: 8,
  },
  noteTitle: {
    color: COLORS.labelText,
    fontSize: 14,
    fontWeight: '500',
  },
  noteText: {
    color: COLORS.supportText,
    fontSize: 12,
    lineHeight: 16,
  },
  highlightTime: {
    color: COLORS.textValue,
    fontWeight: '600',
  },
  highlightButton: {
    color: COLORS.textValue,
    fontWeight: '600',
  },
  sectionHeader: {
    marginBottom: 0,
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sectionTitle: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '500',
    flex: 1,
  },
  selectButton: {
    backgroundColor: COLORS.buttonBackground,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  selectButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 14,
    fontWeight: '600',
  },
  cancelSelectButton: {
    backgroundColor: 'transparent',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelSelectButtonText: {
    color: COLORS.textWhite,
    fontSize: 14,
    fontWeight: '500',
  },
  refreshButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  refreshButtonText: {
    color: COLORS.textValue,
    fontSize: 12,
    fontWeight: '500',
  },
  sectionSubtitle: {
    color: COLORS.textValue,
    fontSize: 12,
    marginBottom: 20,
  },
  slotCard: {
    backgroundColor: '#130B34',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  slotCardTouchable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  slotInfo: {
    flex: 1,
  },
  slotHeader: {
    marginBottom: 8,
  },
  bookedBadge: {
    backgroundColor: '#00E50066',
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  bookedText: {
    color: COLORS.supportText,
    fontSize: 12,
    fontWeight: '500',
  },
  slotDetails: {
    gap: 4,
  },
  slotLabel: {
    color: COLORS.labelText,
    fontSize: 14,
  },
  slotValue: {
    color: COLORS.supportText,
    fontSize: 14,
  },
  removeButton: {
    backgroundColor: '#AC99FF26',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#AC99FF4D',
  },
  removeButtonText: {
    color: COLORS.textValue,
    fontSize: 14,
    fontWeight: '500',
  },
  removeButtonDisabled: {
    backgroundColor: '#AC99FF15',
    borderColor: '#AC99FF25',
    opacity: 0.6,
  },
  removeButtonTextDisabled: {
    color: COLORS.supportText,
    opacity: 0.7,
  },
  loadingContainer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.supportText,
    fontSize: 16,
  },
  errorContainer: {
    backgroundColor: '#130B34',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FF6B6B',
    alignItems: 'center',
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryButtonText: {
    color: COLORS.textValue,
    fontSize: 14,
    fontWeight: '500',
  },
  emptyContainer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.supportText,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 4,
  },
  emptySubtext: {
    color: COLORS.supportText,
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.7,
  },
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
    width: 320,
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
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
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
    marginBottom: 16,
    marginTop: 10,
  },
  // Verification Suggestion Modal Styles
  verificationSuggestionModal: {
    width: 320,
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
    marginBottom: 16,
    marginTop: 10,
  },
  skipButtonText: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
  },
  // Pricing Modal Styles
  pricingModal: {
    width: 320,
    backgroundColor: '#170E3B',
    borderRadius: 24,
    padding: 24,
  },
  pricingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  pricingTitle: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
    marginLeft: 12,
    textAlign: 'center',
  },
  pricingContent: {
    marginBottom: 24,
  },
  pricingDescription: {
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
  skipPricingButton: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 10,
  },
  skipPricingButtonText: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
  },
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.modalBackground,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  selectionCancelButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  selectionCancelText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  selectionCount: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
    textAlign: 'center',
  },
  selectionDeleteButton: {
    backgroundColor: '#FF6B6B',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  selectionDeleteButtonDisabled: {
    backgroundColor: COLORS.supportText,
    opacity: 0.5,
  },
  selectionDeleteText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  selectionDeleteTextDisabled: {
    opacity: 0.6,
  },
  slotCardSelectionMode: {
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  slotCardSelected: {
    borderColor: COLORS.buttonBackground,
    backgroundColor: '#1a1240',
  },
  checkboxContainer: {
    marginRight: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.supportText,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    borderColor: COLORS.buttonBackground,
    backgroundColor: COLORS.buttonBackground,
  },
  checkboxInner: {
    width: 14,
    height: 14,
    borderRadius: 3,
    backgroundColor: COLORS.buttonTextWhite,
  },
});

export default SetAvailability; 