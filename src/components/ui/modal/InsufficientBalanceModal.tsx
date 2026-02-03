import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface InsufficientBalanceModalProps {
  visible: boolean;
  onClose: () => void;
  onAddMoney: () => void;
  requiredAmount: number;
  currentBalance: number;
  sessionType: 'chat' | 'video';
}

const InsufficientBalanceModal: React.FC<InsufficientBalanceModalProps> = ({
  visible,
  onClose,
  onAddMoney,
  requiredAmount,
  currentBalance,
  sessionType
}) => {
  const shortfall = requiredAmount - currentBalance;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <View style={styles.header}>
            <Text style={styles.title}>Insufficient Balance</Text>
            <Text style={styles.subtitle}>
              You don't have enough balance to book this {sessionType} session
            </Text>
          </View>

          <View style={styles.balanceInfo}>
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>Required Amount:</Text>
              <Text style={styles.balanceValue}>₹{requiredAmount}</Text>
            </View>
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>Current Balance:</Text>
              <Text style={styles.balanceValue}>₹{currentBalance}</Text>
            </View>
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>Shortfall:</Text>
              <Text style={[styles.balanceValue, styles.shortfallText]}>₹{shortfall}</Text>
            </View>
          </View>

          <View style={styles.buttonContainer}>
                          <TouchableOpacity style={styles.addMoneyButton} onPress={onAddMoney}>
                <Text style={styles.addMoneyButtonText}>Add Money to Wallet</Text>
              </TouchableOpacity>
            
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    padding: 24,
    marginHorizontal: 20,
    width: '90%',
    maxWidth: 320,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    color: COLORS.textWhite,
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  subtitle: {
    color: COLORS.supportText,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  balanceInfo: {
    backgroundColor: '#140D36',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#5539CC33',
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  balanceLabel: {
    color: COLORS.labelText,
    fontSize: 14,
    fontWeight: '500',
  },
  balanceValue: {
    color: COLORS.textValue,
    fontSize: 14,
    fontWeight: '600',
  },
  shortfallText: {
    color: '#FF6B6B',
    fontWeight: '700',
  },
  buttonContainer: {
    gap: 12,
  },
  addMoneyButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addMoneyButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 16,
    fontWeight: '600',
  },

  cancelButton: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: COLORS.supportText,
    fontSize: 14,
    fontWeight: '500',
  },
});

export default InsufficientBalanceModal;
