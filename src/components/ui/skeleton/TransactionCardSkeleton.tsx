import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { Shimmer } from './Shimmer';

interface TransactionCardSkeletonProps {
  count?: number;
}

export const TransactionCardSkeleton: React.FC<TransactionCardSkeletonProps> = ({ count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.card}>
          <View style={styles.cardContent}>
            <View style={styles.topRow}>
              <Shimmer width={120} height={15} borderRadius={4} />
              <Shimmer width={100} height={14} borderRadius={4} />
            </View>
            <View style={styles.middleRow}>
              <Shimmer width={180} height={14} borderRadius={4} />
            </View>
            <View style={styles.bottomRow}>
              <Shimmer width={80} height={24} borderRadius={12} />
              <Shimmer width={70} height={18} borderRadius={4} />
            </View>
          </View>
        </View>
      ))}
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#140D36',
    borderRadius: 8,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardContent: {
    flexDirection: 'column',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  middleRow: {
    marginBottom: 4,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});

