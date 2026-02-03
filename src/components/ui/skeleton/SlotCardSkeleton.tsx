import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { Shimmer } from './Shimmer';

interface SlotCardSkeletonProps {
  count?: number;
}

export const SlotCardSkeleton: React.FC<SlotCardSkeletonProps> = ({ count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.slotCard}>
          <View style={styles.slotInfo}>
            <View style={styles.slotDetails}>
              <Shimmer width={200} height={14} borderRadius={4} />
              <Shimmer width={180} height={14} borderRadius={4} style={{ marginTop: 4 }} />
            </View>
          </View>
          <Shimmer width={80} height={32} borderRadius={20} />
        </View>
      ))}
    </>
  );
};

const styles = StyleSheet.create({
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
  slotInfo: {
    flex: 1,
  },
  slotDetails: {
    gap: 4,
  },
});

