import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import React, { useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { BadgeImage, ChatImage, StarImage, VideoCallImage } from '../../../assets/icons';
import { COLORS } from '../../../constants/Colors';
import { getProfileService } from '../../../services';
import { setSelectedExpert, setSessionType } from '../../../store/slices/bookingSlice';
import { RootState } from '../../../store/store';
import logger from '../../../utils/logger';
import SmFilledButton from '../buttons/SmFilledButton';
import Chip from '../chips/Chip';
import BookSessionModal from '../modal/BookSessionModal';


interface Expert {
  id: number;
  name: string;
  avatar: string;
  rating: number;
  designation: string;
  location: string;
  expertise: any[];
  wisetalkVerified: boolean;
}

interface ExpertCardProps {
  expert: Expert;
  capitalize: (str: string) => string;
  blockPage?: boolean;
  onUnblock?: () => void;
}

const ExpertCard = ({ expert, capitalize, blockPage = false, onUnblock }: ExpertCardProps) => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [expertRates, setExpertRates] = useState<{ videoRate?: number; chatRate?: number }>({});
  
  const { selectedExpert } = useSelector((state: RootState) => state.booking);
  const { accessToken } = useSelector((state: RootState) => state.auth);
  const profileService = getProfileService();

  // Click guards to prevent rapid clicks
  const isNavigatingRef = useRef(false);
  const isBookingRef = useRef(false);

  const handleCardPress = () => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping card press', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleCardPress',
        expertId: expert.id
      });
      return;
    }
    
    isNavigatingRef.current = true;
    logger.log('Navigating to expert profile', {
      component: 'components.ui.cards.ExpertCard',
      action: 'handleCardPress',
      expertId: expert.id
    });
    
    navigation.navigate('ProfileViewDetails' as never, { userId: expert.id } as never);
    
    // Reset navigation flag after a short delay
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };

  const handleBookSessionClick = async () => {
    if (isBookingRef.current || loading) {
      logger.debug('Booking already in progress or loading, skipping click', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleBookSessionClick',
        expertId: expert.id,
        isBooking: isBookingRef.current,
        loading
      });
      return;
    }

    if (!accessToken) {
      logger.error('No access token available for fetching expert details', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleBookSessionClick',
        expertId: expert.id
      });
      return;
    }

    isBookingRef.current = true;
    setLoading(true);
    
    try {
      // Fetch expert's detailed profile to get videoRate and chatRate
      logger.log('Fetching expert details for booking', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleBookSessionClick',
        expertId: expert.id
      });
      const expertDetails = await profileService.getUserDetails(Number(expert.id), accessToken);
      
      if (expertDetails?.getUserDetails) {
        const details = expertDetails.getUserDetails;
        const rates = {
          videoRate: details.videoRate || 300,
          chatRate: details.chatRate || 300
        };
        
        logger.log('Expert rates fetched', {
          component: 'components.ui.cards.ExpertCard',
          action: 'handleBookSessionClick',
          expertId: expert.id,
          videoRate: rates.videoRate,
          chatRate: rates.chatRate
        });
        setExpertRates(rates);
        
        // Store complete expert data in Redux store
        const expertData = {
          id: String(expert.id),
          name: expert.name,
          avatar: expert.avatar,
          rating: expert.rating,
          designation: expert.designation,
          location: expert.location,
          expertise: expert.expertise,
          wisetalkVerified: expert.wisetalkVerified,
          videoRate: rates.videoRate,
          chatRate: rates.chatRate,
        };
        
        logger.debug('Storing expert data in Redux', {
          component: 'components.ui.cards.ExpertCard',
          action: 'handleBookSessionClick',
          expertId: expert.id,
          expertData
        });
        dispatch(setSelectedExpert(expertData));
        
        // Open the modal with the fetched rates
        setModalVisible(true);
      } else {
        logger.error('Failed to fetch expert details', {
          component: 'components.ui.cards.ExpertCard',
          action: 'handleBookSessionClick',
          expertId: expert.id
        });
        // Fallback to default rates
        setExpertRates({ videoRate: 300, chatRate: 300 });
        setModalVisible(true);
      }
    } catch (error) {
      logger.error('Error fetching expert details', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleBookSessionClick',
        expertId: expert.id,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      // Fallback to default rates
      setExpertRates({ videoRate: 300, chatRate: 300 });
      setModalVisible(true);
    } finally {
      setLoading(false);
      // Reset booking flag after a short delay to allow modal to open
      setTimeout(() => {
        isBookingRef.current = false;
      }, 1000);
    }
  };

  const handleVideoBooking = () => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping video booking', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleVideoBooking',
        expertId: expert.id
      });
      return;
    }
    
    isNavigatingRef.current = true;
    // Only set session type since expert is already selected
    dispatch(setSessionType('video'));
    setModalVisible(false);
    navigation.navigate('BookSlot' as never);
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 2000);
  };

  const handleChatBooking = () => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping chat booking', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleChatBooking',
        expertId: expert.id
      });
      return;
    }
    
    isNavigatingRef.current = true;
    // Only set session type since expert is already selected
    dispatch(setSessionType('chat'));
    setModalVisible(false);
    navigation.navigate('BookSessionChat' as never);
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 2000);
  };

  const handleDirectChatClick = async () => {
    if (isNavigatingRef.current || isBookingRef.current || loading) {
      logger.debug('Navigation or booking already in progress, skipping direct chat', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleDirectChatClick',
        expertId: expert.id
      });
      return;
    }

    if (!accessToken) {
      logger.error('No access token available for direct chat', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleDirectChatClick',
        expertId: expert.id
      });
      return;
    }
    
    isNavigatingRef.current = true;
    isBookingRef.current = true;
    setLoading(true);
    
    try {
      // Fetch expert details to get rates (same as handleBookSessionClick)
      logger.log('Fetching expert details for direct chat', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleDirectChatClick',
        expertId: expert.id
      });
      const expertDetails = await profileService.getUserDetails(Number(expert.id), accessToken);
      
      if (expertDetails?.getUserDetails) {
        const details = expertDetails.getUserDetails;
        const expertData = {
          id: String(expert.id),
          name: expert.name,
          avatar: expert.avatar,
          rating: expert.rating,
          designation: expert.designation,
          location: expert.location,
          expertise: expert.expertise,
          wisetalkVerified: expert.wisetalkVerified,
          videoRate: details.videoRate || 300,
          chatRate: details.chatRate || 300,
        };
        
        dispatch(setSelectedExpert(expertData));
        dispatch(setSessionType('chat'));
        navigation.navigate('BookSessionChat' as never);
      } else {
        // Fallback with default rates
        const expertData = {
          id: String(expert.id),
          name: expert.name,
          avatar: expert.avatar,
          rating: expert.rating,
          designation: expert.designation,
          location: expert.location,
          expertise: expert.expertise,
          wisetalkVerified: expert.wisetalkVerified,
          videoRate: 300,
          chatRate: 300,
        };
        
        dispatch(setSelectedExpert(expertData));
        dispatch(setSessionType('chat'));
        navigation.navigate('BookSessionChat' as never);
      }
    } catch (error) {
      logger.error('Error fetching expert details for direct chat', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleDirectChatClick',
        expertId: expert.id,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      
      // Fallback with default rates
      const expertData = {
        id: String(expert.id),
        name: expert.name,
        avatar: expert.avatar,
        rating: expert.rating,
        designation: expert.designation,
        location: expert.location,
        expertise: expert.expertise,
        wisetalkVerified: expert.wisetalkVerified,
        videoRate: 300,
        chatRate: 300,
      };
      
      dispatch(setSelectedExpert(expertData));
      dispatch(setSessionType('chat'));
      navigation.navigate('BookSessionChat' as never);
    } finally {
      setLoading(false);
      setTimeout(() => {
        isNavigatingRef.current = false;
        isBookingRef.current = false;
      }, 2000);
    }
  };

  const handleDirectVideoClick = async () => {
    if (isNavigatingRef.current || isBookingRef.current || loading) {
      logger.debug('Navigation or booking already in progress, skipping direct video', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleDirectVideoClick',
        expertId: expert.id
      });
      return;
    }

    if (!accessToken) {
      logger.error('No access token available for direct video', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleDirectVideoClick',
        expertId: expert.id
      });
      return;
    }
    
    isNavigatingRef.current = true;
    isBookingRef.current = true;
    setLoading(true);
    
    try {
      // Fetch expert details to get rates (same as handleBookSessionClick)
      logger.log('Fetching expert details for direct video', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleDirectVideoClick',
        expertId: expert.id
      });
      const expertDetails = await profileService.getUserDetails(Number(expert.id), accessToken);
      
      if (expertDetails?.getUserDetails) {
        const details = expertDetails.getUserDetails;
        const expertData = {
          id: String(expert.id),
          name: expert.name,
          avatar: expert.avatar,
          rating: expert.rating,
          designation: expert.designation,
          location: expert.location,
          expertise: expert.expertise,
          wisetalkVerified: expert.wisetalkVerified,
          videoRate: details.videoRate || 300,
          chatRate: details.chatRate || 300,
        };
        
        dispatch(setSelectedExpert(expertData));
        dispatch(setSessionType('video'));
        navigation.navigate('BookSlot' as never);
      } else {
        // Fallback with default rates
        const expertData = {
          id: String(expert.id),
          name: expert.name,
          avatar: expert.avatar,
          rating: expert.rating,
          designation: expert.designation,
          location: expert.location,
          expertise: expert.expertise,
          wisetalkVerified: expert.wisetalkVerified,
          videoRate: 300,
          chatRate: 300,
        };
        
        dispatch(setSelectedExpert(expertData));
        dispatch(setSessionType('video'));
        navigation.navigate('BookSlot' as never);
      }
    } catch (error) {
      logger.error('Error fetching expert details for direct video', {
        component: 'components.ui.cards.ExpertCard',
        action: 'handleDirectVideoClick',
        expertId: expert.id,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      
      // Fallback with default rates
      const expertData = {
        id: String(expert.id),
        name: expert.name,
        avatar: expert.avatar,
        rating: expert.rating,
        designation: expert.designation,
        location: expert.location,
        expertise: expert.expertise,
        wisetalkVerified: expert.wisetalkVerified,
        videoRate: 300,
        chatRate: 300,
      };
      
      dispatch(setSelectedExpert(expertData));
      dispatch(setSessionType('video'));
      navigation.navigate('BookSlot' as never);
    } finally {
      setLoading(false);
      setTimeout(() => {
        isNavigatingRef.current = false;
        isBookingRef.current = false;
      }, 2000);
    }
  };

  return (
  <View style={styles.expertCard}>
    <TouchableOpacity onPress={handleCardPress} activeOpacity={0.8}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ alignItems: 'center', marginRight: 10 }}>
          {expert.avatar ? (
            <Image source={{ uri: expert.avatar }} style={styles.expertAvatar} />
          ) : (
            <View style={[styles.expertAvatar, { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.buttonBackground }]}> 
              <Icon name="person" size={34} color={COLORS.textWhite} />
            </View>
          )}
          <View style={styles.sessionRatingBox}>
            <Text style={styles.sessionRatingText}>{expert.rating}</Text>
            <Image source={StarImage} style={{ width: 14, height: 14 }} />
          </View>
        </View>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.expertName}>{capitalize(expert.name)}</Text>
            {expert.wisetalkVerified && (
              <Image source={BadgeImage} style={{ width: 18, height: 18, marginLeft: 4, tintColor: COLORS.buttonBackground }} />
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
            <Text style={styles.expertTitle}>{expert.designation}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 2, marginLeft: -4 }}>
            <Text style={styles.labelText}>Location : </Text>
            <Text style={styles.expertLocation} numberOfLines={2} ellipsizeMode="tail">{expert.location}</Text>
          </View>
          <View style={{ flexDirection: 'column', alignItems: 'flex-start', marginBottom: 2, marginLeft: -4 }}>
            <Text style={styles.labelText}>Expertise at : </Text>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingVertical: 2 }}
              style={{ maxWidth: '100%', marginTop: 4 }}
              pointerEvents="box-none"
            >
              {expert.expertise.map((e: any, index: number) => (
                <Chip
                  key={index}
                  label={e.name}
                  style={{ marginLeft: index === 0 ? 4 : 5, paddingVertical: 6, paddingHorizontal: 10 }}
                  textStyle={{ fontSize: 12, fontWeight: '400' }}
                />
              ))}
            </ScrollView>
          </View>
        </View>
      </View>
    </TouchableOpacity>
    <View style={styles.expertDivider} />
    
    {blockPage ? (
      // Block page bottom section with Unblock button
      <View style={styles.blockPageActionsRow}>
        <SmFilledButton
          title="Unblock"
          onPress={onUnblock || (() => {})}
          style={styles.unblockButton}
          textStyle={{ fontSize: 16, fontWeight: '400' }}
        />
      </View>
    ) : (
      // Normal page bottom section
      <View style={styles.expertActionsRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}> 
          <TouchableOpacity 
            style={styles.expertActionIcon}
            onPress={handleDirectChatClick}
            disabled={loading}
          >
            <Image source={ChatImage} style={{ width: 32, height: 32, tintColor: COLORS.titleWhite }} />
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.expertActionIcon}
            onPress={handleDirectVideoClick}
            disabled={loading}
          >
            <Image source={VideoCallImage} style={{ width: 32, height: 32, tintColor: COLORS.titleWhite }} />
          </TouchableOpacity>
        </View>
        <SmFilledButton
          title={loading ? "Loading..." : "Book Session"}
          onPress={handleBookSessionClick}
          style={{ paddingHorizontal: 14, paddingVertical: 10 }}
          textStyle={{ fontSize: 16, fontWeight: '400' }}
          disabled={loading}
        />
      </View>
    )}
    
    {!blockPage && (
      <BookSessionModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onVideoBooking={handleVideoBooking}
        onChatBooking={handleChatBooking}
        videoRate={expertRates.videoRate}
        chatRate={expertRates.chatRate}
      />
    )}

    
  </View>
  );
};

