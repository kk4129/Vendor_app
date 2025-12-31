/**
 * Responsive utilities for handling different screen sizes
 */
import { Dimensions, PixelRatio } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Breakpoints
export const BREAKPOINTS = {
  small: 480,
  medium: 768,
  large: 1024,
  xlarge: 1440,
};

// Responsive width calculation
export const wp = (percentage: number): number => {
  return (SCREEN_WIDTH * percentage) / 100;
};

// Responsive height calculation
export const hp = (percentage: number): number => {
  return (SCREEN_HEIGHT * percentage) / 100;
};

// Responsive font size
export const rf = (size: number): number => {
  const scale = SCREEN_WIDTH / 375; // Base width (iPhone X)
  const newSize = size * scale;
  return Math.round(PixelRatio.roundToNearestPixel(newSize));
};

// Check screen size
export const isSmallScreen = (): boolean => SCREEN_WIDTH < BREAKPOINTS.small;
export const isMediumScreen = (): boolean => 
  SCREEN_WIDTH >= BREAKPOINTS.small && SCREEN_WIDTH < BREAKPOINTS.medium;
export const isLargeScreen = (): boolean => 
  SCREEN_WIDTH >= BREAKPOINTS.medium && SCREEN_WIDTH < BREAKPOINTS.large;
export const isXLargeScreen = (): boolean => SCREEN_WIDTH >= BREAKPOINTS.large;

// Get current screen category
export const getScreenSize = (): 'small' | 'medium' | 'large' | 'xlarge' => {
  if (SCREEN_WIDTH < BREAKPOINTS.small) return 'small';
  if (SCREEN_WIDTH < BREAKPOINTS.medium) return 'medium';
  if (SCREEN_WIDTH < BREAKPOINTS.large) return 'large';
  return 'xlarge';
};

// Responsive spacing
export const getResponsiveSpacing = (base: number): number => {
  const scale = SCREEN_WIDTH / 375;
  return Math.round(base * scale);
};

export { SCREEN_WIDTH, SCREEN_HEIGHT };




