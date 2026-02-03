import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { Shimmer } from './Shimmer';

interface SessionCardHorizontalSkeletonProps {
  count?: number;
}

export const SessionCardHorizontalSkeleton: React.FC<SessionCardHorizontalSkeletonProps> = ({ count = 3 }) => {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingVertical: 4, paddingRight: 12 }}
    >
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
                <Shimmer width={100} height={16} borderRadius={4} />
                <Shimmer width={16} height={16} borderRadius={8} style={{ marginLeft: 4 }} />
              </View>
              <Shimmer width={140} height={12} borderRadius={4} style={{ marginTop: 6 }} />
              <Shimmer width={120} height={12} borderRadius={4} style={{ marginTop: 4 }} />
              <Shimmer width={130} height={12} borderRadius={4} style={{ marginTop: 4 }} />
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.actionsRow}>
            <Shimmer width={80} height={32} borderRadius={8} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#140D36',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 12,
    width: 280,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  avatarSection: {
    alignItems: 'center',
  },
  ratingBox: {
    marginTop: 6,
  },
  infoSection: {
    flex: 1,
    marginLeft: 12,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 5,
    marginBottom: 2,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 12,
    opacity: 0.3,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
});

