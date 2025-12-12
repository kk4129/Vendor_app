/**
 * TableCard Component
 * ShopInStreet Vendor App
 * 
 * File: src/screens/admin/tablemanagement/components/TableCard.tsx
 * Created: December 10, 2025
 * 
 * Displays a single table row in the table management list.
 * Supports both list view (tablet/desktop) and card view (mobile).
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  TableListItem,
  TableCardProps,
  ACTIVE_STATUS_COLORS,
} from '../types';

// ============================================
// Constants
// ============================================

const COLORS = {
  white: '#FFFFFF',
  black: '#000000',
  blue: '#1DA1F2',
  gray: '#6B7280',
  grayLight: '#E5E7EB',
  grayBg: '#F9FAFB',
  green: '#00C853',
  red: '#EF4444',
};

// ============================================
// TableCard Component
// ============================================

const TableCard: React.FC<TableCardProps> = ({
  table,
  onEdit,
  onDelete,
  onToggleStatus,
}) => {
  const { width } = useWindowDimensions();
  const isMobile = width < 640;

  // Handle toggle switch
  const handleToggle = (value: boolean) => {
    onToggleStatus(table.id, value);
  };

  // Mobile Card View
  if (isMobile) {
    return (
      <View style={styles.cardContainer}>
        <View style={styles.cardHeader}>
          {/* Table Number & Capacity */}
          <View style={styles.cardTitleRow}>
            <Text style={styles.tableNumber}>{table.number}</Text>
            <View style={styles.capacityBadge}>
              <Ionicons name="people-outline" size={14} color={COLORS.gray} />
              <Text style={styles.capacityText}>{table.capacity}</Text>
            </View>
          </View>
          
          {/* Status Toggle */}
          <View style={styles.toggleContainer}>
            <Text style={[
              styles.statusText,
              { color: table.is_active ? COLORS.green : COLORS.gray }
            ]}>
              {table.is_active ? 'Active' : 'Inactive'}
            </Text>
            <Switch
              value={table.is_active}
              onValueChange={handleToggle}
              trackColor={{ false: COLORS.grayLight, true: '#B2DFDB' }}
              thumbColor={table.is_active ? COLORS.green : COLORS.grayLight}
              ios_backgroundColor={COLORS.grayLight}
            />
          </View>
        </View>

        {/* Floor Badge */}
        <View style={styles.cardBody}>
          <View style={styles.floorBadge}>
            <Ionicons name="layers-outline" size={14} color={COLORS.gray} />
            <Text style={styles.floorText}>{table.floor}</Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => onEdit(table)}
            activeOpacity={0.7}
          >
            <Ionicons name="pencil-outline" size={18} color={COLORS.blue} />
            <Text style={styles.actionButtonText}>Edit</Text>
          </TouchableOpacity>
          
          <View style={styles.actionDivider} />
          
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => onDelete(table.id)}
            activeOpacity={0.7}
          >
            <Ionicons name="trash-outline" size={18} color={COLORS.red} />
            <Text style={[styles.actionButtonText, { color: COLORS.red }]}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Tablet/Desktop Row View
  return (
    <View style={styles.rowContainer}>
      {/* Table Number */}
      <View style={[styles.cell, styles.cellTableNumber]}>
        <Text style={styles.tableNumber}>{table.number}</Text>
      </View>

      {/* Capacity */}
      <View style={[styles.cell, styles.cellCapacity]}>
        <View style={styles.capacityRow}>
          <Text style={styles.capacityValue}>{table.capacity}</Text>
          <Ionicons name="people" size={16} color={COLORS.gray} style={styles.capacityIcon} />
        </View>
      </View>

      {/* Floor */}
      <View style={[styles.cell, styles.cellFloor]}>
        <View style={styles.floorBadge}>
          <Text style={styles.floorText}>{table.floor}</Text>
        </View>
      </View>

      {/* Status */}
      <View style={[styles.cell, styles.cellStatus]}>
        <View style={[
          styles.statusBadge,
          { backgroundColor: table.is_active ? '#E8F5E9' : '#F5F5F5' }
        ]}>
          <View style={[
            styles.statusDot,
            { backgroundColor: table.is_active ? COLORS.green : COLORS.gray }
          ]} />
          <Text style={[
            styles.statusLabel,
            { color: table.is_active ? COLORS.green : COLORS.gray }
          ]}>
            {table.is_active ? 'Active' : 'Inactive'}
          </Text>
        </View>
      </View>

      {/* Actions */}
      <View style={[styles.cell, styles.cellActions]}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => onEdit(table)}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="pencil-outline" size={20} color={COLORS.blue} />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => onDelete(table.id)}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="trash-outline" size={20} color={COLORS.red} />
        </TouchableOpacity>
        
        <Switch
          value={table.is_active}
          onValueChange={handleToggle}
          trackColor={{ false: COLORS.grayLight, true: '#B2DFDB' }}
          thumbColor={table.is_active ? COLORS.green : COLORS.grayLight}
          ios_backgroundColor={COLORS.grayLight}
          style={styles.switch}
        />
      </View>
    </View>
  );
};

// ============================================
// Styles
// ============================================

const styles = StyleSheet.create({
  // ==================
  // Mobile Card Styles
  // ==================
  cardContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayBg,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardBody: {
    padding: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  cardActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.grayBg,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 6,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.blue,
  },
  actionDivider: {
    width: 1,
    backgroundColor: COLORS.grayBg,
  },
  toggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },

  // =======================
  // Tablet/Desktop Row Styles
  // =======================
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayBg,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  cell: {
    justifyContent: 'center',
  },
  cellTableNumber: {
    flex: 1.2,
  },
  cellCapacity: {
    flex: 1,
  },
  cellFloor: {
    flex: 1.5,
  },
  cellStatus: {
    flex: 1.2,
  },
  cellActions: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },

  // ==================
  // Shared Styles
  // ==================
  tableNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.black,
  },
  capacityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.grayBg,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  capacityText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.gray,
  },
  capacityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  capacityValue: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.black,
  },
  capacityIcon: {
    marginLeft: 4,
  },
  floorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.grayBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    alignSelf: 'flex-start',
    gap: 6,
  },
  floorText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.gray,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    alignSelf: 'flex-start',
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  iconButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: COLORS.grayBg,
  },
  switch: {
    marginLeft: 8,
  },
});

export default TableCard;