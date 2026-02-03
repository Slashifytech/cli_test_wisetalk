import React, { useEffect, useState } from 'react';
import { Animated, Dimensions, Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChatImage, VideoCallImage } from '../../../assets/icons';
import { COLORS } from '../../../constants/Colors';
import SmFilledButton from '../buttons/SmFilledButton';

const { height } = Dimensions.get('window');

interface BookSessionModalProps {
  visible: boolean;
  onClose: () => void;
  onVideoBooking: () => void;
  onChatBooking: () => void;
  videoRate?: number;
  chatRate?: number;
}

const BookSessionModal = ({ 
  visible, 
  onVideoBooking, 
  onChatBooking, 
  onClose, 
  videoRate = 300, 
  chatRate = 300 
}: BookSessionModalProps) => {
  const [slid] = useState(new Animated.Value(height));

  useEffect(() => {
    if (visible) {
      Animated.timing(slid, {
        toValue: 0,
        duration: 300,
        useNativeDriver: false,
      }).start();
    } else {
      Animated.timing(slid, {
        toValue: height,
        duration: 300,
        useNativeDriver: false,
      }).start();
    }
  }, [visible]);

  const handleVideoBooking = () => {
    onClose();
    onVideoBooking();
  };

  const handleChatBooking = () => {
    onClose();
    onChatBooking();
  };

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} onPress={onClose} activeOpacity={1} />
        <Animated.View style={[styles.container]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <Text style={styles.headerText}>Select Session Type</Text>
              <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                <Text style={styles.closeButtonText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={{ marginBottom: 42 }}>
            {/* Video Call Option */}
            <View style={styles.sessionOption}>
                <View style={styles.sessionLeft}>
                    <View style={styles.iconContainer}>
                        <Image source={VideoCallImage} style={styles.sessionIcon} />
                    </View>
                    <View style={styles.priceContainer}>
                        <Text style={styles.priceText}>₹{videoRate}</Text>
                        <Text style={styles.durationText}>(per 15 mins)</Text>
                    </View>
                </View>
                <View style={styles.buttonContainer}>
                    <SmFilledButton title="Book Session" onPress={handleVideoBooking} style={{ paddingHorizontal: 14, paddingVertical: 12 }} textStyle={{ fontSize: 16, fontWeight: '400' }} />
                </View> 
            </View>

            {/* Chat Option */}
            <View style={styles.sessionOption}>
                <View style={styles.sessionLeft}>
                    <View style={styles.iconContainer}>
                        <Image source={ChatImage} style={styles.sessionIcon} />
                    </View>
                    <View style={styles.priceContainer}>
                        <Text style={styles.priceText}>₹{chatRate}</Text>
                        <Text style={styles.durationText}>(per 3 days)</Text>
                    </View>
                </View>
                <View style={styles.buttonContainer}>
                    <SmFilledButton title="Book Session" onPress={handleChatBooking} style={{ paddingHorizontal: 14, paddingVertical: 12 }} textStyle={{ fontSize: 16, fontWeight: '400' }} />
                </View>
            </View>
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
    minHeight: 280,
  },
  header: {
    alignItems: 'center',
    marginBottom: 22,
    marginTop: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.supportText,
    paddingBottom: 10,
  },
  dragIndicator: {
    width: 40,
    height: 4,
    backgroundColor: COLORS.supportText,
    borderRadius: 2,
    marginBottom: 24,
    opacity: 0.6,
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
    textAlign: 'center',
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
  sessionOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    backgroundColor: 'transparent',
  },
  sessionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },
  sessionIcon: {
    width: 32,
    height: 32,
    tintColor: COLORS.titleWhite,
  },
  priceContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },
  priceText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  durationText: {
    color: COLORS.supportText,
    fontSize: 12,
    fontWeight: '400',
    paddingTop: 3,
  },
  buttonContainer: {
    minWidth: 110,
  },
});

export default BookSessionModal; 