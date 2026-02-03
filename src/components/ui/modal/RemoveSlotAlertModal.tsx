import React from 'react';
import { Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WarningImage } from '../../../assets/icons';
import { COLORS } from '../../../constants/Colors';

interface RemoveSlotAlertModalProps {
  visible: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const RemoveSlotAlertModal: React.FC<RemoveSlotAlertModalProps> = ({
  visible,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Image source={WarningImage} style={styles.icon} />
            <Text style={styles.title}>Alert on Removing Time Slot</Text>
          </View>

          <View style={styles.content}>
            <Text style={styles.bullet}>
              <Text style={styles.bulletDot}>• </Text>
              <Text>
                Already booked sessions in your current slots will{' '}
                <Text style={styles.bold}>not be cancelled</Text> – you'll still need to attend them
                or cancel manually.
              </Text>
            </Text>
          </View>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={onConfirm}
            disabled={loading}
          >
            <Text style={styles.primaryButtonText}>
              {loading ? 'Removing...' : 'Want to Continue ?'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={onCancel}
            disabled={loading}
          >
            <Text style={styles.secondaryButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 11, 37, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: 320,
    backgroundColor: '#170E3B',
    borderRadius: 24,
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  icon: {
    width: 20,
    height: 20,
    tintColor: '#FF0000',
    marginRight: 8,
  },
  title: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  content: {
    marginBottom: 24,
  },
  bullet: {
    color: COLORS.titleWhite,
    fontSize: 14,
    lineHeight: 20,
  },
  bulletDot: {
    color: COLORS.titleWhite,
    fontWeight: '600',
  },
  bold: {
    fontWeight: '600',
  },
  primaryButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  primaryButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  secondaryButton: {
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
    paddingVertical: 4
  },
});

export default RemoveSlotAlertModal;


