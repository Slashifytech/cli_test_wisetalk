import { useNavigation, useRoute } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { BackImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import { COLORS } from '../../src/constants/Colors';
import { NoticeState } from '../../src/interfaces/support.interface';
import { getReviewService } from '../../src/services';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

export default function WriteReview() {
  const navigation = useNavigation();
  const route = useRoute();
  const { sessionId, expertName } = (route.params as any) || {};
  const reviewService = getReviewService();
  const userProfile = useSelector((state: RootState) => state.user);
  const accessToken = useSelector((state: RootState) => state.auth.accessToken);
  
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState<NoticeState>({ visible: false, message: '' });

  // Check if user is authenticated
  useEffect(() => {
    if (!accessToken) {
      navigation.replace('Auth', { screen: 'Login' });
    }
  }, [accessToken, navigation]);

  const showNotice = (title: string, message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNotice({
      visible: true,
      message,
      type,
      title
    });
  };

  const handleStarPress = (selectedRating: number) => {
    setRating(selectedRating);
  };

  const handleSubmit = async () => {
    if (rating === 0) {
      showNotice('Rating Required', 'Please select a star rating before submitting your review.', 'error');
      return;
    }

    if (!reviewText.trim()) {
      showNotice('Review Required', 'Please write your review before submitting.', 'error');
      return;
    }

    if (!accessToken) {
      showNotice('Error', 'Authentication token not found. Please login again.', 'error');
      return;
    }

    if (!sessionId) {
      showNotice('Error', 'Session information not found. Please try again.', 'error');
      return;
    }

    if (!userProfile?.userId) {
      showNotice('Error', 'User information not found. Please try again.', 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      logger.log('Submitting review for session', { 
        component: 'Profile.write-review', 
        action: 'handleSubmit', 
        sessionId: sessionId,
        rating: rating,
        reviewTextLength: reviewText.length,
        userId: userProfile.userId,
        hasAccessToken: !!accessToken 
      });
      const reviewResponse = await reviewService.addReview(
        parseInt(sessionId as string), 
        rating, 
        reviewText, 
        parseInt(userProfile.userId as string), 
        accessToken
      );
      
      logger.log('Review submission response received', { 
        component: 'Profile.write-review', 
        action: 'handleSubmit', 
        sessionId: sessionId,
        hasResponse: !!reviewResponse,
        responseData: reviewResponse 
      });
      if (reviewResponse?.addReviewToSession) {
        logger.log('Review submitted successfully', { 
          component: 'Profile.write-review', 
          action: 'handleSubmit', 
          sessionId: sessionId,
          rating: rating,
          userReviewId: reviewResponse.addReviewToSession.userReviewId || 'unknown',
          userId: userProfile.userId 
        });
        
        showNotice(
          'Thank You for sharing your feedback!', 
          'Your review has been submitted and will help others make better decisions. We appreciate your contribution to building a trusted community on WiseTalk.', 
          'success'
        );

        // Navigate back after success message
        setTimeout(() => {
          navigation.navigate('SessionDetail', { id: sessionId });
        }, 2500);
      } else {
        showNotice('Error', 'Failed to submit review. Please try again.', 'error');
      }
    } catch (error) {
      logger.error('Error submitting review', { 
        component: 'Profile.write-review', 
        action: 'handleSubmit', 
        sessionId: sessionId,
        rating: rating,
        userId: userProfile.userId,
        error: error instanceof Error ? error.message : 'Unknown error',
        errorType: error instanceof Error ? error.name : 'Unknown',
        isNetworkError: error instanceof Error && error.message.includes('Network'),
        isGraphQLError: error instanceof Error && error.message.includes('GraphQL') 
      });
      
      // Handle different types of errors
      let errorMessage = 'Failed to submit review. Please try again.';
      if (error instanceof Error) {
        if (error.message.includes('Network')) {
          errorMessage = 'Network error. Please check your connection and try again.';
        } else if (error.message.includes('GraphQL')) {
          errorMessage = 'Server error. Please try again later.';
        }
      }
      
      showNotice('Error', errorMessage, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStars = () => {
    return (
      <View style={styles.starsContainer}>
        {[1, 2, 3, 4, 5].map((star) => (
          <TouchableOpacity
            key={star}
            style={styles.starButton}
            onPress={() => handleStarPress(star)}
            disabled={isSubmitting}
          >
            <Text style={[
              styles.starText,
              { color: rating >= star ? '#FFD700' : '#5539CC' }
            ]}>
              {rating >= star ? '★' : '☆'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate('SessionDetail', { id: sessionId })} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Write the Review</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollView}>
        {/* Star Rating Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Choose the star</Text>
          {renderStars()}
        </View>

        {/* Review Text Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Write the review</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Write Here......."
            placeholderTextColor={COLORS.supportText}
            multiline
            numberOfLines={8}
            value={reviewText}
            onChangeText={setReviewText}
            textAlignVertical="top"
            editable={!isSubmitting}
          />
        </View>

      </ScrollView>

      {/* Submit Button */}
      <View style={styles.submitSection}>
        <FilledButton
          title={isSubmitting ? 'Submitting...' : 'Submit'}
          onPress={handleSubmit}
          style={styles.submitButton}
          disabled={isSubmitting}
        />
        {isSubmitting && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={COLORS.buttonBackground} />
            <Text style={styles.loadingText}>
              Submitting your review...
            </Text>
          </View>
        )}
      </View>

      {/* Notice Modal */}
      <NoticeModal
        visible={notice.visible}
        onClose={() => setNotice({ visible: false, message: '' })}
        title={notice.title}
        message={notice.message}
        type={notice.type}
        showBackToHome={notice.type === 'success'}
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
    paddingTop: 20,
    letterSpacing: 0.5,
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
  scrollView: {
    flex: 1,
  },
  section: {
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '400',
    color: COLORS.titleWhite,
    marginBottom: 12,
  },
  starsContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  starButton: {
    marginRight: 12,
  },
  starText: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  textArea: {
    backgroundColor: '#1F143B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 180,
    color: COLORS.textWhite,
    fontSize: 16,
    fontFamily: 'System',
  },
  submitSection: {
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  submitButton: {
    width: '100%',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  loadingText: {
    color: COLORS.supportText,
    fontSize: 14,
    marginLeft: 8,
  },
}); 