/**
 * Theme Configuration
 * X-style minimalist design: White, Black, Blue
 */

export const colors = {
  // Primary colors
  white: '#FFFFFF',
  black: '#000000',
  blue: '#1DA1F2',
  
  // Semantic colors (using primary palette)
  background: '#FFFFFF',
  text: '#000000',
  primary: '#1DA1F2',
  border: '#000000',
  
  // Transparency variants
  blackLight: 'rgba(0, 0, 0, 0.6)',
  blackLighter: 'rgba(0, 0, 0, 0.3)',
  blueLight: 'rgba(29, 161, 242, 0.1)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const typography = {
  h1: {
    fontSize: 32,
    fontWeight: 'bold' as const,
    color: colors.black,
  },
  h2: {
    fontSize: 24,
    fontWeight: 'bold' as const,
    color: colors.black,
  },
  h3: {
    fontSize: 20,
    fontWeight: '600' as const,
    color: colors.black,
  },
  body: {
    fontSize: 16,
    fontWeight: 'normal' as const,
    color: colors.black,
  },
  caption: {
    fontSize: 14,
    fontWeight: 'normal' as const,
    color: colors.blackLight,
  },
  button: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: colors.white,
  },
} as const;

export const borderRadius = {
  sm: 4,
  md: 8,
  lg: 16,
  round: 24,
  circle: 999,
} as const;

export const shadows = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  sm: {
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
} as const;