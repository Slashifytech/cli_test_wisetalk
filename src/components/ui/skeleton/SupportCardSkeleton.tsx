import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { Shimmer } from './Shimmer';

interface SupportCardSkeletonProps {
  count?: number;
}

export const SupportCardSkeleton: React.FC<SupportCardSkeletonProps> = ({ count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.card}>
          <View style={styles.header}>
            <Shimmer width={120} height={18} borderRadius={4} />
            <Shimmer width={80} height={14} borderRadius={4} />
          </View>
          <View style={styles.idSection}>
            <Shimmer width={140} height={16} borderRadius={4} />
          </View>
          <View style={styles.content}>
            <View style={styles.section}>
              <Shimmer width={60} height={14} borderRadius={4} />
              <Shimmer width="100%" height={14} borderRadius={4} style={{ marginTop: 4 }} />
            </View>
            <View style={styles.section}>
              <Shimmer width={80} height={14} borderRadius={4} />
              <Shimmer width="100%" height={14} borderRadius={4} style={{ marginTop: 4 }} />
              <Shimmer width="90%" height={14} borderRadius={4} style={{ marginTop: 4 }} />
            </View>
            <View style={styles.statusRow}>
              <Shimmer width={100} height={24} borderRadius={12} />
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
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  idSection: {
    marginBottom: 12,
  },
  content: {
    gap: 12,
  },
  section: {
    marginBottom: 8,
  },
  statusRow: {
    marginTop: 8,
  },
});

