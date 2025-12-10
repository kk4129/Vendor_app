/**
 * =============================================================================
 * LoyaltySettingsScreen.tsx - FIXED VERSION 2
 * =============================================================================
 * 
 * FIXES:
 * - Section cards properly contain all their content
 * - Inline inputs work correctly with proper layout
 * - Toggle uses brand blue color
 * - Save button is properly styled
 * - All inputs have visible borders
 * 
 * =============================================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Alert,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { loyaltyAPI } from '../../services/loyaltyService';
import type { LoyaltyConfig, UpdateLoyaltyConfigRequest } from '../../types/loyalty';

// =============================================================================
// CONSTANTS
// =============================================================================

const COLORS = {
  primary: '#1a73e8',
  primaryDark: '#1557b0',
  primaryLight: '#e8f0fe',
  success: '#22c55e',
  successLight: '#dcfce7',
  warning: '#f59e0b',
  warningLight: '#fef3c7',
  error: '#ef4444',
  errorLight: '#fee2e2',
  gray50: '#f9fafb',
  gray100: '#f3f4f6',
  gray200: '#e5e7eb',
  gray300: '#d1d5db',
  gray400: '#9ca3af',
  gray500: '#6b7280',
  gray600: '#4b5563',
  gray700: '#374151',
  gray900: '#111827',
  white: '#ffffff',
};

// =============================================================================
// TYPES
// =============================================================================

export interface LoyaltySettingsScreenProps {
  restaurantId: string;
  onBack?: () => void;
  onSaved?: () => void;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltySettingsScreen: React.FC<LoyaltySettingsScreenProps> = ({
  restaurantId,
  onBack,
  onSaved,
}) => {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  
  // Form state
  const [isEnabled, setIsEnabled] = useState(false);
  const [programName, setProgramName] = useState('');
  const [earnRupees, setEarnRupees] = useState('100');
  const [earnPoints, setEarnPoints] = useState('10');
  const [redeemPoints, setRedeemPoints] = useState('100');
  const [redeemRupees, setRedeemRupees] = useState('50');
  const [minPoints, setMinPoints] = useState('100');
  const [maxPercent, setMaxPercent] = useState('50');
  const [expiryDays, setExpiryDays] = useState('');
  
  // Original values for comparison
  const [original, setOriginal] = useState<LoyaltyConfig | null>(null);
  
  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Check for changes
  const hasChanges = useMemo(() => {
    if (!original) return false;
    return (
      isEnabled !== original.loyalty_enabled ||
      programName !== (original.program_name || '') ||
      earnRupees !== String(original.earning_rate_rupees) ||
      earnPoints !== String(original.earning_rate_points) ||
      redeemPoints !== String(original.redemption_points) ||
      redeemRupees !== String(original.redemption_rupees) ||
      minPoints !== String(original.min_redemption_points) ||
      maxPercent !== String(original.max_redemption_percent) ||
      expiryDays !== (original.points_expiry_days ? String(original.points_expiry_days) : '')
    );
  }, [isEnabled, programName, earnRupees, earnPoints, redeemPoints, redeemRupees, minPoints, maxPercent, expiryDays, original]);

  // Load config
  useEffect(() => {
    loadConfig();
  }, [restaurantId]);

  const loadConfig = async () => {
    if (!restaurantId) return;
    
    setIsLoading(true);
    try {
      const response = await loyaltyAPI.getConfig(restaurantId);
      const config = response.data;
      
      setOriginal(config);
      setIsEnabled(config.loyalty_enabled || false);
      setProgramName(config.program_name || '');
      setEarnRupees(String(config.earning_rate_rupees || 100));
      setEarnPoints(String(config.earning_rate_points || 10));
      setRedeemPoints(String(config.redemption_points || 100));
      setRedeemRupees(String(config.redemption_rupees || 50));
      setMinPoints(String(config.min_redemption_points || 100));
      setMaxPercent(String(config.max_redemption_percent || 50));
      setExpiryDays(config.points_expiry_days ? String(config.points_expiry_days) : '');
    } catch (err: any) {
      setError(err.message || 'Failed to load settings');
    } finally {
      setIsLoading(false);
    }
  };

  // Save config
  const handleSave = async () => {
    if (!hasChanges || isSaving) return;
    
    setIsSaving(true);
    setError(null);
    setSuccess(false);
    
    try {
      const data: UpdateLoyaltyConfigRequest = {
        loyalty_enabled: isEnabled,
        program_name: programName || undefined,
        earning_rate_rupees: parseInt(earnRupees) || 100,
        earning_rate_points: parseInt(earnPoints) || 10,
        redemption_points: parseInt(redeemPoints) || 100,
        redemption_rupees: parseInt(redeemRupees) || 50,
        min_redemption_points: parseInt(minPoints) || 100,
        max_redemption_percent: parseInt(maxPercent) || 50,
        points_expiry_days: expiryDays ? parseInt(expiryDays) : null,
      };
      
      const response = await loyaltyAPI.updateConfig(restaurantId, data);
      setOriginal(response.data);
      setSuccess(true);
      onSaved?.();
      
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to save');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle back
  const handleBack = () => {
    if (hasChanges) {
      if (Platform.OS === 'web') {
        if (window.confirm('You have unsaved changes. Leave anyway?')) {
          onBack?.();
        }
      } else {
        Alert.alert('Unsaved Changes', 'You have unsaved changes. Leave anyway?', [
          { text: 'Stay', style: 'cancel' },
          { text: 'Leave', style: 'destructive', onPress: onBack },
        ]);
      }
    } else {
      onBack?.();
    }
  };

  // Loading
  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading settings...</Text>
      </View>
    );
  }

  // Preview calculations
  const previewEarnPts = parseInt(earnPoints) || 10;
  const previewEarnRs = parseInt(earnRupees) || 100;
  const previewRedeemPts = parseInt(redeemPoints) || 100;
  const previewRedeemRs = parseInt(redeemRupees) || 50;
  const exampleOrder = 1000;
  const exampleEarned = Math.floor((exampleOrder / previewEarnRs) * previewEarnPts);
  const exampleDiscount = Math.floor((exampleEarned / previewRedeemPts) * previewRedeemRs);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.gray900} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Loyalty Settings</Text>
        {hasChanges && (
          <View style={styles.unsavedBadge}>
            <Text style={styles.unsavedText}>Unsaved</Text>
          </View>
        )}
      </View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          isDesktop && styles.scrollContentDesktop,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Error Banner */}
        {error && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={20} color={COLORS.error} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => setError(null)}>
              <Ionicons name="close" size={20} color={COLORS.error} />
            </TouchableOpacity>
          </View>
        )}

        {/* Success Banner */}
        {success && (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
            <Text style={styles.successText}>Settings saved successfully!</Text>
          </View>
        )}

        {/* ============================================ */}
        {/* SECTION: Program Status */}
        {/* ============================================ */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconBox, { backgroundColor: isEnabled ? COLORS.successLight : COLORS.gray100 }]}>
              <Ionicons name="power" size={20} color={isEnabled ? COLORS.success : COLORS.gray400} />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Program Status</Text>
              <Text style={styles.cardSubtitle}>Enable or disable the loyalty program</Text>
            </View>
          </View>
          
          <View style={styles.toggleRow}>
            <View style={styles.toggleInfo}>
              <Text style={styles.toggleLabel}>Loyalty Program Enabled</Text>
              <Text style={styles.toggleDesc}>When enabled, customers can earn and redeem points</Text>
            </View>
            <Switch
              value={isEnabled}
              onValueChange={setIsEnabled}
              trackColor={{ false: COLORS.gray300, true: COLORS.primaryLight }}
              thumbColor={isEnabled ? COLORS.primary : COLORS.white}
            />
          </View>
        </View>

        {/* ============================================ */}
        {/* SECTION: Program Branding */}
        {/* ============================================ */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconBox, { backgroundColor: COLORS.primaryLight }]}>
              <Ionicons name="pricetag" size={20} color={COLORS.primary} />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Program Branding</Text>
              <Text style={styles.cardSubtitle}>Customize how your program appears</Text>
            </View>
          </View>
          
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Program Name</Text>
            <TextInput
              style={styles.textInput}
              value={programName}
              onChangeText={setProgramName}
              placeholder="e.g., Paradise Rewards"
              placeholderTextColor={COLORS.gray400}
            />
            <Text style={styles.fieldHelper}>This name will be shown to customers</Text>
          </View>
        </View>

        {/* ============================================ */}
        {/* SECTION: Earning Rules */}
        {/* ============================================ */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconBox, { backgroundColor: COLORS.warningLight }]}>
              <Ionicons name="star" size={20} color={COLORS.warning} />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Earning Rules</Text>
              <Text style={styles.cardSubtitle}>Define how customers earn points</Text>
            </View>
          </View>
          
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Points Earning Rate</Text>
            <View style={styles.inlineRow}>
              <Text style={styles.inlineText}>For every</Text>
              <View style={styles.smallInputWrapper}>
                <Text style={styles.inputPrefix}>₹</Text>
                <TextInput
                  style={styles.smallInput}
                  value={earnRupees}
                  onChangeText={setEarnRupees}
                  keyboardType="numeric"
                />
              </View>
              <Text style={styles.inlineText}>spent, earn</Text>
              <View style={styles.smallInputWrapper}>
                <TextInput
                  style={styles.smallInput}
                  value={earnPoints}
                  onChangeText={setEarnPoints}
                  keyboardType="numeric"
                />
              </View>
              <Text style={styles.inlineText}>pts</Text>
            </View>
            <Text style={styles.fieldHelper}>How many points customers earn per purchase</Text>
          </View>
        </View>

        {/* ============================================ */}
        {/* SECTION: Redemption Rules */}
        {/* ============================================ */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconBox, { backgroundColor: COLORS.successLight }]}>
              <Ionicons name="gift" size={20} color={COLORS.success} />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Redemption Rules</Text>
              <Text style={styles.cardSubtitle}>Define how customers redeem points</Text>
            </View>
          </View>
          
          {/* Redemption Rate */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Points Redemption Rate</Text>
            <View style={styles.inlineRow}>
              <View style={styles.smallInputWrapper}>
                <TextInput
                  style={styles.smallInput}
                  value={redeemPoints}
                  onChangeText={setRedeemPoints}
                  keyboardType="numeric"
                />
              </View>
              <Text style={styles.inlineText}>pts</Text>
              <Text style={styles.inlineText}>=</Text>
              <View style={styles.smallInputWrapper}>
                <Text style={styles.inputPrefix}>₹</Text>
                <TextInput
                  style={styles.smallInput}
                  value={redeemRupees}
                  onChangeText={setRedeemRupees}
                  keyboardType="numeric"
                />
              </View>
              <Text style={styles.inlineText}>off</Text>
            </View>
            <Text style={styles.fieldHelper}>Value of points when redeemed</Text>
          </View>

          {/* Minimum Points */}
          <View style={[styles.fieldGroup, { marginTop: 20 }]}>
            <Text style={styles.fieldLabel}>Minimum Points to Redeem</Text>
            <View style={styles.inputWithSuffix}>
              <TextInput
                style={styles.textInputWithSuffix}
                value={minPoints}
                onChangeText={setMinPoints}
                keyboardType="numeric"
              />
              <Text style={styles.inputSuffix}>pts</Text>
            </View>
            <Text style={styles.fieldHelper}>Customers need at least this many points to redeem</Text>
          </View>

          {/* Maximum Discount */}
          <View style={[styles.fieldGroup, { marginTop: 20 }]}>
            <Text style={styles.fieldLabel}>Maximum Discount per Order</Text>
            <View style={styles.inputWithSuffix}>
              <TextInput
                style={styles.textInputWithSuffix}
                value={maxPercent}
                onChangeText={setMaxPercent}
                keyboardType="numeric"
              />
              <Text style={styles.inputSuffix}>%</Text>
            </View>
            <Text style={styles.fieldHelper}>Maximum % of order that can be paid with points</Text>
          </View>
        </View>

        {/* ============================================ */}
        {/* SECTION: Points Expiry */}
        {/* ============================================ */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconBox, { backgroundColor: COLORS.errorLight }]}>
              <Ionicons name="time" size={20} color={COLORS.error} />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Points Expiry</Text>
              <Text style={styles.cardSubtitle}>When should unused points expire?</Text>
            </View>
          </View>
          
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Points Expire After</Text>
            <View style={styles.inputWithSuffix}>
              <TextInput
                style={styles.textInputWithSuffix}
                value={expiryDays}
                onChangeText={setExpiryDays}
                keyboardType="numeric"
                placeholder="No expiry"
                placeholderTextColor={COLORS.gray400}
              />
              <Text style={styles.inputSuffix}>days</Text>
            </View>
            <Text style={styles.fieldHelper}>Leave empty for points that never expire (recommended)</Text>
          </View>
        </View>

        {/* ============================================ */}
        {/* PREVIEW CARD */}
        {/* ============================================ */}
        <View style={styles.previewCard}>
          <View style={styles.previewHeader}>
            <Ionicons name="eye" size={20} color={COLORS.primary} />
            <Text style={styles.previewTitle}>Live Preview</Text>
          </View>
          
          <View style={styles.previewBox}>
            {/* Earn Preview */}
            <View style={styles.previewRow}>
              <View style={styles.previewCol}>
                <Text style={styles.previewLabel}>Customer spends</Text>
                <Text style={styles.previewValue}>₹{previewEarnRs}</Text>
              </View>
              <Ionicons name="arrow-forward" size={20} color={COLORS.gray300} style={styles.previewArrow} />
              <View style={styles.previewCol}>
                <Text style={styles.previewLabel}>Earns</Text>
                <Text style={[styles.previewValue, { color: COLORS.success }]}>{previewEarnPts} pts</Text>
              </View>
            </View>

            <View style={styles.previewDivider} />

            {/* Redeem Preview */}
            <View style={styles.previewRow}>
              <View style={styles.previewCol}>
                <Text style={styles.previewLabel}>Customer redeems</Text>
                <Text style={styles.previewValue}>{previewRedeemPts} pts</Text>
              </View>
              <Ionicons name="arrow-forward" size={20} color={COLORS.gray300} style={styles.previewArrow} />
              <View style={styles.previewCol}>
                <Text style={styles.previewLabel}>Gets</Text>
                <Text style={[styles.previewValue, { color: COLORS.primary }]}>₹{previewRedeemRs} off</Text>
              </View>
            </View>

            {/* Example */}
            <View style={styles.exampleRow}>
              <Ionicons name="information-circle" size={16} color={COLORS.gray500} />
              <Text style={styles.exampleText}>
                Example: ₹{exampleOrder} order = {exampleEarned} pts = ₹{exampleDiscount} potential discount
              </Text>
            </View>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Save Button */}
      <View style={styles.saveContainer}>
        <TouchableOpacity
          style={[
            styles.saveButton,
            !hasChanges && styles.saveButtonDisabled,
          ]}
          onPress={handleSave}
          disabled={!hasChanges || isSaving}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <>
              <Ionicons 
                name={hasChanges ? "save" : "checkmark-circle"} 
                size={20} 
                color={hasChanges ? COLORS.white : COLORS.gray400} 
              />
              <Text style={[styles.saveButtonText, !hasChanges && styles.saveButtonTextDisabled]}>
                {hasChanges ? 'Save Changes' : 'No Changes'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.gray50,
  },
  
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  loadingText: {
    marginTop: 12,
    color: COLORS.gray500,
  },
  
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray200,
  },
  
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.gray900,
    marginLeft: 8,
  },
  
  unsavedBadge: {
    backgroundColor: COLORS.warningLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  
  unsavedText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.warning,
  },
  
  // Scroll
  scrollView: {
    flex: 1,
  },
  
  scrollContent: {
    padding: 16,
  },
  
  scrollContentDesktop: {
    maxWidth: 700,
    alignSelf: 'center',
    width: '100%',
  },
  
  // Banners
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.errorLight,
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    gap: 10,
  },
  
  errorText: {
    flex: 1,
    color: COLORS.error,
    fontSize: 14,
  },
  
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.successLight,
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    gap: 10,
  },
  
  successText: {
    flex: 1,
    color: COLORS.success,
    fontSize: 14,
    fontWeight: '500',
  },
  
  // Card
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.gray200,
  },
  
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
  },
  
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  cardHeaderText: {
    flex: 1,
    marginLeft: 14,
  },
  
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  cardSubtitle: {
    fontSize: 13,
    color: COLORS.gray500,
    marginTop: 2,
  },
  
  // Toggle Row
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  
  toggleInfo: {
    flex: 1,
    marginRight: 16,
  },
  
  toggleLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.gray900,
  },
  
  toggleDesc: {
    fontSize: 13,
    color: COLORS.gray500,
    marginTop: 2,
  },
  
  // Field Group
  fieldGroup: {
    // Container for label + input + helper
  },
  
  fieldLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray700,
    marginBottom: 8,
  },
  
  fieldHelper: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 6,
  },
  
  // Text Input
  textInput: {
    backgroundColor: COLORS.gray50,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.gray900,
  },
  
  // Input with suffix
  inputWithSuffix: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gray50,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 10,
    paddingRight: 14,
  },
  
  textInputWithSuffix: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.gray900,
  },
  
  inputSuffix: {
    fontSize: 14,
    color: COLORS.gray500,
    fontWeight: '500',
  },
  
  // Inline Row
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  
  inlineText: {
    fontSize: 14,
    color: COLORS.gray600,
  },
  
  smallInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gray50,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 8,
    paddingHorizontal: 10,
    minWidth: 70,
    height: 44,
  },
  
  smallInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray900,
    textAlign: 'center',
    minWidth: 40,
  },
  
  inputPrefix: {
    fontSize: 14,
    color: COLORS.gray500,
    marginRight: 2,
  },
  
  // Preview Card
  previewCard: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  
  previewTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.primary,
  },
  
  previewBox: {
    backgroundColor: COLORS.white,
    borderRadius: 10,
    padding: 16,
  },
  
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  
  previewCol: {
    flex: 1,
  },
  
  previewArrow: {
    marginHorizontal: 12,
  },
  
  previewLabel: {
    fontSize: 12,
    color: COLORS.gray500,
    marginBottom: 4,
  },
  
  previewValue: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.gray900,
  },
  
  previewDivider: {
    height: 1,
    backgroundColor: COLORS.gray200,
    marginVertical: 16,
  },
  
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gray50,
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
    gap: 8,
  },
  
  exampleText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.gray600,
  },
  
  // Save Button
  saveContainer: {
    padding: 16,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray200,
  },
  
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  
  saveButtonDisabled: {
    backgroundColor: COLORS.gray100,
  },
  
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.white,
  },
  
  saveButtonTextDisabled: {
    color: COLORS.gray400,
  },
});

// =============================================================================
// EXPORT
// =============================================================================

export default LoyaltySettingsScreen;
export { LoyaltySettingsScreen };