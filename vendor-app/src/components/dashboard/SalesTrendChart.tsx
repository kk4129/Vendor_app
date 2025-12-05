/**
 * SalesTrendChart Component
 * Line chart showing hourly sales trend
 */

import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { colors, spacing, borderRadius } from '../../styles/theme';
import type { HourlySales } from '../../types/dashboard';

interface SalesTrendChartProps {
  data: HourlySales[];
  formatCurrency: (amount: number) => string;
}

export function SalesTrendChart({ data, formatCurrency }: SalesTrendChartProps) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const chartWidth = Math.min(width - (spacing.lg * 2) - (isDesktop ? 250 : 0), 600);

  const chartLabels = data
    .filter((_, index) => index % 3 === 0)
    .map(item => item.hour.replace(':00', ''));

  const chartData = data.map(item => parseFloat(item.revenue) || 0);

  const peakIndex = chartData.indexOf(Math.max(...chartData));
  const peakHour = data[peakIndex]?.hour || '--:--';
  const peakRevenue = chartData[peakIndex] || 0;

  // Empty state
  if (chartData.length === 0 || chartData.every(v => v === 0)) {
    return (
      <View style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.title}>📈 Sales Trend</Text>
          <Text style={styles.subtitle}>Today's hourly revenue</Text>
        </View>
        <View style={styles.empty}>
          <Ionicons name="analytics-outline" size={40} color={colors.blackLighter} />
          <Text style={styles.emptyText}>No sales data yet today</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>📈 Sales Trend</Text>
          <Text style={styles.subtitle}>Today's hourly revenue</Text>
        </View>
        <View style={styles.peakBadge}>
          <Text style={styles.peakLabel}>Peak</Text>
          <Text style={styles.peakValue}>{peakHour}</Text>
        </View>
      </View>

      <LineChart
        data={{
          labels: chartLabels,
          datasets: [{
            data: chartData.length > 0 ? chartData : [0],
            color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`,
            strokeWidth: 2,
          }],
        }}
        width={chartWidth}
        height={180}
        yAxisLabel="₹"
        yAxisSuffix=""
        yAxisInterval={1}
        chartConfig={{
          backgroundColor: '#ffffff',
          backgroundGradientFrom: '#ffffff',
          backgroundGradientTo: '#ffffff',
          decimalPlaces: 0,
          color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`,
          labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity * 0.6})`,
          style: { borderRadius: 8 },
          propsForDots: { r: '4', strokeWidth: '2', stroke: '#10B981' },
          propsForBackgroundLines: { strokeDasharray: '', stroke: '#E5E7EB', strokeWidth: 1 },
        }}
        bezier
        style={{ marginTop: spacing.md, borderRadius: 8 }}
        withInnerLines={true}
        withOuterLines={false}
        withVerticalLines={false}
        withHorizontalLines={true}
        fromZero={true}
      />

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Peak: {peakHour} ({formatCurrency(peakRevenue)})
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.black,
  },
  subtitle: {
    fontSize: 12,
    color: colors.blackLight,
    marginTop: 2,
  },
  peakBadge: {
    backgroundColor: '#10B98120',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
  },
  peakLabel: {
    fontSize: 10,
    color: '#10B981',
    fontWeight: '600',
  },
  peakValue: {
    fontSize: 14,
    color: '#10B981',
    fontWeight: 'bold',
  },
  footer: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.blackLighter,
  },
  footerText: {
    fontSize: 12,
    color: colors.blackLight,
    textAlign: 'center',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  emptyText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.blackLight,
  },
});