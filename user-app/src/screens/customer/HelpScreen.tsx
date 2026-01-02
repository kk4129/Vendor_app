/**
 * Help & Support Screen
 * FAQs, contact options, and support resources
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, borderRadius, shadows } from '../../styles/theme';

// FAQ Data
interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_DATA: FAQItem[] = [
  {
    id: '1',
    question: 'How do I place an order?',
    answer: 'Browse restaurants in your area, select items from the menu, add them to your cart, and proceed to checkout. You can pay online or choose cash on delivery.',
  },
  {
    id: '2',
    question: 'How can I track my order?',
    answer: 'Once your order is placed, you can track it in real-time from the "My Orders" section. You\'ll receive notifications at each stage of your order.',
  },
  {
    id: '3',
    question: 'What payment methods are accepted?',
    answer: 'We accept UPI, credit/debit cards, net banking, and cash on delivery. All online payments are secure and encrypted.',
  },
  {
    id: '4',
    question: 'How do I cancel an order?',
    answer: 'You can cancel an order before the restaurant starts preparing it. Go to "My Orders", select the order, and tap "Cancel Order". Refunds are processed within 5-7 business days.',
  },
  {
    id: '5',
    question: 'What are loyalty points?',
    answer: 'Earn loyalty points with every order! Points can be redeemed for discounts on future orders. Check your points balance in your profile.',
  },
  {
    id: '6',
    question: 'How do I report an issue with my order?',
    answer: 'If you have any issues with your order, go to "My Orders", select the order, and tap "Report Issue". Our support team will assist you promptly.',
  },
  {
    id: '7',
    question: 'Can I schedule an order for later?',
    answer: 'Yes! During checkout, you can select a preferred delivery time. Scheduled orders can be placed up to 7 days in advance.',
  },
  {
    id: '8',
    question: 'How do I become a restaurant partner?',
    answer: 'Visit our website or contact our business team at partners@shopinstreet.com to learn about partnering with ShopInStreet.',
  },
];

// Contact Options
interface ContactOption {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  subtitle: string;
  action: () => void;
}

export default function HelpScreen() {
  const navigation = useNavigation();
  const [expandedFAQ, setExpandedFAQ] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredFAQs = FAQ_DATA.filter(
    (faq) =>
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCall = () => {
    Linking.openURL('tel:+911800123456');
  };

  const handleEmail = () => {
    Linking.openURL('mailto:support@shopinstreet.com?subject=Support%20Request');
  };

  const handleWhatsApp = () => {
    Linking.openURL('https://wa.me/911800123456?text=Hi,%20I%20need%20help%20with%20ShopInStreet');
  };

  const handleChat = () => {
    Alert.alert(
      'Live Chat',
      'Live chat support is available from 9 AM to 9 PM IST.',
      [{ text: 'OK' }]
    );
  };

  const CONTACT_OPTIONS: ContactOption[] = [
    {
      id: 'call',
      icon: 'call-outline',
      label: 'Call Us',
      subtitle: '1800-123-456 (Toll Free)',
      action: handleCall,
    },
    {
      id: 'email',
      icon: 'mail-outline',
      label: 'Email Support',
      subtitle: 'support@shopinstreet.com',
      action: handleEmail,
    },
    {
      id: 'whatsapp',
      icon: 'logo-whatsapp',
      label: 'WhatsApp',
      subtitle: 'Chat with us instantly',
      action: handleWhatsApp,
    },
    {
      id: 'chat',
      icon: 'chatbubbles-outline',
      label: 'Live Chat',
      subtitle: 'Available 9 AM - 9 PM',
      action: handleChat,
    },
  ];

  const toggleFAQ = (id: string) => {
    setExpandedFAQ(expandedFAQ === id ? null : id);
  };

  const handleSubmitFeedback = () => {
    Alert.prompt(
      'Send Feedback',
      'Share your thoughts, suggestions, or report issues:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Submit',
          onPress: async (feedback) => {
            if (!feedback?.trim()) {
              Alert.alert('Error', 'Please enter your feedback');
              return;
            }
            
            setIsSubmitting(true);
            // Simulate API call
            await new Promise((resolve) => setTimeout(resolve, 1000));
            setIsSubmitting(false);
            
            Alert.alert(
              'Thank You!',
              'Your feedback has been submitted. We appreciate your input!',
              [{ text: 'OK' }]
            );
          },
        },
      ],
      'plain-text'
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help & Support</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={colors.gray400} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search for help..."
            placeholderTextColor={colors.gray400}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color={colors.gray400} />
            </TouchableOpacity>
          )}
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActionsSection}>
          <Text style={styles.sectionTitle}>Contact Us</Text>
          <View style={styles.contactGrid}>
            {CONTACT_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option.id}
                style={styles.contactCard}
                onPress={option.action}
              >
                <View style={styles.contactIconContainer}>
                  <Ionicons name={option.icon} size={24} color={colors.primary} />
                </View>
                <Text style={styles.contactLabel}>{option.label}</Text>
                <Text style={styles.contactSubtitle}>{option.subtitle}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* FAQs */}
        <View style={styles.faqSection}>
          <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
          <View style={styles.faqList}>
            {filteredFAQs.length === 0 ? (
              <View style={styles.noResultsContainer}>
                <Ionicons name="search-outline" size={48} color={colors.gray300} />
                <Text style={styles.noResultsText}>
                  No results found for "{searchQuery}"
                </Text>
                <Text style={styles.noResultsSubtext}>
                  Try different keywords or contact our support team
                </Text>
              </View>
            ) : (
              filteredFAQs.map((faq, index) => (
                <TouchableOpacity
                  key={faq.id}
                  style={[
                    styles.faqItem,
                    index === filteredFAQs.length - 1 && styles.faqItemLast,
                  ]}
                  onPress={() => toggleFAQ(faq.id)}
                  activeOpacity={0.7}
                >
                  <View style={styles.faqHeader}>
                    <Text style={styles.faqQuestion}>{faq.question}</Text>
                    <Ionicons
                      name={expandedFAQ === faq.id ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color={colors.gray400}
                    />
                  </View>
                  {expandedFAQ === faq.id && (
                    <Text style={styles.faqAnswer}>{faq.answer}</Text>
                  )}
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>

        {/* Feedback Section */}
        <View style={styles.feedbackSection}>
          <View style={styles.feedbackCard}>
            <Ionicons name="chatbox-ellipses" size={32} color={colors.primary} />
            <Text style={styles.feedbackTitle}>We'd love your feedback!</Text>
            <Text style={styles.feedbackText}>
              Help us improve ShopInStreet by sharing your thoughts and suggestions.
            </Text>
            <TouchableOpacity
              style={[styles.feedbackButton, isSubmitting && styles.disabledButton]}
              onPress={handleSubmitFeedback}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Text style={styles.feedbackButtonText}>Send Feedback</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Additional Resources */}
        <View style={styles.resourcesSection}>
          <Text style={styles.sectionTitle}>Additional Resources</Text>
          <View style={styles.resourcesCard}>
            <TouchableOpacity
              style={styles.resourceItem}
              onPress={() => Linking.openURL('https://shopinstreet.com/help')}
            >
              <View style={styles.resourceItemLeft}>
                <View style={styles.resourceIconContainer}>
                  <Ionicons name="book-outline" size={20} color={colors.textSecondary} />
                </View>
                <Text style={styles.resourceLabel}>Help Center</Text>
              </View>
              <Ionicons name="open-outline" size={18} color={colors.gray400} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.resourceItem}
              onPress={() => Linking.openURL('https://shopinstreet.com/community')}
            >
              <View style={styles.resourceItemLeft}>
                <View style={styles.resourceIconContainer}>
                  <Ionicons name="people-outline" size={20} color={colors.textSecondary} />
                </View>
                <Text style={styles.resourceLabel}>Community Forum</Text>
              </View>
              <Ionicons name="open-outline" size={18} color={colors.gray400} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.resourceItem, styles.resourceItemLast]}
              onPress={() => Linking.openURL('https://status.shopinstreet.com')}
            >
              <View style={styles.resourceItemLeft}>
                <View style={styles.resourceIconContainer}>
                  <Ionicons name="pulse-outline" size={20} color={colors.textSecondary} />
                </View>
                <Text style={styles.resourceLabel}>Service Status</Text>
              </View>
              <View style={styles.statusBadge}>
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>All Systems Operational</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Support Hours */}
        <View style={styles.hoursSection}>
          <Text style={styles.hoursTitle}>Support Hours</Text>
          <Text style={styles.hoursText}>
            Phone & Live Chat: 9:00 AM - 9:00 PM IST
          </Text>
          <Text style={styles.hoursText}>
            Email: 24/7 (Response within 24 hours)
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray50,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  headerRight: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: 40,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    marginLeft: spacing.sm,
    paddingVertical: spacing.xs,
  },
  quickActionsSection: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.md,
  },
  contactGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  contactCard: {
    width: '48%',
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    ...shadows.sm,
  },
  contactIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryLight + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  contactLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  contactSubtitle: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  faqSection: {
    marginBottom: spacing.xl,
  },
  faqList: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    ...shadows.sm,
  },
  faqItem: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  faqItemLast: {
    borderBottomWidth: 0,
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  faqQuestion: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    paddingRight: spacing.sm,
  },
  faqAnswer: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 22,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.gray100,
  },
  noResultsContainer: {
    alignItems: 'center',
    padding: spacing.xl,
  },
  noResultsText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  noResultsSubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  feedbackSection: {
    marginBottom: spacing.xl,
  },
  feedbackCard: {
    backgroundColor: colors.primaryLight + '15',
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    alignItems: 'center',
  },
  feedbackTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  feedbackText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  feedbackButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    minWidth: 150,
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.7,
  },
  feedbackButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.white,
  },
  resourcesSection: {
    marginBottom: spacing.xl,
  },
  resourcesCard: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.xl,
    ...shadows.sm,
  },
  resourceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  resourceItemLast: {
    borderBottomWidth: 0,
  },
  resourceItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  resourceIconContainer: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resourceLabel: {
    fontSize: 15,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.green,
  },
  statusText: {
    fontSize: 11,
    color: colors.green,
    fontWeight: '500',
  },
  hoursSection: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  hoursTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  hoursText: {
    fontSize: 13,
    color: colors.gray400,
    marginBottom: 2,
  },
});