const styles = StyleSheet.create({
  expertCard: {
    backgroundColor: "#140D36",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  expertAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: COLORS.buttonBackground,
  },
  sessionRatingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.ratingBackground,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 6,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: COLORS.buttonBackground,
  },
  sessionRatingText: {
    color: COLORS.buttonBackground,
    fontSize: 14,
    fontWeight: '400',
    marginRight: 3,
  },
  expertName: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
    marginBottom: 2,
  },
  expertTitle: {
    color: COLORS.supportText,
    fontSize: 14,
    marginBottom: 4,
  },
  labelText: {
    color: COLORS.labelText,
    fontSize: 14,
    marginLeft: 4,
    fontWeight: '400',
  },
  expertLocation: {
    color: COLORS.supportText,
    fontSize: 14,
    marginLeft: 4,
    fontWeight: '400',
    flex: 1,
    flexWrap: 'wrap',
  },
  expertExpertise: {
    color: COLORS.supportText,
    fontSize: 14,
    marginLeft: 4,
    fontWeight: '400',
  },
  expertDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    opacity: 0.7,
  },
  expertActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  blockPageActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginTop: 12,
  },
  expertActionIcon: {
    backgroundColor: 'transparent',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  unblockButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bookSessionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookSessionBtnText: {
    color: COLORS.buttonTextWhite,
    fontSize: 16,
    fontWeight: '600',
  },
});

export { Expert, ExpertCardProps };
export default ExpertCard; 