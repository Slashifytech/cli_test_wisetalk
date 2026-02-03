import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { Shimmer } from './Shimmer';

interface NotificationItemSkeletonProps {
  count?: number;
}

export const NotificationItemSkeleton: React.FC<NotificationItemSkeletonProps> = ({ count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <View key={`notification-skeleton-${index}`} style={styles.notificationItem}>
          <View style={styles.notificationIcon}>
            <Shimmer width={8} height={8} borderRadius={4} />
          </View>
          <View style={styles.notificationContent}>
            <Shimmer width="100%" height={14} borderRadius={4} style={styles.messageLine} />
            <Shimmer width={60} height={10} borderRadius={4} style={styles.timeLine} />
          </View>
        </View>
      ))}
    </>
  );
};

const styles = StyleSheet.create({
  notificationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#140D36',
  },
  notificationIcon: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
    marginRight: 12,
  },
  notificationContent: {
    flex: 1,
  },
  messageLine: {
    marginBottom: 4,
  },
  timeLine: {
    marginTop: 4,
  },
});

