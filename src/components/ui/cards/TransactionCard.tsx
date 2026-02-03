import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface TransactionCardProps {
  type: string;
  transactionId: string;
  status: string;
  amount: number;
  date: string;
  time: string;
}

const TransactionCard: React.FC<TransactionCardProps> = ({
  type,
  transactionId,
  status,
  amount,
  date,
  time
}) => {
  const getStatusStyle = () => {
    const statusLower = status.toLowerCase();
    if (statusLower.includes('completed') || statusLower.includes('success')) {
      return styles.completedStatus;
    } else if (statusLower.includes('pending') || statusLower.includes('processing')) {
      return styles.pendingStatus;
    } else if (statusLower.includes('failed') || statusLower.includes('error') || statusLower.includes('cancelled')) {
      return styles.failedStatus;
    } else {
      return styles.completedStatus; // Default to completed style
    }
  };

  const getStatusTextStyle = () => {
    const statusLower = status.toLowerCase();
    if (statusLower.includes('completed') || statusLower.includes('success')) {
      return styles.completedText;
    } else if (statusLower.includes('pending') || statusLower.includes('processing')) {
      return styles.pendingText;
    } else if (statusLower.includes('failed') || statusLower.includes('error') || statusLower.includes('cancelled')) {
      return styles.failedText;
    } else {
      return styles.completedText; // Default to completed text style
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardContent}>
        <View style={styles.topRow}>
          <Text style={styles.transactionType} numberOfLines={1} ellipsizeMode="tail">{type}</Text>
          <Text style={styles.dateTime}>{date}, {time}</Text>
        </View>
        
        <View style={styles.middleRow}>
          <Text style={styles.transactionId} numberOfLines={1} ellipsizeMode="tail">Txn ID : {transactionId}</Text>
        </View>
        
        <View style={styles.bottomRow}>
          <View style={[styles.statusBadge, getStatusStyle()]}>
            <Text style={[styles.statusText, getStatusTextStyle()]}>{status}</Text>
          </View>
          <Text style={styles.amount}>₹{amount}</Text>
        </View>
      </View>
    </View>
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
    gap: 8,
  },
  middleRow: {
    marginBottom: 4,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  transactionType: {
    fontSize: 15,
    fontWeight: '400',
    color: COLORS.titleWhite,
    flex: 1,
    marginRight: 8,
  },
  transactionId: {
    fontSize: 10,
    color: '#7164A7',
    marginBottom: 8,
    flexShrink: 1,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignSelf: 'flex-start',
    minWidth: 80,
    alignItems: 'center',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '500',
  },
  completedStatus: {
    backgroundColor: '#00E50080',
  },
  pendingStatus: {
    backgroundColor: '#E5C60066',
  },
  failedStatus: {
    backgroundColor: '#FF000066',
  },
  completedText: {
    color: '#E3DDFD',
  },
  pendingText: {
    color: '#E3DDFD',
  },
  failedText: {
    color: '#E3DDFD',
  },
  amount: {
    fontSize: 20,
    fontWeight: '500',
    color: '#E3DDFD',
    marginBottom: 4,
    letterSpacing: 0.6,
  },
  dateTime: {
    fontSize: 10,
    color: '#8A84A3',
    textAlign: 'right',
    fontWeight: '400',
  },
});

export default TransactionCard; 