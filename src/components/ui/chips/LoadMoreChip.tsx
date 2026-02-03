import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface LoadMoreChipProps {
  onPress: () => void;
  loading?: boolean;
  hasMore?: boolean;
}

const LoadMoreChip: React.FC<LoadMoreChipProps> = ({
  onPress,
  loading = false,
  hasMore = true,
}) => {
  if (!hasMore) {
    return null;
  }

  return (
    <TouchableOpacity
      style={[styles.chip, loading && styles.loadingChip]}
      onPress={onPress}
      disabled={loading}
    >
      {loading ? (
        <ActivityIndicator size="small" color={COLORS.titleWhite} />
      ) : (
        <Text style={styles.chipText}>Load More</Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  chip: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    alignSelf: 'center',
    marginVertical: 16,
    marginBottom: 10, // Add extra bottom margin to avoid bottom navigation
    minWidth: 120,
    alignItems: 'center',
  },
  loadingChip: {
    opacity: 0.7,
  },
  chipText: {
    color: COLORS.titleWhite,
    fontSize: 14,
    fontWeight: '500',
  },
});

export default LoadMoreChip; 