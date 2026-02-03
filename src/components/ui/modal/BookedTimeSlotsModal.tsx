import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BackImage } from '../../../assets/icons';
import { COLORS } from '../../../constants/Colors';
import { BookedSession } from '../../../interfaces/availability.interface';
import { getAvailabilityService } from '../../../services';
import logger from '../../../utils/logger';
import Chip from '../chips/Chip';

interface BookedTimeSlotsModalProps {
  visible: boolean;
  onClose: () => void;
  selectedDate: string;
  availabilityId: number;
}

const BookedTimeSlotsModal: React.FC<BookedTimeSlotsModalProps> = ({
  visible,
  onClose,
  selectedDate,
  availabilityId,
}) => {
  const [isAccordionOpen, setIsAccordionOpen] = useState(false);
  const [bookedSessions, setBookedSessions] = useState<BookedSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Format booked sessions for display
  const formatBookedSlots = (sessions: BookedSession[]): string[] => {
    return sessions.map(session => {
      const startTime = new Date(session.scheduledStartsAt);
      const endTime = new Date(session.scheduledEndsAt);
      
      const formatTime = (date: Date): string => {
        return date.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
      };
      
      return `${formatTime(startTime)} - ${formatTime(endTime)}`;
    });
  };

  const fetchBookedSessions = async () => {
    if (!availabilityId) return;
    
    try {
      setLoading(true);
      setError(null);
      
      const accessToken = await AsyncStorage.getItem('accessToken');
      if (!accessToken) {
        throw new Error('No access token found');
      }

      const availabilityService = getAvailabilityService();
      const response = await availabilityService.getUserAvailability(availabilityId, accessToken);
      
      if (response.getUserAvailability?.usesSession) {
        setBookedSessions(response.getUserAvailability.usesSession);
      } else {
        setBookedSessions([]);
      }
    } catch (err) {
      logger.error('Error fetching booked sessions', {
        component: 'components.ui.modal.BookedTimeSlotsModal',
        action: 'fetchBookedSessions',
        availabilityId,
        selectedDate,
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
      setError('Failed to load booked sessions. Please try again.');
      setBookedSessions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible && availabilityId) {
      fetchBookedSessions();
    }
  }, [visible, availabilityId]);

  const handleOverlayPress = () => {
    onClose();
  };

  const handleModalPress = (e: any) => {
    e.stopPropagation();
  };

  const toggleAccordion = () => {
    setIsAccordionOpen(!isAccordionOpen);
  };

  const formattedBookedSlots = formatBookedSlots(bookedSessions);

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
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Booked Time Slots</Text>
            <Text style={styles.title}>({selectedDate})</Text>
            <Text style={styles.subtitle}>These are the time slots you're currently booked.</Text>
          </View>

          {/* If no booked slots, show message directly */}
          {(!loading && !error && formattedBookedSlots.length === 0) ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No booked sessions found for this slot.</Text>
            </View>
          ) : (
            // Accordion only if there are booked slots
            <>
              <TouchableOpacity 
                style={styles.accordionHeader}
                onPress={toggleAccordion}
              >
                <Text style={styles.accordionTitle}>Check Booked Time Slots</Text>
                <View style={[
                  styles.accordionIcon,
                  isAccordionOpen && styles.accordionIconOpen
                ]}>
                  <Image source={BackImage} style={styles.accordionIconText} />
                </View>
              </TouchableOpacity>

              {isAccordionOpen && (
                <View style={styles.accordionContent}>
                  {loading && (
                    <View style={styles.loadingContainer}>
                      <Text style={styles.loadingText}>Loading booked sessions...</Text>
                    </View>
                  )}
                  {error && (
                    <View style={styles.errorContainer}>
                      <Text style={styles.errorText}>{error}</Text>
                      <TouchableOpacity 
                        style={styles.retryButton}
                        onPress={fetchBookedSessions}
                      >
                        <Text style={styles.retryButtonText}>Retry</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  {!loading && !error && formattedBookedSlots.length > 0 && (
                    <View style={styles.chipContainer}>
                      {formattedBookedSlots.map((slot, index) => (
                        <View key={index} style={styles.chipWrapper}>
                          <Chip
                            label={slot}
                            onPress={() => {}}
                            style={styles.timeChip}
                            textStyle={styles.timeChipText}
                          />
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </>
          )}
        </TouchableOpacity>
      </TouchableOpacity>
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
  header: {
    marginBottom: 20,
  },
  title: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
    marginBottom: 4,
    alignSelf: 'center',
  },
  subtitle: {
    color: COLORS.supportText,
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 18,
    alignSelf: 'center',
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: 'inherit',
    borderRadius: 12,
  },
  accordionTitle: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
  },
  accordionIcon: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    transform: [{ rotate: '-90deg' }],
  },
  accordionIconOpen: {
    transform: [{ rotate: '90deg' }],
  },
  accordionIconText: {
    width: 12,
    height: 20,
    tintColor: COLORS.titleWhite,
  },
  accordionContent: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  chipWrapper: {
    marginBottom: 4,
  },
  timeChip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },
  timeChipText: {
    color: COLORS.titleWhite,
    fontSize: 10,
    fontWeight: '400',
  },
  loadingContainer: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.supportText,
    fontSize: 14,
  },
  errorContainer: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
  },
  retryButton: {
    backgroundColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  retryButtonText: {
    color: COLORS.textValue,
    fontSize: 12,
    fontWeight: '500',
  },
  emptyContainer: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.supportText,
    fontSize: 12,
    textAlign: 'center',
  },
});

export default BookedTimeSlotsModal; 