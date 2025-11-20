/**
 * API Service - Handles all backend API calls
 */

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Base URL - Update this to your backend URL
const API_BASE_URL = 'http://192.168.0.23:8000/api/v1';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - Add auth token to requests
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid - logout
      await AsyncStorage.removeItem('access_token');
      await AsyncStorage.removeItem('user');
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const authAPI = {
  sendOTP: (phone: string) => 
    api.post('/auth/send-otp', { phone }),
  
  verifyOTP: (phone: string, otp: string) => 
    api.post('/auth/verify-otp', { phone, otp }),
  
  logout: () => 
    api.post('/auth/logout'),
};

// Restaurant APIs
export const restaurantAPI = {
  getMyRestaurants: () => 
    api.get('/restaurants/me'),
  
  createRestaurant: (data: any) => 
    api.post('/restaurants', data),
  
  getRestaurant: (id: string) => 
    api.get(`/restaurants/${id}`),
  
  updateRestaurant: (id: string, data: any) => 
    api.put(`/restaurants/${id}`, data),
};

// Menu APIs
export const menuAPI = {
  getCategories: (restaurantId: string) => 
    api.get(`/menu/categories/${restaurantId}`),
  
  createCategory: (data: any) => 
    api.post('/menu/categories', data),
  
  getMenuItems: (restaurantId: string) => 
    api.get(`/menu/items/${restaurantId}`),
  
  createMenuItem: (data: any) => 
    api.post('/menu/items', data),
  
  updateMenuItem: (itemId: string, data: any) => 
    api.put(`/menu/items/${itemId}`, data),
  
  deleteMenuItem: (itemId: string) => 
    api.delete(`/menu/items/${itemId}`),
};

// Order APIs
export const orderAPI = {
  createOrder: (data: any) => 
    api.post('/orders', data),
  
  getRestaurantOrders: (restaurantId: string) => 
    api.get(`/orders/restaurant/${restaurantId}`),
  
  getOrderById: (orderId: string) => 
    api.get(`/orders/${orderId}`),
  
  updateOrderStatus: (orderId: string, status: string) => 
    api.put(`/orders/${orderId}/status`, { status }),
};

export default api;