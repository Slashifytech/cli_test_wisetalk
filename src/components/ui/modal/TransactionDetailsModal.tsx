import React from 'react';
import {
    Alert,
    Linking,
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { COLORS } from '../../../constants/Colors';
import logger from '../../../utils/logger';
import FilledButton from '../buttons/FilledButton';

interface TransactionDetailsModalProps {
  visible: boolean;
  onClose: () => void;
  transaction: {
    paymentStatus: string;
    date: string;
    time: string;
    amount: number;
    platformFee: number;
    paymentMethod: string;
    transactionId: string;
    invoiceUrl?: string;
  } | null;
}

const TransactionDetailsModal: React.FC<TransactionDetailsModalProps> = ({
  visible,
  onClose,
  transaction
}) => {
  // Helper function to get payment status style
  const getPaymentStatusStyle = (status: string) => {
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

  const handleDownloadInvoice = async () => {
    if (!transaction?.invoiceUrl) {
      Alert.alert('Error', 'Invoice not available');
      return;
    }

    try {
      // Check if the URL can be opened
      const canOpen = await Linking.canOpenURL(transaction.invoiceUrl);
      
      if (canOpen) {
        // Open the URL in the device's default browser or PDF viewer
        await Linking.openURL(transaction.invoiceUrl);
      } else {
        Alert.alert('Error', 'Cannot open invoice URL');
      }
    } catch (error) {
      logger.error('Error opening invoice', {
        component: 'components.ui.modal.TransactionDetailsModal',
        action: 'handleOpenInvoice',
        invoiceUrl: transaction.invoiceUrl,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      Alert.alert('Error', 'Failed to open invoice');
    }
  };

  if (!transaction) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity 
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
                 <TouchableOpacity 
           style={styles.modalContainer}
           activeOpacity={1}
           onPress={(e: any) => e.stopPropagation()}
         >
          <Text style={styles.title}>Transaction Details</Text>
          
          <View style={styles.detailsContainer}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Payment Status :</Text>
              <View style={getPaymentStatusStyle(transaction.paymentStatus)}>
                <Text style={styles.statusText}>{transaction.paymentStatus}</Text>
              </View>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Date :</Text>
              <Text style={styles.detailValue}>{transaction.date}</Text>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Time :</Text>
              <Text style={styles.detailValue}>{transaction.time}</Text>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Amount :</Text>
              <Text style={styles.detailValue}>{transaction.amount + (transaction.platformFee || 0)}</Text>
            </View>
            
            {transaction.platformFee > 0 && (
              <>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Platform Service Charge (10%) :</Text>
                  <Text style={styles.detailValue}>{transaction.platformFee}</Text>
                </View>
                
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Earning After Platform Charge :</Text>
                  <Text style={styles.detailValue}>{transaction.amount}</Text>
                </View>
              </>
            )}
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Payment Method :</Text>
              <Text style={styles.detailValue}>{transaction.paymentMethod}</Text>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Transaction ID :</Text>
              <Text style={styles.detailValue}>{transaction.transactionId}</Text>
            </View>
          </View>
          
          {/* Download Invoice Button - only show if invoiceUrl exists */}
          {transaction.invoiceUrl && (
            <View style={styles.buttonContainer}>
              <FilledButton
                title="Download Invoice"
                onPress={handleDownloadInvoice}
                style={styles.downloadButton}
              />
            </View>
                     )}
         </TouchableOpacity>
       </TouchableOpacity>
     </Modal>
   );
 };

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalContainer: {
    backgroundColor: '#170E3B',
    borderRadius: 16,
    paddingHorizontal: 46,
    paddingVertical: 30,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textWhite,
    textAlign: 'center',
    marginBottom: 24,
  },
  detailsContainer: {
    width: '100%',
    marginBottom: 14,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: 14,
    color: COLORS.labelText,
    fontWeight: '400',
  },
  detailValue: {
    fontSize: 14,
    color: COLORS.textWhite,
    fontWeight: '400',
    flex: 1,
  },
  statusContainer: {
    backgroundColor: '#00E50080',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  completedStatus: {
    backgroundColor: '#00E50080',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  pendingStatus: {
    backgroundColor: '#E5C60066',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  failedStatus: {
    backgroundColor: '#FF000066',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  statusText: {
    color: '#E3DDFD',
    fontSize: 12,
    fontWeight: '500',
  },
  buttonContainer: {
    width: '100%',
  },
  downloadButton: {
    paddingVertical: 14,
  },
});

export default TransactionDetailsModal;