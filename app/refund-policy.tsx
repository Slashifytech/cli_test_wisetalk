import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage } from '../src/assets/icons';
import { COLORS } from '../src/constants/Colors';

const refundSections = [
  {
    title: '1. Refund Eligibility',
    blocks: [
      {
        subtitle: '1.1 Session Cancelled by the Seeker',
        bullets: [
          'Full refund available when the seeker cancels at least 1 hour before the scheduled session.',
          'Cancellations made within 1 hour of the start time are not eligible for refund.'
        ]
      },
      {
        subtitle: '1.2 Session Cancelled by the Expert',
        bullets: [
          'If an expert cancels, the seeker receives a full refund or',
          'May opt to reschedule the session at no additional cost.'
        ]
      },
      {
        subtitle: '1.3 Expert No-Show',
        bullets: [
          'If the expert does not attend the booked session, the seeker receives a 100% refund.',
          'Sessions may also be rescheduled upon the seeker’s request.'
        ]
      },
      {
        subtitle: '1.4 Technical Issues',
        bullets: [
          'Refunds may be granted for platform-side technical failures that prevent the session from happening.',
          'Refunds do not apply to seeker-side connectivity, device, or network issues.'
        ]
      },
      {
        subtitle: '1.5 Chat Session (3-Day Validity)',
        bullets: [
          'Refunds are not applicable once a chat session is activated.',
          'If an expert never responds within 12 hours, refunds may be issued after internal review.'
        ]
      }
    ]
  },
  {
    title: '2. Non-Refundable Items',
    bullets: [
      'Platform service fee (20%) is non-refundable.',
      'Wallet top-ups are non-refundable but remain usable for future bookings.',
      'Payments made using promo codes or discounts may be refunded partially based on the actual paid amount.'
    ]
  },
  {
    title: '3. Refund Process',
    blocks: [
      {
        subtitle: '3.1 How to Request a Refund',
        bullets: [
          'Submit requests via the Support/Help Center inside the WiseTalk app or by emailing support@wisetalk.com.',
          'Provide booking ID, refund reason, and supporting screenshots (if applicable).'
        ]
      },
      {
        subtitle: '3.2 Review Timeline',
        bullets: ['Refund requests are reviewed within 48 hours of submission.']
      },
      {
        subtitle: '3.3 Refund Processing Time',
        bullets: [
          'UPI/Bank transfer: 3–7 business days.',
          'Wallet refunds: instant after approval.',
          'Credit/debit card or netbanking: 5–9 business days.',
          'International payments: up to 14 business days.'
        ]
      }
    ]
  },
  {
    title: '4. Expert Side Refund Rules',
    bullets: [
      'Refunds are initiated only after deducting the 20% service fee.',
      'Experts do not receive earnings if a session is refunded.',
      'Disciplinary actions may apply for misconduct, no-shows, or repeated refund cases.'
    ]
  },
  {
    title: '5. Abuse of Refund Policy',
    bullets: [
      'WiseTalk may restrict accounts with excessive refund requests, fraudulent claims, or misuse of the cancellation window.',
      'Actions can include blocking bookings, temporary suspension, or permanent account deactivation.'
    ]
  },
  {
    title: '6. Final Decision',
    bullets: [
      'WiseTalk reserves the final authority to approve or deny refund requests.',
      'Refund amounts may be modified based on individual situations.',
      'WiseTalk interprets refund eligibility in disputed cases.'
    ]
  }
];

export default function RefundPolicy() {
  const navigation = useNavigation();

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Refund Policy</Text>
        </TouchableOpacity>
      </View>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.introText}>
          We are committed to providing a smooth and trustworthy experience for both seekers and experts. This
          policy explains eligibility, timelines, and how refund requests are handled.
        </Text>

        {refundSections.map((section) => (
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


