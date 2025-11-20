# ShopInStreet

**India's Owner.com with Unified Customer Platform**

Zero-commission restaurant operating system designed for the Indian food industry.

---

## 🚀 Features

- ✅ **Phone OTP Authentication** (Indian +91 numbers)
- ✅ **Restaurant Management** (CRUD operations)
- ✅ **Menu Management** (Categories, Items, Variants, Add-ons)
- ✅ **Order Management** (Dine-in, Takeaway, Delivery)
- ✅ **POS System** ready
- ✅ **Mobile App** (React Native + Expo)

---

## 📁 Project Structure
```
shopinstreet/
├── backend/          # FastAPI Backend (Python)
└── vendor-app/       # Vendor Mobile App (React Native)
```

---

## 🛠️ Tech Stack

### Backend
- **Framework:** FastAPI (Python 3.9+)
- **Database:** PostgreSQL
- **Cache:** Redis
- **ORM:** SQLAlchemy
- **Migrations:** Alembic
- **Authentication:** JWT + OTP

### Frontend
- **Framework:** React Native + Expo
- **Language:** TypeScript
- **Navigation:** React Navigation
- **API Client:** Axios

---

## 🏃 Quick Start

### Backend Setup

1. **Prerequisites:**
   - Python 3.9+
   - Docker Desktop

2. **Install dependencies:**
```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\Activate
   pip install -r requirements.txt
```

3. **Start PostgreSQL & Redis:**
```bash
   docker-compose up -d
```

4. **Run migrations:**
```bash
   alembic upgrade head
```

5. **Start server:**
```bash
   uvicorn app.main:app --reload
```

6. **API Documentation:** http://localhost:8000/docs

---

### Frontend Setup

1. **Prerequisites:**
   - Node.js 18+
   - Expo Go app (on your phone)

2. **Install dependencies:**
```bash
   cd vendor-app
   npm install
```

3. **Start Expo:**
```bash
   npm start
```

4. **Test on phone:**
   - Open Expo Go app
   - Scan QR code

---

## 📊 API Endpoints

### Authentication
- `POST /api/v1/auth/send-otp` - Send OTP
- `POST /api/v1/auth/verify-otp` - Verify OTP & Login

### Restaurants
- `POST /api/v1/restaurants` - Create restaurant
- `GET /api/v1/restaurants/me` - Get my restaurants
- `GET /api/v1/restaurants/{id}` - Get restaurant details

### Menu
- `POST /api/v1/menu/categories` - Create category
- `POST /api/v1/menu/items` - Create menu item
- `GET /api/v1/menu/items/{restaurant_id}` - Get all items

### Orders
- `POST /api/v1/orders` - Create order
- `GET /api/v1/orders/restaurant/{id}` - Get restaurant orders
- `PUT /api/v1/orders/{id}/status` - Update order status

---

## 🗄️ Database Schema

- **users** - User accounts (phone-based)
- **restaurants** - Restaurant details
- **menu_categories** - Menu categories
- **menu_items** - Menu items with variants
- **orders** - Customer orders
- **order_items** - Order line items

---

## 🔐 Environment Variables

Create `.env` file in `backend/`:
```env
DATABASE_URL=postgresql+asyncpg://shopinstreet:password@localhost:5432/shopinstreet_dev
JWT_SECRET_KEY=your-secret-key-here
CORS_ORIGINS=http://localhost:3000,http://localhost:19006
```

---

## 👥 Team

- **Founder:** Venkata
- **Tech Lead:** Paven
- **Team:** 4 members

---

## 📄 License

Proprietary - ShopInStreet Inc.

---

## 📞 Support

For issues, contact: team@shopinstreet.com