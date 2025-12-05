/**
 * API Configuration
 * Update API_BASE_URL based on your environment
 */

export const API_CONFIG = {
  BASE_URL: __DEV__
    ? 'http://10.0.0.192:8000/api/v1'  // ← Your WiFi IP
    : 'https://api.shopinstreet.com/api/v1',
  TIMEOUT: 10000,
};