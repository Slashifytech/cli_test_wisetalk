import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage } from '../src/assets/icons';
import { COLORS } from '../src/constants/Colors';

const policySections = [
  {
    title: '1. Information We Collect',
    blocks: [
      {
        subtitle: 'a. Information You Provide:',
        bullets: [
          'Name, email, and contact information',
          'Profile information (for both users and experts)',
          'Payment details (processed securely via third-party services)',
          'Communication data from chats and calls'
        ]
      },
      {
        subtitle: 'b. Information We Collect Automatically:',
        bullets: [
          'Usage data (session duration, date, time, session)',
          'Cookies and similar tracking technologies'
        ]
      }
    ]
  },
  {
    title: '2. How We Use Your Information',
    bullets: [
      'Provide and improve WiseTalk services',
      'Process payments securely',
      'Connect you with experts or seekers',
      'Send notifications, updates, or support messages',
      'Prevent fraud and ensure user safety',
      'Comply with legal obligations'
    ]
  },
  {
    title: '3. Sharing Your Information',
    description:
      'We do not sell your personal information. We only share with:',
    bullets: [
      'Experts or seekers (as needed for sessions)',
      'Payment processors',
      'Legal authorities (if required)',
      'Analytics and service providers (for product improvement)'
    ]
  },
  {
    title: '4. Data Retention',
    description:
      'We keep your data as long as your account is active, and longer if required by law or for legitimate business needs.'
  },
  {
    title: '5. Your Rights',
    bullets: [
      'Access or update your personal info',
      'Request deletion of your account',
      'Opt out of marketing emails',
      'Contact us at info@wisetalk.io'
    ]
  },
  {
    title: '6. Security',
    description:
      'We implement best-practice security measures to protect your data, including encrypted connections and secure storage.'
  },
  {
    title: "7. Children's Privacy",
    description:
      'WiseTalk is not intended for users under 14. We do not knowingly collect data from children.'
  },
  {
    title: '8. Changes to this Policy',
    description:
      'We may update this policy from time to time. Changes will be notified via email or in-app notices.'
  }
];

export default function PrivacyPolicy() {
  const navigation = useNavigation();

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Privacy Policy</Text>
        </TouchableOpacity>
      </View>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.introText}>
          WiseTalk (“we”, “our”, or “us”) is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and protect your personal information when you use our platform.
        </Text>

        {policySections.map((section) => (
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

