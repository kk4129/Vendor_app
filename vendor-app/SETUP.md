# ShopInStreet Vendor App - Setup Guide

## 🚀 Quick Start

### 1. Install Dependencies
```bash
cd vendor-app
npm install
```

### 2. Configure API URL

**Important:** Update the API base URL in `src/config/api.ts`:

```typescript
export const API_CONFIG = {
  BASE_URL: 'http://YOUR_BACKEND_URL:8000/api/v1',
  TIMEOUT: 10000,
};
```

**For different environments:**

- **Android Emulator**: `http://10.0.2.2:8000/api/v1`
- **iOS Simulator**: `http://localhost:8000/api/v1`
- **Physical Device**: `http://YOUR_COMPUTER_IP:8000/api/v1`
  - Find your IP: `ipconfig` (Windows) or `ifconfig` (Mac/Linux)
  - Example: `http://192.168.1.100:8000/api/v1`

### 3. Start Backend Server

Make sure your FastAPI backend is running:
```bash
cd backend
uvicorn app.main:app --reload
```

### 4. Start Expo App

```bash
npm start
```

Then:
- Press `a` for Android
- Press `i` for iOS
- Scan QR code with Expo Go app (physical device)

## ✅ Features Implemented

### Fully Functional:
- ✅ **Authentication**: Phone OTP login
- ✅ **Dashboard**: Real-time metrics, quick actions
- ✅ **Menu Management**: View, add, edit menu items
- ✅ **Add Menu Item**: Complete form with variants, addons, pricing
- ✅ **POS System**: Create orders, select items, process payments
- ✅ **Orders**: View, filter, update order status
- ✅ **Inventory**: Track stock, view alerts (UI ready, backend integration pending)

### API Integration:
- ✅ All API endpoints match backend structure
- ✅ Proper error handling
- ✅ Token-based authentication
- ✅ Request/response interceptors

## 🔧 Troubleshooting

### Buttons Not Working?

1. **Check API URL**: Make sure `src/config/api.ts` has correct backend URL
2. **Check Backend**: Ensure backend server is running on port 8000
3. **Check Network**: For physical device, ensure phone and computer are on same network
4. **Check CORS**: Backend should allow requests from Expo (localhost:19006, etc.)

### Navigation Issues?

- Menu navigation uses stack navigator, so `navigation.navigate('AddItem')` should work from Menu screen
- From Dashboard, use: `navigation.navigate('Menu', { screen: 'AddItem' })`

### API Errors?

- Check browser console or backend logs
- Verify authentication token is being sent
- Check request/response format matches backend schemas

## 📱 Testing Checklist

- [ ] Login with phone number and OTP
- [ ] View dashboard with real data
- [ ] Add new menu item (all fields)
- [ ] Create order from POS
- [ ] View orders list
- [ ] Update order status
- [ ] Navigate between all screens

## 🔄 Next Steps

1. **Inventory API**: Connect inventory screen to backend
2. **Voice Entry**: Implement voice-to-text for menu items
3. **Offline Support**: Add SQLite for offline POS
4. **Image Upload**: Add image picker for menu items
5. **Real-time Updates**: WebSocket for live order updates

## 📞 Support

If you encounter issues:
1. Check backend logs
2. Check Expo console
3. Verify API endpoints match backend
4. Test API with Postman/curl first

---

**Happy Coding! 🎉**


