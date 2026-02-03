import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { Shimmer } from './Shimmer';

export const HomeSkeleton: React.FC = () => {
  return (
    <View style={styles.container}>
      {/* Header Skeleton */}
      <View style={styles.header}>
        <View style={styles.greetingRow}>
          <Shimmer width={180} height={28} borderRadius={4} />
          <Shimmer width={26} height={26} borderRadius={13} />
        </View>
        <View style={styles.searchBar}>
          <Shimmer width="100%" height={48} borderRadius={12} />
        </View>
      </View>

      {/* Content Skeleton */}
      <View style={styles.content}>
        {/* Expertise Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Shimmer width={150} height={18} borderRadius={4} />
            <Shimmer width={60} height={14} borderRadius={4} />
          </View>
          <View style={styles.chipsRow}>
            <Shimmer width={80} height={32} borderRadius={8} />
            <Shimmer width={90} height={32} borderRadius={8} style={{ marginLeft: 10 }} />
            <Shimmer width={75} height={32} borderRadius={8} style={{ marginLeft: 10 }} />
            <Shimmer width={85} height={32} borderRadius={8} style={{ marginLeft: 10 }} />
          </View>
        </View>

        {/* Sessions Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Shimmer width={140} height={18} borderRadius={4} />
            <Shimmer width={60} height={14} borderRadius={4} />
          </View>
          <View style={styles.sessionCards}>
            <Shimmer width="100%" height={120} borderRadius={14} />
            <Shimmer width="100%" height={120} borderRadius={14} style={{ marginTop: 16 }} />
          </View>
        </View>

        {/* Experts Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Shimmer width={160} height={18} borderRadius={4} />
            <Shimmer width={60} height={14} borderRadius={4} />
          </View>
          <View style={styles.expertCards}>
            <Shimmer width="100%" height={180} borderRadius={14} />
            <Shimmer width="100%" height={180} borderRadius={14} style={{ marginTop: 16 }} />
            <Shimmer width="100%" height={180} borderRadius={14} style={{ marginTop: 16 }} />
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 20,
    marginTop: 20,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 10,
  },
  greetingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 14,
  },
  searchBar: {
    marginBottom: 10,
  },
  content: {
    paddingTop: 10,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  chipsRow: {
    flexDirection: 'row',
    paddingVertical: 4,
  },
  sessionCards: {
    marginTop: 8,
  },
  expertCards: {
    marginTop: 8,
  },
});

