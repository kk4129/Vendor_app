/**
 * =============================================================================
 * LoyaltySettingsTab.tsx - Settings Tab Content
 * =============================================================================
 * 
 * Location: src/screens/loyalty/tabs/LoyaltySettingsTab.tsx
 * 
 * Features:
 * - View/Edit program configuration
 * - Create new loyalty program (if none exists)
 * - Quick presets for common configurations
 * - Live preview of earning/redemption rules
 * - Enable/Disable program
 * - Danger zone with disable option
 * 
 * Fixed: Field name mismatch (loyalty_enabled vs is_enabled)
 * 
 * =============================================================================
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Services & Types - adjust path based on your structure
import { loyaltyAPI } from '../../../services/loyaltyService';
import type { LoyaltyConfig, UpdateLoyaltyConfigRequest } from '../../../types/loyalty';

// =============================================================================
// DESIGN TOKENS
// =============================================================================

const COLORS = {
  blue: '#2563eb',
  blueLight: '#eff6ff',
  green: '#22c55e',
  greenLight: '#dcfce7',
  red: '#ef4444',
  redLight: '#fee2e2',
  white: '#ffffff',
  gray50: '#f9fafb',
  gray100: '#f3f4f6',
  gray200: '#e5e7eb',
  gray300: '#d1d5db',
  gray400: '#9ca3af',
  gray500: '#6b7280',
  gray600: '#4b5563',
  gray700: '#374151',
  gray900: '#111827',
};

// =============================================================================
// TYPES
// =============================================================================

interface LoyaltySettingsTabProps {
  restaurantId: string;
  onConfigUpdate: (config: LoyaltyConfig) => void;
}

type SettingsMode = 'loading' | 'empty' | 'creating' | 'viewing' | 'editing';

interface FormData {
  programName: string;
  earningRatePoints: string;
  earningRateRupees: string;
  redemptionPoints: string;
  redemptionRupees: string;
  minRedemptionPoints: string;
  pointsExpireDays: string;
  enableExpiry: boolean;
}

// =============================================================================
// HELPER: Check if loyalty is enabled (handles both field names)
// =============================================================================

const isLoyaltyEnabled = (data: any): boolean => {
  if (!data) return false;
  // Backend returns loyalty_enabled, but some responses might use is_enabled
  return data.loyalty_enabled === true || data.is_enabled === true;
};

// =============================================================================
// HELPER: Show alert (cross-platform)
// =============================================================================

const showAlert = (title: string, message: string, buttons?: any[]) => {
  if (Platform.OS === 'web') {
    if (buttons && buttons.length > 1) {
      const confirmed = window.confirm(`${title}\n\n${message}`);
      if (confirmed && buttons[1]?.onPress) {
        buttons[1].onPress();
      }
    } else {
      window.alert(`${title}: ${message}`);
    }
  } else {
    Alert.alert(title, message, buttons);
  }
};

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_FORM: FormData = {
  programName: 'Loyalty Rewards',
  earningRatePoints: '10',
  earningRateRupees: '100',
  redemptionPoints: '100',
  redemptionRupees: '10',
  minRedemptionPoints: '50',
  pointsExpireDays: '365',
  enableExpiry: false,
};

const PRESETS = [
  {
    name: 'Standard',
    description: '10 pts per ₹100',
    data: {
      earningRatePoints: '10',
      earningRateRupees: '100',
      redemptionPoints: '100',
      redemptionRupees: '10',
    },
  },
  {
    name: 'Generous',
    description: '20 pts per ₹100',
    data: {
      earningRatePoints: '20',
      earningRateRupees: '100',
      redemptionPoints: '100',
      redemptionRupees: '10',
    },
  },
  {
    name: 'Premium',
    description: '5 pts, high value',
    data: {
      earningRatePoints: '5',
      earningRateRupees: '100',
      redemptionPoints: '50',
      redemptionRupees: '20',
    },
  },
];

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

// Form Field Component
const FormField: React.FC<{
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'number-pad';
  suffix?: string;
  error?: string;
  disabled?: boolean;
}> = ({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  suffix,
  error,
  disabled,
}) => (
  <View style={formStyles.field}>
    <Text style={formStyles.label}>{label}</Text>
    <View style={[
      formStyles.inputWrapper,
      error && formStyles.inputWrapperError,
      disabled && formStyles.inputWrapperDisabled,
    ]}>
      <TextInput
        style={formStyles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.gray400}
        keyboardType={keyboardType}
        editable={!disabled}
      />
      {suffix && <Text style={formStyles.suffix}>{suffix}</Text>}
    </View>
    {error && <Text style={formStyles.error}>{error}</Text>}
  </View>
);

const formStyles = StyleSheet.create({
  field: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.gray700,
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 10,
    backgroundColor: COLORS.white,
  },
  inputWrapperError: {
    borderColor: COLORS.red,
  },
  inputWrapperDisabled: {
    backgroundColor: COLORS.gray50,
  },
  input: {
    flex: 1,
    padding: 14,
    fontSize: 15,
    color: COLORS.gray900,
  },
  suffix: {
    paddingRight: 14,
    fontSize: 14,
    color: COLORS.gray500,
  },
  error: {
    fontSize: 12,
    color: COLORS.red,
    marginTop: 4,
  },
});

// Live Preview Card
const PreviewCard: React.FC<{ form: FormData }> = ({ form }) => (
  <View style={previewStyles.card}>
    <Text style={previewStyles.title}>Live Preview</Text>
    
    <View style={previewStyles.section}>
      <Text style={previewStyles.sectionTitle}>How customers earn</Text>
      <Text style={previewStyles.value}>
        Spend ₹{form.earningRateRupees || '0'} → Get {form.earningRatePoints || '0'} points
      </Text>
    </View>
    
    <View style={previewStyles.section}>
      <Text style={previewStyles.sectionTitle}>How customers redeem</Text>
      <Text style={previewStyles.value}>
        {form.redemptionPoints || '0'} points → ₹{form.redemptionRupees || '0'} off
      </Text>
    </View>
    
    <View style={previewStyles.section}>
      <Text style={previewStyles.sectionTitle}>Minimum to redeem</Text>
      <Text style={previewStyles.value}>{form.minRedemptionPoints || '0'} points</Text>
    </View>
    
    {form.enableExpiry && (
      <View style={previewStyles.section}>
        <Text style={previewStyles.sectionTitle}>Points expire after</Text>
        <Text style={previewStyles.value}>{form.pointsExpireDays || '0'} days</Text>
      </View>
    )}
  </View>
);

const previewStyles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.blueLight,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.blue,
    marginBottom: 12,
  },
  section: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 12,
    color: COLORS.gray500,
    marginBottom: 2,
  },
  value: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray900,
  },
});

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const LoyaltySettingsTab: React.FC<LoyaltySettingsTabProps> = ({
  restaurantId,
  onConfigUpdate,
}) => {
  // State
  const [mode, setMode] = useState<SettingsMode>('loading');
  const [config, setConfig] = useState<LoyaltyConfig | null>(null);
  const [form, setForm] = useState<FormData>(DEFAULT_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Load config
  const loadConfig = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setMode('loading');
    }
    
    try {
      const response = await loyaltyAPI.getConfig(restaurantId);
      const data = response.data || response;
      
      // Check if program is enabled (handle both field names)
      const isEnabled = isLoyaltyEnabled(data);
      
      if (data && isEnabled) {
        setConfig(data);
        setForm({
          programName: data.program_name || 'Loyalty Rewards',
          earningRatePoints: data.earning_rate_points?.toString() || '10',
          earningRateRupees: data.earning_rate_rupees?.toString() || '100',
          redemptionPoints: data.redemption_points?.toString() || '100',
          redemptionRupees: data.redemption_rupees?.toString() || '10',
          minRedemptionPoints: data.min_redemption_points?.toString() || '50',
          pointsExpireDays: data.points_expiry_days?.toString() || '365',
          enableExpiry: data.points_expiry_days !== null && data.points_expiry_days > 0,
        });
        setMode('viewing');
        onConfigUpdate(data);
      } else {
        setConfig(null);
        setMode('empty');
      }
    } catch (error: any) {
      console.error('Failed to load config:', error);
      if (error.response?.status === 404) {
        setConfig(null);
        setMode('empty');
      } else {
        showAlert('Error', 'Failed to load settings');
        setMode('empty');
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [restaurantId, onConfigUpdate]);

  // Initial load
  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  // Update form field
  const updateForm = (key: keyof FormData, value: string | boolean) => {
    setForm(prev => ({ ...prev, [key]: value }));
    // Clear error when user types
    if (errors[key]) {
      setErrors(prev => ({ ...prev, [key]: '' }));
    }
  };

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    
    if (!form.programName.trim()) {
      newErrors.programName = 'Program name is required';
    }
    
    const earningPoints = parseInt(form.earningRatePoints, 10);
    if (isNaN(earningPoints) || earningPoints < 1) {
      newErrors.earningRatePoints = 'Enter valid points (min 1)';
    }
    
    const earningRupees = parseInt(form.earningRateRupees, 10);
    if (isNaN(earningRupees) || earningRupees < 1) {
      newErrors.earningRateRupees = 'Enter valid amount (min ₹1)';
    }
    
    const redemptionPts = parseInt(form.redemptionPoints, 10);
    if (isNaN(redemptionPts) || redemptionPts < 1) {
      newErrors.redemptionPoints = 'Enter valid points (min 1)';
    }
    
    const redemptionRs = parseInt(form.redemptionRupees, 10);
    if (isNaN(redemptionRs) || redemptionRs < 1) {
      newErrors.redemptionRupees = 'Enter valid amount (min ₹1)';
    }
    
    const minRedeem = parseInt(form.minRedemptionPoints, 10);
    if (isNaN(minRedeem) || minRedeem < 1) {
      newErrors.minRedemptionPoints = 'Enter valid points (min 1)';
    }
    
    if (form.enableExpiry) {
      const expireDays = parseInt(form.pointsExpireDays, 10);
      if (isNaN(expireDays) || expireDays < 1) {
        newErrors.pointsExpireDays = 'Enter valid days (min 1)';
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Save config
  const handleSave = async () => {
    if (!validateForm()) return;
    
    setIsSaving(true);
    
    try {
      const payload: Partial<UpdateLoyaltyConfigRequest> = {
        program_name: form.programName.trim(),
        earning_rate_points: parseInt(form.earningRatePoints, 10),
        earning_rate_rupees: parseInt(form.earningRateRupees, 10),
        redemption_points: parseInt(form.redemptionPoints, 10),
        redemption_rupees: parseInt(form.redemptionRupees, 10),
        min_redemption_points: parseInt(form.minRedemptionPoints, 10),
      };

      // Add expiry if enabled
      if (form.enableExpiry) {
        (payload as any).points_expiry_days = parseInt(form.pointsExpireDays, 10);
      }
      
      const response = await loyaltyAPI.updateConfig(restaurantId, payload);
      
      const data = response.data || response;
      setConfig(data);
      onConfigUpdate(data);
      setMode('viewing');
      
      showAlert(
        'Success',
        config ? 'Settings updated successfully!' : 'Loyalty program created!'
      );
    } catch (error: any) {
      console.error('Failed to save config:', error);
      showAlert('Error', error.message || 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  // Disable program - Use DELETE endpoint as per API documentation
  const handleDisable = () => {
    showAlert(
      'Disable Loyalty Program',
      'This will disable the loyalty program. Existing customer points will be preserved but cannot be earned or redeemed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disable',
          style: 'destructive',
          onPress: async () => {
            try {
              // Use DELETE endpoint as per API docs
              await loyaltyAPI.disableProgram(restaurantId);
              setConfig(null);
              setMode('empty');
              setForm(DEFAULT_FORM);
              showAlert('Done', 'Loyalty program has been disabled');
            } catch (error) {
              console.error('Failed to disable:', error);
              showAlert('Error', 'Failed to disable program');
            }
          },
        },
      ]
    );
  };

  // Apply preset
  const applyPreset = (preset: typeof PRESETS[0]) => {
    setForm(prev => ({ ...prev, ...preset.data }));
  };

  // Cancel editing
  const handleCancel = () => {
    if (config) {
      // Reset form to config values
      setForm({
        programName: config.program_name || 'Loyalty Rewards',
        earningRatePoints: config.earning_rate_points?.toString() || '10',
        earningRateRupees: config.earning_rate_rupees?.toString() || '100',
        redemptionPoints: config.redemption_points?.toString() || '100',
        redemptionRupees: config.redemption_rupees?.toString() || '10',
        minRedemptionPoints: config.min_redemption_points?.toString() || '50',
        pointsExpireDays: config.points_expiry_days?.toString() || '365',
        enableExpiry: config.points_expiry_days !== null && config.points_expiry_days > 0,
      });
      setMode('viewing');
    } else {
      setForm(DEFAULT_FORM);
      setMode('empty');
    }
    setErrors({});
  };

  // ==========================================================================
  // RENDER MODES
  // ==========================================================================

  // Loading state
  if (mode === 'loading') {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.loadingText}>Loading settings...</Text>
      </View>
    );
  }

  // Empty state - No program
  if (mode === 'empty') {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.emptyContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadConfig(true)}
            colors={[COLORS.blue]}
            tintColor={COLORS.blue}
          />
        }
      >
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="gift-outline" size={48} color={COLORS.blue} />
          </View>
          <Text style={styles.emptyTitle}>No Loyalty Program</Text>
          <Text style={styles.emptySubtitle}>
            Create a loyalty program to reward your customers and increase retention
          </Text>
          <TouchableOpacity
            style={styles.createButton}
            onPress={() => setMode('creating')}
            activeOpacity={0.7}
          >
            <Ionicons name="add" size={20} color={COLORS.white} />
            <Text style={styles.createButtonText}>Create Program</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  // Creating / Editing mode
  if (mode === 'creating' || mode === 'editing') {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>
          {mode === 'creating' ? 'Create Loyalty Program' : 'Edit Settings'}
        </Text>
        
        {/* Presets */}
        <View style={styles.presetsSection}>
          <Text style={styles.presetsTitle}>Quick Presets</Text>
          <View style={styles.presetsList}>
            {PRESETS.map((preset) => (
              <TouchableOpacity
                key={preset.name}
                style={styles.presetCard}
                onPress={() => applyPreset(preset)}
                activeOpacity={0.7}
              >
                <Text style={styles.presetName}>{preset.name}</Text>
                <Text style={styles.presetDesc}>{preset.description}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        
        {/* Form */}
        <View style={styles.card}>
          <FormField
            label="Program Name"
            value={form.programName}
            onChangeText={(v) => updateForm('programName', v)}
            placeholder="e.g., Loyalty Rewards"
            error={errors.programName}
          />
          
          <Text style={styles.sectionLabel}>Earning Rules</Text>
          <Text style={styles.sectionHint}>
            How many points customers earn per rupee spent
          </Text>
          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <FormField
                label="Points Earned"
                value={form.earningRatePoints}
                onChangeText={(v) => updateForm('earningRatePoints', v)}
                placeholder="10"
                keyboardType="number-pad"
                suffix="pts"
                error={errors.earningRatePoints}
              />
            </View>
            <View style={styles.halfField}>
              <FormField
                label="Per Rupees Spent"
                value={form.earningRateRupees}
                onChangeText={(v) => updateForm('earningRateRupees', v)}
                placeholder="100"
                keyboardType="number-pad"
                suffix="₹"
                error={errors.earningRateRupees}
              />
            </View>
          </View>
          
          <Text style={styles.sectionLabel}>Redemption Rules</Text>
          <Text style={styles.sectionHint}>
            How many points needed and discount value
          </Text>
          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <FormField
                label="Points Required"
                value={form.redemptionPoints}
                onChangeText={(v) => updateForm('redemptionPoints', v)}
                placeholder="100"
                keyboardType="number-pad"
                suffix="pts"
                error={errors.redemptionPoints}
              />
            </View>
            <View style={styles.halfField}>
              <FormField
                label="Discount Value"
                value={form.redemptionRupees}
                onChangeText={(v) => updateForm('redemptionRupees', v)}
                placeholder="10"
                keyboardType="number-pad"
                suffix="₹"
                error={errors.redemptionRupees}
              />
            </View>
          </View>
          
          <FormField
            label="Minimum Points to Redeem"
            value={form.minRedemptionPoints}
            onChangeText={(v) => updateForm('minRedemptionPoints', v)}
            placeholder="50"
            keyboardType="number-pad"
            suffix="pts"
            error={errors.minRedemptionPoints}
          />
          
          <Text style={styles.sectionLabel}>Expiry Settings</Text>
          <View style={styles.toggleRow}>
            <View>
              <Text style={styles.toggleLabel}>Enable Point Expiry</Text>
              <Text style={styles.toggleSubtext}>
                Points expire after set period
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.toggle, form.enableExpiry && styles.toggleActive]}
              onPress={() => updateForm('enableExpiry', !form.enableExpiry)}
              activeOpacity={0.8}
            >
              <View style={[
                styles.toggleKnob,
                form.enableExpiry && styles.toggleKnobActive
              ]} />
            </TouchableOpacity>
          </View>
          
          {form.enableExpiry && (
            <FormField
              label="Expire After"
              value={form.pointsExpireDays}
              onChangeText={(v) => updateForm('pointsExpireDays', v)}
              placeholder="365"
              keyboardType="number-pad"
              suffix="days"
              error={errors.pointsExpireDays}
            />
          )}
        </View>
        
        {/* Preview */}
        <PreviewCard form={form} />
        
        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancel}
            disabled={isSaving}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isSaving}
            activeOpacity={0.7}
          >
            {isSaving ? (
              <ActivityIndicator color={COLORS.white} size="small" />
            ) : (
              <>
                <Ionicons name="checkmark" size={18} color={COLORS.white} />
                <Text style={styles.saveButtonText}>
                  {mode === 'creating' ? 'Create Program' : 'Save Changes'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
        
        {/* Bottom padding */}
        <View style={{ height: 40 }} />
      </ScrollView>
    );
  }

  // Viewing mode
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => loadConfig(true)}
          colors={[COLORS.blue]}
          tintColor={COLORS.blue}
        />
      }
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.pageTitle}>
            {config?.program_name || 'Loyalty Program'}
          </Text>
          <View style={styles.statusBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>Active</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.editButton}
          onPress={() => setMode('editing')}
          activeOpacity={0.7}
        >
          <Ionicons name="pencil" size={16} color={COLORS.blue} />
          <Text style={styles.editButtonText}>Edit</Text>
        </TouchableOpacity>
      </View>
      
      {/* Current Settings Display */}
      <View style={styles.card}>
        <View style={styles.settingRow}>
          <View style={[styles.settingIcon, { backgroundColor: COLORS.greenLight }]}>
            <Ionicons name="add-circle-outline" size={20} color={COLORS.green} />
          </View>
          <View style={styles.settingContent}>
            <Text style={styles.settingLabel}>Earning Rate</Text>
            <Text style={styles.settingValue}>
              {config?.earning_rate_points || 0} points per ₹{config?.earning_rate_rupees || 0} spent
            </Text>
          </View>
        </View>
        
        <View style={styles.divider} />
        
        <View style={styles.settingRow}>
          <View style={[styles.settingIcon, { backgroundColor: COLORS.blueLight }]}>
            <Ionicons name="gift-outline" size={20} color={COLORS.blue} />
          </View>
          <View style={styles.settingContent}>
            <Text style={styles.settingLabel}>Redemption Rate</Text>
            <Text style={styles.settingValue}>
              {config?.redemption_points || 0} points = ₹{config?.redemption_rupees || 0} off
            </Text>
          </View>
        </View>
        
        <View style={styles.divider} />
        
        <View style={styles.settingRow}>
          <View style={[styles.settingIcon, { backgroundColor: COLORS.blueLight }]}>
            <Ionicons name="swap-horizontal-outline" size={20} color={COLORS.blue} />
          </View>
          <View style={styles.settingContent}>
            <Text style={styles.settingLabel}>Minimum Redemption</Text>
            <Text style={styles.settingValue}>
              {config?.min_redemption_points || 0} points
            </Text>
          </View>
        </View>
        
        <View style={styles.divider} />
        
        <View style={styles.settingRow}>
          <View style={[
            styles.settingIcon,
            { backgroundColor: config?.points_expiry_days ? COLORS.blueLight : COLORS.gray100 }
          ]}>
            <Ionicons
              name="time-outline"
              size={20}
              color={config?.points_expiry_days ? COLORS.blue : COLORS.gray400}
            />
          </View>
          <View style={styles.settingContent}>
            <Text style={styles.settingLabel}>Point Expiry</Text>
            <Text style={styles.settingValue}>
              {config?.points_expiry_days
                ? `${config.points_expiry_days} days`
                : 'Never expires'}
            </Text>
          </View>
        </View>
      </View>
      
      {/* Danger Zone */}
      <View style={styles.dangerCard}>
        <Text style={styles.dangerTitle}>Danger Zone</Text>
        <Text style={styles.dangerText}>
          Disabling will stop new point earning and redemption. Existing points are preserved and can be restored.
        </Text>
        <TouchableOpacity
          style={styles.disableButton}
          onPress={handleDisable}
          activeOpacity={0.7}
        >
          <Ionicons name="power" size={16} color={COLORS.red} />
          <Text style={styles.disableButtonText}>Disable Program</Text>
        </TouchableOpacity>
      </View>
      
      {/* Bottom padding */}
      <View style={{ height: 40 }} />
    </ScrollView>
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
    padding: 24,
  },
  
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.gray500,
  },
  
  scrollContent: {
    padding: 16,
  },
  
  // Empty State
  emptyContent: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
  },
  
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gray100,
  },
  
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.blueLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.gray900,
    marginBottom: 8,
  },
  
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.gray500,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
    maxWidth: 280,
  },
  
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blue,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 10,
    gap: 8,
  },
  
  createButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  
  // Page Title
  pageTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.gray900,
    marginBottom: 16,
  },
  
  // Header Row (Viewing)
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.green,
  },
  
  statusText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.green,
  },
  
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blueLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.blue,
  },
  
  // Presets
  presetsSection: {
    marginBottom: 16,
  },
  
  presetsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray700,
    marginBottom: 10,
  },
  
  presetsList: {
    flexDirection: 'row',
    gap: 10,
  },
  
  presetCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.gray200,
  },
  
  presetName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  presetDesc: {
    fontSize: 11,
    color: COLORS.gray500,
    marginTop: 4,
  },
  
  // Card
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.gray100,
  },
  
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray700,
    marginTop: 8,
    marginBottom: 4,
  },
  
  sectionHint: {
    fontSize: 12,
    color: COLORS.gray500,
    marginBottom: 12,
  },
  
  rowFields: {
    flexDirection: 'row',
    gap: 12,
  },
  
  halfField: {
    flex: 1,
  },
  
  // Toggle
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  
  toggleLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.gray900,
  },
  
  toggleSubtext: {
    fontSize: 12,
    color: COLORS.gray500,
    marginTop: 2,
  },
  
  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.gray200,
    padding: 2,
    justifyContent: 'center',
  },
  
  toggleActive: {
    backgroundColor: COLORS.green,
  },
  
  toggleKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  
  toggleKnobActive: {
    transform: [{ translateX: 22 }],
  },
  
  // Settings Display (Viewing)
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  
  settingContent: {
    flex: 1,
  },
  
  settingLabel: {
    fontSize: 13,
    color: COLORS.gray500,
  },
  
  settingValue: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray900,
    marginTop: 2,
  },
  
  divider: {
    height: 1,
    backgroundColor: COLORS.gray100,
  },
  
  // Actions
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  
  cancelButton: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    backgroundColor: COLORS.gray100,
    alignItems: 'center',
  },
  
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.gray600,
  },
  
  saveButton: {
    flex: 1,
    flexDirection: 'row',
    padding: 14,
    borderRadius: 10,
    backgroundColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  
  saveButtonDisabled: {
    opacity: 0.7,
  },
  
  saveButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.white,
  },
  
  // Danger Zone
  dangerCard: {
    backgroundColor: COLORS.redLight,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  
  dangerTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.red,
    marginBottom: 8,
  },
  
  dangerText: {
    fontSize: 13,
    color: COLORS.gray600,
    marginBottom: 12,
    lineHeight: 18,
  },
  
  disableButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: COLORS.red,
  },
  
  disableButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.red,
  },
});

export default LoyaltySettingsTab;