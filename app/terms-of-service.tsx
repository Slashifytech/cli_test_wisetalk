import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage } from '../src/assets/icons';
import { COLORS } from '../src/constants/Colors';

const termsSections = [
  {
    title: '1. Eligibility',
    bullets: [
      'Users must be at least 14 years old.',
      'You must confirm the accuracy of information provided during registration.'
    ]
  },
  {
    title: '2. User Responsibilities',
    blocks: [
      {
        subtitle: 'As a Seeker, you agree to:',
        bullets: [
          'Respect expert time and guidance.',
          'Avoid abusive or harmful behavior.',
          'Pay for sessions before starting.'
        ]
      },
      {
        subtitle: 'As an Expert, you agree to:',
        bullets: [
          'Share truthful, personal experiences only.',
          "Avoid offering medical, legal, or financial advice if you're not licensed.",
          'Honor session bookings or communicate cancellations promptly.'
        ]
      }
    ]
  },
  {
    title: '3. Payments',
    bullets: [
      'All payments are made via secure third-party providers.',
      'WiseTalk sets its rates and may charge a platform fee.',
      'No refunds are issued after a completed session, unless due to technical or ethical violations.'
    ]
  },
  {
    title: '4. Cancellation & Rescheduling',
    bullets: [
      'Seekers can cancel or reschedule up to 72 hours in advance.',
      'Experts may cancel, but repeated no-shows may result in account suspension.'
    ]
  },
  {
    title: '5. Intellectual Property',
    description:
      'All platform content (excluding user-generated content) is owned by WiseTalk. Users are instructed not to copy, redistribute, or resell any part of the platform.'
  },
  {
    title: '6. Account Suspension or Termination',
    description:
      'WiseTalk reserves the right to suspend or terminate accounts that violate these terms, including but not limited to fraud, harassment, or content misuse.'
  },
  {
    title: '7. Limitation of Liability',
    description:
      'WiseTalk is described as a platform for connecting users and experts. WiseTalk states it is not liable for:',
    bullets: [
      'The accuracy or results of expert guidance.',
      'Missed sessions or miscommunications.',
      'Technical issues beyond their control.'
    ]
  },
  {
    title: '8. Dispute Resolution',
    bullets: [
      'Any disputes shall first be attempted to be resolved informally.',
      'If unresolved, they shall be governed under the jurisdiction of [India/UP].'
    ]
  },
  {
    title: '9. Contact Us',
    description:
      'For questions regarding these terms, please contact us at info@wisetalk.io'
  }
];

export default function TermsOfService() {
  const navigation = useNavigation();

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Terms of Services</Text>
        </TouchableOpacity>
      </View>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.introText}>
          These Terms govern your use of WiseTalk, our platform connecting users with experts through chat, audio, or video sessions.
        </Text>

        {termsSections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.blocks
              ? section.blocks.map((block) => (
                  <View key={block.subtitle} style={styles.block}>
                    <Text style={styles.subtitle}>{block.subtitle}</Text>
                    {block.bullets.map((bullet) => (
                      <View key={bullet} style={styles.bulletRow}>
                        <Text style={styles.bulletIcon}>{'\u2022'}</Text>
                        <Text style={styles.bulletText}>{bullet}</Text>
                      </View>
                    ))}
                  </View>
                ))
              : null}
            {section.description ? (
              <Text style={styles.sectionDescription}>{section.description}</Text>
            ) : null}
            {section.bullets
              ? section.bullets.map((bullet) => (
                  <View key={bullet} style={styles.bulletRow}>
                    <Text style={styles.bulletIcon}>{'\u2022'}</Text>
                    <Text style={styles.bulletText}>{bullet}</Text>
                  </View>
                ))
              : null}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16
  },
  backButton: {
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center'
  },
  backIcon: {
    width: 12,
    height: 20,
    tintColor: COLORS.titleWhite
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '500',
    color: COLORS.titleWhite
  },
  content: {
    paddingHorizontal: 24
  },
  introText: {
    color: COLORS.textValue,
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 24
  },
  section: {
    marginBottom: 24
  },
  sectionTitle: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8
  },
  sectionDescription: {
    color: '#B4ADD0',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 8
  },
  block: {
    marginBottom: 12
  },
  subtitle: {
    color: '#B4ADD0',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6
  },
  bulletIcon: {
    color: '#B4ADD0',
    marginRight: 8,
    lineHeight: 20
  },
  bulletText: {
    flex: 1,
    color: '#B4ADD0',
    fontSize: 14,
    lineHeight: 20
  }
});

