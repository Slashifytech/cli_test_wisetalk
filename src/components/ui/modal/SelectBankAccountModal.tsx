import React, { useEffect, useState } from 'react';
import { Animated, Dimensions, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { BankDetails } from '../../../interfaces/bankDetails.interface';
import SmFilledButton from '../buttons/SmFilledButton';
import { maskAccountNumber } from '../../../utils/sanitize';

const { height } = Dimensions.get('window');

interface SelectBankAccountModalProps {
  visible: boolean;
  onClose: () => void;
  bankAccounts: BankDetails[];
  onProceed: (selectedBank: BankDetails) => void;
}

const SelectBankAccountModal = ({ 
  visible, 
  onClose, 
  bankAccounts, 
  onProceed 
}: SelectBankAccountModalProps) => {
  const [slid] = useState(new Animated.Value(height));
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      Animated.timing(slid, {
        toValue: 0,
        duration: 300,
        useNativeDriver: false,
      }).start();
      // Auto-select first bank account if available
      if (bankAccounts.length > 0 && !selectedBankId) {
        setSelectedBankId(bankAccounts[0].userBankDetailsId);
      }
    } else {
      Animated.timing(slid, {
        toValue: height,
        duration: 300,
        useNativeDriver: false,
      }).start();
      // Reset selection when modal closes
      setSelectedBankId(null);
    }
  }, [visible, bankAccounts]);

  const handleBankSelect = (bankId: string) => {
    setSelectedBankId(bankId);
  };

  const handleProceed = () => {
    if (selectedBankId) {
      const selectedBank = bankAccounts.find(bank => bank.userBankDetailsId === selectedBankId);
      if (selectedBank) {
        onProceed(selectedBank);
      }
    }
  };

  const selectedBank = bankAccounts.find(bank => bank.userBankDetailsId === selectedBankId);

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} onPress={onClose} activeOpacity={1} />
        <Animated.View style={[styles.container]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <Text style={styles.headerText}>Select Bank Account</Text>
              <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                <Text style={styles.closeButtonText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.separator} />
          
          {/* Bank Accounts List */}
          <View style={styles.bankAccountsContainer}>
            {bankAccounts.map((bank) => (
              <View key={bank.userBankDetailsId} style={styles.bankAccountItem}>
                <View style={styles.bankAccountInfo}>
                  <View style={styles.bankDetailRow}>
                    <Text style={styles.bankDetailLabel}>Bank Name :</Text>
                    <Text style={styles.bankDetailValue}>{bank.bankName}</Text>
                  </View>
                  <View style={styles.bankDetailRow}>
                    <Text style={styles.bankDetailLabel}>Customer Name :</Text>
                    <Text style={styles.bankDetailValue}>{bank.holderName}</Text>
                  </View>
                  <View style={styles.bankDetailRow}>
                    <Text style={styles.bankDetailLabel}>Account Number :</Text>
                    <Text style={styles.bankDetailValue}>{maskAccountNumber(bank.accountNumber)}</Text>
                  </View>
                  <View style={styles.bankDetailRow}>
                    <Text style={styles.bankDetailLabel}>IFSC Code :</Text>
                    <Text style={styles.bankDetailValue}>{bank.ifsc}</Text>
                  </View>
                </View>
                <TouchableOpacity 
                  style={styles.radioButton}
                  onPress={() => handleBankSelect(bank.userBankDetailsId)}
                >
                  <View style={[
                    styles.radioButtonInner,
                    selectedBankId === bank.userBankDetailsId && styles.radioButtonSelected
                  ]} />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          {/* Proceed Button */}
          <View style={styles.buttonContainer}>
            <SmFilledButton 
              title="Proceed to Withdraw" 
              onPress={handleProceed}
              style={styles.proceedButton}
              textStyle={styles.proceedButtonText}
              disabled={!selectedBankId}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  container: {
    backgroundColor: '#170E3B',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 34,
    position: 'absolute',
    left: 0,
    right: 0,
    minHeight: 400,
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 10,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    width: '100%',
    position: 'relative',
  },
  headerText: {
    color: COLORS.titleWhite,
    fontSize: 20,
    fontWeight: '400',
    textAlign: 'left',
  },
  closeButton: {
    position: 'absolute',
    right: 0,
    padding: 4,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  separator: {
    height: 1,
    backgroundColor: COLORS.textValue,
    marginBottom: 24,
  },
  bankAccountsContainer: {
    flex: 1,
    marginBottom: 24,
  },
  bankAccountItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: 16,
    // borderBottomWidth: 1,
    // borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  bankAccountInfo: {
    flex: 1,
    marginRight: 16,
  },
  bankDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  bankDetailLabel: {
    color: COLORS.labelText,
    fontSize: 14,
    fontWeight: '400',
    marginRight: 8,
  },
  bankDetailValue: {
    color: COLORS.textWhite,
    fontSize: 14,
    fontWeight: '500',
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.textWhite,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  radioButtonInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: 'transparent',
  },
  radioButtonSelected: {
    backgroundColor: COLORS.buttonBackground,
  },
  buttonContainer: {
    marginTop: 'auto',
  },
  proceedButton: {
    width: '100%',
    paddingVertical: 16,
    borderRadius: 12,
  },
  proceedButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});

export default SelectBankAccountModal; 