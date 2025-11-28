# ShopInStreet Vendor App - Frontend Guide

## 🎨 Design Philosophy

The frontend is designed with **accessibility and user-friendliness** as top priorities, making it easy to use for people of all ages:

### Key Design Principles:
1. **Large Touch Targets**: All buttons are minimum 48x48px for easy tapping
2. **High Contrast**: Black text on white background for maximum readability
3. **Clear Typography**: Bold headings, readable body text (16px minimum)
4. **Simple Navigation**: Bottom tab bar with clear icons and labels
5. **Visual Feedback**: Active states, loading indicators, and clear status badges
6. **Error Prevention**: Confirmation dialogs for critical actions
7. **Multi-language Ready**: Structure supports Hindi, Telugu, Tamil, English

## 📱 App Structure

### Navigation
- **Bottom Tab Navigation** with 6 main sections:
  - Home (Dashboard)
  - Menu
  - POS
  - Orders
  - Stock (Inventory)
  - More (Settings)

### Core Screens

#### 1. Dashboard Screen (`DashboardScreen.tsx`)
- **Real-time metrics**: Today's sales, orders, live orders count
- **Quick actions**: Large buttons for common tasks
- **Alerts**: Low stock and expiring items warnings
- **AI suggestions**: Proactive recommendations
- **Pull-to-refresh**: Easy data refresh

#### 2. Menu Management (`MenuScreen.tsx`)
- **Category view**: Organized menu structure
- **Item cards**: Large, clear item display with images
- **Add methods**: Voice entry and manual entry options
- **Status indicators**: Veg/Non-veg badges, availability status
- **Empty states**: Helpful guidance when no items exist

#### 3. POS System (`POSScreen.tsx`)
- **Fast order entry**: Large item cards for quick selection
- **Order type selector**: Dine-in, Takeaway, Delivery
- **Cart sidebar**: Clear item list with quantity controls
- **Payment modal**: Simple payment method selection
- **Table management**: Table number input for dine-in orders

#### 4. Orders Screen (`OrdersScreen.tsx`)
- **Filter tabs**: All, Live, Today, Completed
- **Order cards**: Clear status badges and quick actions
- **Status updates**: One-tap order status changes
- **Order details**: Full order information view

#### 5. Inventory Screen (`InventoryScreen.tsx`)
- **Stock tracking**: Current stock levels and reorder points
- **Expiry alerts**: Visual warnings for expiring items
- **AI suggestions**: Wastage prevention recommendations
- **Filter options**: All, Low Stock, Expiring

#### 6. Settings Screen (`SettingsScreen.tsx`)
- **Profile management**: User and restaurant settings
- **Notifications**: Alert preferences
- **Language**: Multi-language support (coming soon)
- **Help & Support**: Access to assistance

## 🎯 User Experience Features

### Accessibility
- ✅ Large buttons (minimum 48x48px)
- ✅ High contrast colors
- ✅ Clear labels and icons
- ✅ Simple navigation structure
- ✅ Error messages in plain language
- ✅ Loading states for all async operations

### Visual Design
- **Color Scheme**: 
  - Primary: Blue (#1DA1F2)
  - Success: Green (#10B981)
  - Warning: Orange (#F59E0B)
  - Error: Red (#EF4444)
  - Text: Black on White

- **Typography**:
  - Headings: 18-24px, Bold
  - Body: 16px, Regular
  - Captions: 14px, Regular
  - Buttons: 16-18px, Semi-bold

- **Spacing**: Consistent 4px, 8px, 16px, 24px, 32px grid

### Interaction Patterns
1. **Pull-to-refresh**: Available on list screens
2. **Loading states**: Activity indicators during data fetch
3. **Empty states**: Helpful messages when no data
4. **Error handling**: User-friendly error messages
5. **Confirmation dialogs**: For critical actions (logout, delete)

## 🚀 Getting Started

### Prerequisites
```bash
npm install
```

### Run the App
```bash
npm start
```

### Key Dependencies
- `@react-navigation/native` - Navigation
- `@react-navigation/bottom-tabs` - Bottom tab bar
- `@react-navigation/native-stack` - Stack navigation
- `@expo/vector-icons` - Icons
- `react-native-safe-area-context` - Safe area handling
- `@react-native-async-storage/async-storage` - Local storage

## 📂 File Structure

```
vendor-app/
├── src/
│   ├── navigation/
│   │   ├── AppNavigator.tsx          # Main tab navigator
│   │   ├── MenuStackNavigator.tsx    # Menu stack
│   │   ├── OrdersStackNavigator.tsx  # Orders stack
│   │   └── InventoryStackNavigator.tsx # Inventory stack
│   ├── screens/
│   │   ├── DashboardScreen.tsx       # Home dashboard
│   │   ├── MenuScreen.tsx            # Menu management
│   │   ├── POSScreen.tsx             # Point of sale
│   │   ├── OrdersScreen.tsx          # Order management
│   │   ├── InventoryScreen.tsx       # Inventory tracking
│   │   ├── SettingsScreen.tsx        # Settings
│   │   └── ... (detail screens)
│   ├── services/
│   │   └── api.ts                    # API client
│   ├── styles/
│   │   ├── theme.ts                  # Theme configuration
│   │   └── common.ts                 # Common styles
│   └── types/
│       └── index.ts                  # TypeScript types
└── App.tsx                           # App entry point
```

## 🔄 API Integration

All API calls are centralized in `src/services/api.ts`:
- Authentication APIs
- Restaurant APIs
- Menu APIs
- Order APIs
- Inventory APIs (to be added)

The API client includes:
- Automatic token injection
- Error handling
- Request/response interceptors

## 🎨 Customization

### Theme
Edit `src/styles/theme.ts` to customize:
- Colors
- Typography
- Spacing
- Border radius
- Shadows

### Adding New Screens
1. Create screen component in `src/screens/`
2. Add to appropriate navigator
3. Update navigation types if needed
4. Follow existing design patterns

## 📱 Platform Considerations

### iOS
- Safe area handling for notch
- Native navigation animations
- Platform-specific icons

### Android
- Material design patterns
- Back button handling
- Status bar styling

## 🔮 Future Enhancements

1. **Voice Features**:
   - Voice menu entry (Hindi/Telugu/English)
   - Voice order taking
   - AI assistant "Mike"

2. **Offline Support**:
   - Local SQLite database for POS
   - Offline order queue
   - Sync when online

3. **Multi-language**:
   - Hindi, Telugu, Tamil support
   - Language switcher
   - RTL support

4. **Advanced Features**:
   - Table management visualization
   - Kitchen display system
   - Real-time order tracking
   - Analytics dashboard

## 🐛 Troubleshooting

### Navigation Issues
- Ensure `react-native-gesture-handler` is properly installed
- Check navigation container setup in App.tsx

### API Errors
- Verify API_BASE_URL in `src/services/api.ts`
- Check network connectivity
- Review backend CORS settings

### Build Issues
- Clear cache: `npm start -- --reset-cache`
- Reinstall dependencies: `rm -rf node_modules && npm install`

## 📞 Support

For issues or questions:
- Check the main README.md
- Review API documentation
- Contact the development team

---

**Built with ❤️ for Indian restaurants**

