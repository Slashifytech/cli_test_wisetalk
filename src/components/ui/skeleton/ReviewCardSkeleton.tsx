import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { Shimmer } from './Shimmer';

interface ReviewCardSkeletonProps {
  count?: number;
}

export const ReviewCardSkeleton: React.FC<ReviewCardSkeletonProps> = ({ count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.reviewCard}>
          <View style={styles.reviewHeader}>
            <View style={styles.userInfo}>
              <Shimmer width={48} height={48} borderRadius={24} />
              <View style={styles.userDetails}>
                <View style={styles.nameContainer}>
                  <Shimmer width={120} height={16} borderRadius={4} />
                  <Shimmer width={16} height={16} borderRadius={8} style={{ marginLeft: 6 }} />
                </View>
                <View style={styles.starsContainer}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Shimmer key={star} width={16} height={16} borderRadius={8} style={{ marginRight: 2 }} />
                  ))}
                </View>
              </View>
            </View>
            <Shimmer width={100} height={12} borderRadius={4} />
          </View>
          <View style={styles.reviewContent}>
            <Shimmer width="100%" height={14} borderRadius={4} />
            <Shimmer width="90%" height={14} borderRadius={4} style={{ marginTop: 4 }} />
            <Shimmer width="85%" height={14} borderRadius={4} style={{ marginTop: 4 }} />
          </View>
        </View>
      ))}
    </>
  );
};

const styles = StyleSheet.create({
  reviewCard: {
    backgroundColor: '#130B34',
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
    borderBottomColor: '#5539CC33',
    paddingBottom: 12,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  userDetails: {
    flex: 1,
    marginLeft: 12,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  starsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewContent: {
    paddingTop: 8,
    marginLeft: 48,
  },
});

