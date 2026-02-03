import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useState } from 'react';
import { BackHandler, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage } from '../../src/assets/icons';
import { COLORS } from '../../src/constants/Colors';

interface FAQItem {
  id: number;
  question: string;
  answer: string;
}

interface AccordionItemProps {
  item: FAQItem;
  isExpanded: boolean;
  onToggle: () => void;
}

const AccordionItem: React.FC<AccordionItemProps> = ({ item, isExpanded, onToggle }) => (
  <View style={styles.accordionCard}>
    <TouchableOpacity style={styles.accordionHeader} onPress={onToggle}>
      <Text style={styles.questionNumber}>{item.id}.</Text>
      <Text style={styles.questionText}>{item.question}</Text>
      <Icon 
        name={isExpanded ? "chevron-up" : "chevron-down"} 
        size={20} 
        color={COLORS.supportText}
        style={styles.chevronIcon}
      />
    </TouchableOpacity>
    
    {isExpanded && (
      <View style={styles.accordionContent}>
        <Text style={styles.answerText}>{item.answer}</Text>
      </View>
    )}
  </View>
);

export default function FAQ() {
  const navigation = useNavigation();
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());

  const faqData: FAQItem[] = [
    {
      id: 1,
      question: "What is WiseTalk?",
      answer: "WiseTalk is a platform where you can connect with real-world experts for 1:1 video calls or for career guidance. Whether you're confused about your career, need resume help, or just want to talk to someone who's already doing what you want to do in your career, WiseTalk is here for you."
    },
    {
      id: 2,
      question: "Who are the experts on WiseTalk?",
      answer: "Our experts include working professionals from different industries and companies, who have real-world experience aiming for. Every expert is verified and onboarded carefully to ensure quality and guidance you can trust."
    },
    {
      id: 3,
      question: "Can I become an expert too?",
      answer: "Yes! If you have experience and want to guide others, you can join as an expert and fill the form. After a quick review, you can start helping others and start earning at your free time."
    },
    {
      id: 4,
      question: "How do I know if the expert is genuine?",
      answer: "We verify all experts through LinkedIn, experience documents, and a short onboarding interview. You'll also be able to see reviews from other students and ratings before booking."
    },
    {
      id: 5,
      question: "What happens if I'm not satisfied with a session?",
      answer: "No worries. We've got a 100% satisfaction guarantee. If you're not happy with a session, raise a ticket and we'll either reschedule or refund you."
    },
    {
      id: 6,
      question: "Why do I need to complete 100% of my profile before setting my pricing?",
      answer: "Completing your profile builds trust with seekers. It gives them confidence in your expertise and ensures you have higher chances of getting booked."
    },
    {
      id: 7,
      question: "Why do I need to complete 100% of my profile before setting my pricing?",
      answer: "Completing your profile builds trust with seekers. It gives them confidence in your expertise and ensures you have higher chances of getting booked."
    },
    {
      id: 8,
      question: "Can seekers book a session if I haven't set my pricing and availability?",
      answer: "No. Pricing & Availability must be set after completing your profile. Only then can seekers book a chat or video session with you."
    },
    {
      id: 9,
      question: "Can I book multiple sessions with the same expert?",
      answer: "Absolutely! You can book as many sessions as you need with your preferred expert."
    },
    {
      id: 10,
      question: "What happens if an expert doesn't show up?",
      answer: "If your expert misses the session, you'll be eligible for a refund or rescheduling."
    },
    {
      id: 11,
      question: "Does WiseTalk take a commission from experts?",
      answer: "Yes. A small platform fee is deducted from each session to maintain and improve services."
    },
    {
      id: 12,
      question: "Will I receive an invoice for my payment?",
      answer: "Yes. Once payment is successful, an invoice is automatically sent to your registered email."
    }
  ];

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

  const toggleAccordion = (id: number) => {
    const newExpandedItems = new Set(expandedItems);
    if (newExpandedItems.has(id)) {
      newExpandedItems.delete(id);
    } else {
      newExpandedItems.add(id);
    }
    setExpandedItems(newExpandedItems);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
            <Image source={BackImage} style={styles.backIcon} />
            <Text style={styles.headerTitle}>FAQs</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {faqData.map((item) => (
          <AccordionItem
            key={item.id}
            item={item}
            isExpanded={expandedItems.has(item.id)}
            onToggle={() => toggleAccordion(item.id)}
          />
        ))}
      </ScrollView>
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
    marginTop: 5,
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
    letterSpacing: 0.5
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 10,
    marginBottom: 20
  },
  accordionCard: {
    backgroundColor: '#130B34',
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#5539CC80',
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#685B9B80',
  },
  questionNumber: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '600',
    marginRight: 2,
    minWidth: 20,
  },
  questionText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
    lineHeight: 22,
  },
  chevronIcon: {
    marginLeft: 8,
  },
  accordionContent: {
    paddingHorizontal: 14,
    paddingVertical: 16,
    paddingTop: 10,
  },
  answerText: {
    color: COLORS.supportText,
    fontSize: 14,
    lineHeight: 20,
  },
});
