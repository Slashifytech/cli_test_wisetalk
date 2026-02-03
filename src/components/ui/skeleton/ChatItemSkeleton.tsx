import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { Shimmer } from './Shimmer';

interface ChatItemSkeletonProps {
  count?: number;
}

export const ChatItemSkeleton: React.FC<ChatItemSkeletonProps> = ({ count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.chatItem}>
          <View style={styles.avatarContainer}>
            <Shimmer width={58} height={58} borderRadius={29} />
            <Shimmer width={12} height={12} borderRadius={6} style={styles.onlineIndicator} />
          </View>
          <View style={styles.chatContent}>
            <View style={styles.chatHeader}>
              <View style={styles.nameContainer}>
                <Shimmer width={100} height={16} borderRadius={4} />
                <Shimmer width={16} height={16} borderRadius={8} style={{ marginLeft: 6 }} />
              </View>
              <Shimmer width={60} height={14} borderRadius={4} />
            </View>
            <View style={styles.messageRow}>
              <Shimmer width={20} height={20} borderRadius={4} style={{ marginRight: 8 }} />
              <Shimmer width={150} height={14} borderRadius={4} />
            </View>
          </View>
          <View style={styles.unreadBadge}>
            <Shimmer width={20} height={20} borderRadius={10} />
          </View>
        </View>
      ))}
    </>
  );
};

const styles = StyleSheet.create({
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#140D36',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  avatarContainer: {
    position: 'relative',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
  },
  chatContent: {
    flex: 1,
    marginLeft: 12,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  unreadBadge: {
    position: 'absolute',
    right: 16,
    bottom: 14,
  },
});

