import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect } from 'react';
import { Alert, BackHandler, Image, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage, Talk, UploadImage } from '../../src/assets/icons';
import { COLORS } from '../../src/constants/Colors';
import logger from '../../src/utils/logger';

export default function TalkToTeam() {
  const navigation = useNavigation();

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true;
    });

    return () => backHandler.remove();
  }, []);

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleCallUs = () => {
    const phoneNumber = '+91 94316 97649';
    const phoneUrl = `tel:${phoneNumber}`;
    
    Linking.canOpenURL(phoneUrl)
      .then((supported) => {
        if (supported) {
          return Linking.openURL(phoneUrl);
        } else {
          Alert.alert(
            'Unable to make call',
            'Your device does not support making phone calls.',
            [{ text: 'OK' }]
          );
        }
      })
      .catch((error) => {
        logger.error('An error occurred while trying to make the call', {
          component: 'Account.talk-to-team',
          action: 'handleCallUs',
          phoneNumber: phoneNumber,
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
        Alert.alert(
          'Call Failed',
          'Unable to initiate the call. Please try again.',
          [{ text: 'OK' }]
        );
      });
  };

  const handleRaiseTicket = () => {
    // Navigate to raise ticket page
    navigation.navigate('RaiseQuery');
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Talk to the Team</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <View style={styles.content}>
        <View style={styles.card}>
          {/* Phone Icon */}
          <View style={styles.iconContainer}>
            <Image source={Talk} style={styles.phoneIcon} />
          </View>
          
          {/* Title */}
          <Text style={styles.cardTitle}>Need help or have a question?</Text>
          
          {/* Subtitle */}
          <Text style={styles.cardSubtitle}>Monday to Saturday 9:00 am - 7:30 pm (IST )</Text>
          
          {/* Call Us Button */}
          <TouchableOpacity style={styles.callButton} onPress={handleCallUs}>
            <Text style={styles.callButtonText}>Call Us</Text>
          </TouchableOpacity>
          
          {/* Raise Ticket Section */}
          <View style={styles.ticketSection}>
            <Text style={styles.ticketTitle}>Have a Query?</Text>
            <TouchableOpacity style={styles.raiseTicketButton} onPress={handleRaiseTicket}>
              <Text style={styles.raiseTicketText}>Raise a ticket</Text>
              <Image source={UploadImage} style={styles.uploadIcon} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 18,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backButton: {
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIcon: {
    width: 12,
    height: 20,
    tintColor: COLORS.titleWhite,
  },
  headerTitle: {
    color: COLORS.titleWhite,
    fontSize: 20,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 40,
  },
  card: {
    backgroundColor: '#5539CC1A',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#5539CC80',
    paddingHorizontal: 24,
    paddingVertical: 32,
    alignItems: 'center',
  },
  iconContainer: {
    marginBottom: 24,
  },
  phoneIcon: {
    width: 48,
    height: 48,
    tintColor: '#7C6EED',
  },
  cardTitle: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 8,
  },
  cardSubtitle: {
    color: COLORS.supportText,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 20,
  },
  callButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 48,
    width: '100%',
    alignItems: 'center',
    marginBottom: 32,
  },
  callButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  ticketSection: {
    alignItems: 'center',
  },
  ticketTitle: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
  },
  raiseTicketButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  raiseTicketText: {
    color: '#7C6EED',
    fontSize: 14,
    fontWeight: '500',
  },
  uploadIcon: {
    width: 16,
    height: 16,
    marginLeft: 4,
    tintColor: '#7C6EED',
    transform: [{ rotate: '45deg' }],
  },
});
