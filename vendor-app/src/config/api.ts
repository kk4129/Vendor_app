/**
 * API Configuration
 * Update API_BASE_URL based on your environment
 */

// For Android emulator, use: http://10.0.2.2:8000/api/v1
// For iOS simulator, use: http://localhost:8000/api/v1
// For physical device, use your computer's IP: http://YOUR_IP:8000/api/v1
// Example: http://192.168.1.100:8000/api/v1

export const API_CONFIG = {
  BASE_URL: __DEV__
    ? 'https://eligible-affiliation-tongue-nomination.trycloudflare.com/api/v1'  // Change this to your backend URL
    : 'https://api.shopinstreet.com/api/v1',
  TIMEOUT: 10000,
};

