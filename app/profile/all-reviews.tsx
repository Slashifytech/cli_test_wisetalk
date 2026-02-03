import Icon from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage, BadgeImage, StarImage } from '../../src/assets/icons';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import { ReviewCardSkeleton } from '../../src/components/ui/skeleton';
import { COLORS } from '../../src/constants/Colors';
import { NoticeState, UserReview } from '../../src/interfaces/profile.interface';
import { getProfileService } from '../../src/services';
import logger from '../../src/utils/logger';

export default function AllReviews() {
  const navigation = useNavigation();
  const route = useRoute();
  const { userId } = (route.params as any) || {};
  const profileService = getProfileService();

  const [reviews, setReviews] = useState<UserReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeState>({ visible: false, message: '' });
  const [expandedReviews, setExpandedReviews] = useState<Set<number>>(new Set());
  
  // Click guard to prevent rapid clicks
  const isNavigatingRef = useRef(false);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, []);

  const handleBackPress = () => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping back press', {
        component: 'Profile.all-reviews',
        action: 'handleBackPress'
      });
      return;
    }
    
    isNavigatingRef.current = true;
    logger.log('Navigating back from all reviews page', {
      component: 'Profile.all-reviews',
      action: 'handleBackPress'
    });
    navigation.goBack();
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };

  // Fetch access token
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const token = await AsyncStorage.getItem('accessToken');
        if (!token) {
          navigation.replace('Auth', { screen: 'Login' });
          return;
        }
        setAccessToken(token);
      } catch (error) {
        logger.error('Error fetching access token', { 
          component: 'Profile.all-reviews', 
          action: 'fetchToken', 
          userId: userId,
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
        setNotice({
          visible: true,
          message: 'Failed to fetch access token. Please try again.',
          type: 'error',
          title: 'Error'
        });
      }
    };
    fetchToken();
  }, [navigation]);

  // Fetch reviews
  useEffect(() => {
    const fetchReviews = async () => {
      if (!userId || !accessToken) return;

      try {
        setLoading(true);
        const userIdNumber = parseInt(String(userId));
        const data = await profileService.getAllUserReviews(userIdNumber, accessToken);
        
        if (data?.getAllUserReview) {
          // Log review data including ratings and avatars
          data.getAllUserReview.forEach((review: UserReview, index: number) => {
            logger.log(`Review ${index + 1} data`, {
              component: 'Profile.all-reviews',
              action: 'fetchReviews',
              userReviewId: review.userReviewId,
              firstName: review.firstName,
              lastName: review.lastName,
              rating: review.stars,
              hasRating: review.stars !== undefined && review.stars !== null,
              hasAvatar: !!review.avatar,
              avatarUrl: review.avatar?.url || 'NOT_PROVIDED',
              avatarPath: review.avatar?.path || 'NOT_PROVIDED'
            });
          });
          
          setReviews(data.getAllUserReview);
        } else {
          setReviews([]);
        }
      } catch (error) {
        logger.error('Error fetching user reviews', { 
          component: 'Profile.all-reviews', 
          action: 'fetchReviews', 
          userId: userId,
          hasAccessToken: !!accessToken,
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
        setNotice({
          visible: true,
          message: 'Failed to fetch reviews. Please try again.',
          type: 'error',
          title: 'Error'
        });
      } finally {
        setLoading(false);
      }
    };

    fetchReviews();
  }, [userId, accessToken]);

  // Format date helper
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const day = date.getDate().toString().padStart(2, '0');
    const month = date.toLocaleString('default', { month: 'short' });
    const year = date.getFullYear();
    const time = date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
    return `${day} ${month} ${year}, ${time}`;
  };

  // Capitalize helper
  const capitalize = (str: string) => {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  };

  // Toggle review expansion
  const toggleReviewExpansion = (reviewId: number) => {
    const newExpanded = new Set(expandedReviews);
    if (newExpanded.has(reviewId)) {
      newExpanded.delete(reviewId);
    } else {
      newExpanded.add(reviewId);
    }
    setExpandedReviews(newExpanded);
  };

  const renderReviewItem = ({ item }: { item: UserReview }) => {
    const isExpanded = expandedReviews.has(item.userReviewId);
    const shouldShowSeeMore = item.review.length > 100; // Increased threshold for better UX
    
    // Check if avatar is available
    const hasAvatar = item.avatar?.url;
    
    // Get rating value, default to 0 if not provided
    const rating = item.stars || 0;

    return (
      <View style={styles.reviewCard}>
        <View style={styles.reviewHeader}>
          <View style={styles.userInfo}>
            {hasAvatar && item.avatar ? (
              <Image
                source={{ uri: item.avatar.url }}
                style={styles.avatar}
              />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Icon name="person" size={28} color={COLORS.textWhite} />
              </View>
            )}
            <View style={styles.userDetails}>
              <View style={styles.nameContainer}>
                <Text style={styles.userName}>
                  {capitalize(item.firstName)} {capitalize(item.lastName)}
                </Text>
                {item.wisetalkVerified && (
                  <Image source={BadgeImage} style={styles.verificationBadge} />
                )}
              </View>
              <View style={styles.starsContainer}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Image 
                    key={star} 
                    source={StarImage} 
                    style={[
                      styles.starIcon,
                      star <= rating ? styles.starFilled : styles.starEmpty
                    ]} 
                  />
                ))}
              </View>
            </View>
          </View>
          <Text style={styles.timestamp}>{formatDate(item.createdAt)}</Text>
        </View>
        
        <View style={styles.reviewContent}>
          <Text 
            style={styles.reviewText}
            numberOfLines={isExpanded ? undefined : 3}
          >
            {item.review}
          </Text>
          {shouldShowSeeMore && (
            <TouchableOpacity
              onPress={() => toggleReviewExpansion(item.userReviewId)}
              style={styles.seeMoreButton}
            >
              <Text style={styles.seeMoreText}>
                {isExpanded ? 'see less' : 'see more'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
            <Image source={BackImage} style={styles.backIcon} />
            <Text style={styles.headerTitle}>View All Reviews</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.listContainer}>
          <ReviewCardSkeleton count={5} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      <NoticeModal 
        visible={notice.visible} 
        onClose={() => setNotice({visible: false, message: ''})} 
        message={notice.message} 
        type={notice.type} 
        title={notice.title} 
      />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>View All Reviews</Text>
        </TouchableOpacity>
      </View>

      {/* Reviews List */}
      {reviews.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No reviews available.</Text>
        </View>
      ) : (
        <FlatList
          data={reviews}
          renderItem={renderReviewItem}
          keyExtractor={(item) => item.userReviewId.toString()}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        />
      )}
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
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContainer: {
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    color: COLORS.supportText,
    fontSize: 16,
    textAlign: 'center',
  },
  reviewCard: {
    backgroundColor: "#130B34",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 2,
    borderBottomWidth: 1,
    borderBottomColor: "#5539CC33",
    paddingBottom: 12,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  avatarPlaceholder: {
    backgroundColor: COLORS.buttonBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userDetails: {
    flex: 1,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  userName: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
    marginRight: 6,
  },
  verificationBadge: {
    width: 16,
    height: 16,
    tintColor: COLORS.buttonBackground,
  },
  starsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starIcon: {
    width: 16,
    height: 16,
    marginRight: 2,
  },
  starFilled: {
    tintColor: '#FFD700',
  },
  starEmpty: {
    tintColor: '#4A4A4A',
    opacity: 0.5,
  },
  timestamp: {
    color: COLORS.supportText,
    fontSize: 12,
    fontWeight: '400',
  },
  reviewContent: {
    paddingTop: 8,
    marginLeft: 48
  },
  reviewText: {
    color: COLORS.textValue,
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
  },
  seeMoreButton: {
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  seeMoreText: {
    color: COLORS.buttonBackground,
    fontSize: 14,
    fontWeight: '500',
  },
}); 