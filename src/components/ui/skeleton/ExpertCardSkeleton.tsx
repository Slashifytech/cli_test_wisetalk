import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { Shimmer } from './Shimmer';

interface ExpertCardSkeletonProps {
  count?: number;
}

export const ExpertCardSkeleton: React.FC<ExpertCardSkeletonProps> = ({ count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.card}>
          <View style={styles.content}>
            <View style={styles.avatarSection}>
              <Shimmer width={58} height={58} borderRadius={29} />
              <View style={styles.ratingBox}>
                <Shimmer width={40} height={20} borderRadius={10} />
              </View>
            </View>
            <View style={styles.infoSection}>
              <View style={styles.nameRow}>
                <Shimmer width={120} height={18} borderRadius={4} />
                <Shimmer width={18} height={18} borderRadius={9} style={{ marginLeft: 4 }} />
              </View>
              <Shimmer width={150} height={14} borderRadius={4} style={{ marginTop: 6 }} />
              <Shimmer width={180} height={14} borderRadius={4} style={{ marginTop: 4 }} />
              <View style={styles.expertiseRow}>
                <Shimmer width={60} height={24} borderRadius={8} />
                <Shimmer width={70} height={24} borderRadius={8} style={{ marginLeft: 6 }} />
                <Shimmer width={55} height={24} borderRadius={8} style={{ marginLeft: 6 }} />
              </View>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.actionsRow}>
            <View style={styles.actionIcons}>
              <Shimmer width={32} height={32} borderRadius={16} />
              <Shimmer width={32} height={32} borderRadius={16} style={{ marginLeft: 12 }} />
            </View>
            <Shimmer width={120} height={36} borderRadius={8} />
          </View>
        </View>
      ))}
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#140D36',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  avatarSection: {
    alignItems: 'center',
    marginRight: 10,
  },
  ratingBox: {
    marginTop: 6,
  },
  infoSection: {
    flex: 1,
    marginLeft: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  expertiseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 12,
    opacity: 0.3,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});

