import React from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { Shimmer } from './Shimmer';

interface ChatDetailSkeletonProps {
  count?: number;
}

const ChatDetailSkeleton: React.FC<ChatDetailSkeletonProps> = ({ count = 8 }) => {
  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      {/* Header Skeleton */}
      <View style={styles.headerSkeleton}>
        <Shimmer width={40} height={40} borderRadius={20} />
        <View style={styles.headerInfo}>
          <Shimmer width={120} height={18} borderRadius={4} />
          <Shimmer width={80} height={12} borderRadius={4} style={{ marginTop: 6 }} />
        </View>
        <Shimmer width={22} height={22} borderRadius={4} />
      </View>

      {/* Messages Skeleton */}
      <View style={styles.messagesContainer}>
        {Array.from({ length: count }).map((_, index) => {
          const isMe = index % 3 === 0; // Alternate between user and other
          return (
            <View
              key={index}
              style={[
                styles.messageSkeleton,
                isMe ? styles.myMessageSkeleton : styles.otherMessageSkeleton,
              ]}
            >
              <Shimmer
                width={isMe ? 200 : 180}
                height={isMe ? 30 : 25}
                borderRadius={16}
              />
            </View>
          );
        })}
      </View>

      {/* Input Area Skeleton */}
      <View style={styles.inputSkeleton}>
        <Shimmer width={40} height={40} borderRadius={12} />
        <Shimmer width="100%" height={50} borderRadius={16} style={{ marginHorizontal: 12 }} />
        <Shimmer width={40} height={40} borderRadius={12} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  headerSkeleton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 14,
    marginHorizontal: 24,
    marginTop: 20,
    borderRadius: 8,
    backgroundColor: COLORS.buttonBackground,
    gap: 12,
  },
  headerInfo: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  messageSkeleton: {
    marginBottom: 16,
  },
  myMessageSkeleton: {
    alignItems: 'flex-end',
  },
  otherMessageSkeleton: {
    alignItems: 'flex-start',
  },
  inputSkeleton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: COLORS.background,
  },
});

export default ChatDetailSkeleton;

