"""
User Management API Endpoints.

Handles:
- Signup: Register new user (name, email, phone) → OTP → Verify → Account created
- Login: Existing user phone → OTP → Verify → Authenticated
- Profile: Get and update user profile
- Logout: End session

Following ShopInStreet project conventions.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Optional
from datetime import datetime, timedelta
from uuid import UUID
import random
import logging

from jose import JWTError, jwt

from app.db.session import get_db
from app.core.security import create_access_token
from app.core.config import settings
from app.models.user import User
from app.models.restaurant import Restaurant
from app.models.order import Order
from app.schemas.user import (
    # Signup
    SignupRequest,
    SignupResponse,
    VerifySignupRequest,
    # Login
    LoginRequest,
    LoginResponse,
    VerifyLoginRequest,
    # Auth Response
    AuthResponse,
    UserResponse,
    # Profile
    ProfileResponse,
    UserProfileUpdate,
    ProfileUpdateResponse,
    # Others
    LogoutResponse,
    MessageResponse,
    normalize_phone
)


# ============================================
# SECURITY - JWT TOKEN VALIDATION
# ============================================

security = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db)
) -> User:
    """
    Validate JWT token and return current authenticated user.
    
    - Extracts token from Authorization header
    - Decodes and validates JWT
    - Fetches user from database by ID
    - Checks if user is active
    
    Raises:
        401: Invalid/expired token
        403: Account deactivated
    """
    token = credentials.credentials
    
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        # Decode JWT token
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM]
        )
        user_id: str = payload.get("sub")
        
        if user_id is None:
            raise credentials_exception
            
    except JWTError as e:
        logger.error(f"JWT decode error: {e}")
        raise credentials_exception
    
    # Fetch user by ID (not phone!)
    stmt = select(User).where(User.id == UUID(user_id))
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    
    if user is None:
        raise credentials_exception
    
    # Check if account is active
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated"
        )
    
    return user

# Initialize logger
logger = logging.getLogger(__name__)

# Router configuration
router = APIRouter(
    prefix="",
    tags=["Users"],
    responses={
        401: {"description": "Unauthorized - Invalid or missing token"},
        403: {"description": "Forbidden - Not authorized"},
        404: {"description": "Not found"},
        422: {"description": "Validation error"},
        500: {"description": "Internal server error"}
    }
)


# ============================================
# OTP & PENDING SIGNUP STORAGE
# In-memory for development - Use Redis in production
# ============================================

# OTP Storage: { "+919876543210": {"otp": "123456", "expires_at": datetime, "attempts": 0, "type": "signup|login"} }
otp_store: dict = {}

# Pending Signups: { "+919876543210": {"name": "...", "email": "...", "created_at": datetime} }
pending_signups: dict = {}

# Configuration
OTP_EXPIRY_MINUTES = 5
OTP_MAX_ATTEMPTS = 3
OTP_RESEND_COOLDOWN_SECONDS = 60
PENDING_SIGNUP_EXPIRY_MINUTES = 10


# ============================================
# HELPER FUNCTIONS
# ============================================

def generate_otp() -> str:
    """Generate a 6-digit OTP."""
    return str(random.randint(100000, 999999))


def store_otp(phone: str, otp: str, otp_type: str) -> None:
    """
    Store OTP with expiration time and type.
    
    Args:
        phone: Normalized phone number
        otp: 6-digit OTP
        otp_type: 'signup' or 'login'
    """
    otp_store[phone] = {
        "otp": otp,
        "expires_at": datetime.utcnow() + timedelta(minutes=OTP_EXPIRY_MINUTES),
        "attempts": 0,
        "created_at": datetime.utcnow(),
        "type": otp_type
    }


def verify_stored_otp(phone: str, otp: str, expected_type: str) -> tuple[bool, str]:
    """
    Verify OTP against stored value.
    
    Args:
        phone: Normalized phone number
        otp: OTP to verify
        expected_type: Expected OTP type ('signup' or 'login')
    
    Returns:
        tuple: (is_valid, error_message)
    """
    if phone not in otp_store:
        return False, "OTP not found. Please request a new OTP."
    
    stored = otp_store[phone]
    
    # Check type matches
    if stored["type"] != expected_type:
        return False, f"Invalid OTP. Please use the {expected_type} flow."
    
    # Check expiration
    if datetime.utcnow() > stored["expires_at"]:
        del otp_store[phone]
        return False, "OTP has expired. Please request a new OTP."
    
    # Check attempts
    if stored["attempts"] >= OTP_MAX_ATTEMPTS:
        del otp_store[phone]
        return False, "Too many failed attempts. Please request a new OTP."
    
    # Verify OTP
    if stored["otp"] != otp:
        otp_store[phone]["attempts"] += 1
        remaining = OTP_MAX_ATTEMPTS - otp_store[phone]["attempts"]
        return False, f"Invalid OTP. {remaining} attempts remaining."
    
    # Success - clear OTP
    del otp_store[phone]
    return True, "OTP verified successfully"


def can_resend_otp(phone: str) -> tuple[bool, int]:
    """
    Check if user can request new OTP.
    
    Returns:
        tuple: (can_resend, seconds_remaining)
    """
    if phone not in otp_store:
        return True, 0
    
    stored = otp_store[phone]
    cooldown_end = stored["created_at"] + timedelta(seconds=OTP_RESEND_COOLDOWN_SECONDS)
    
    if datetime.utcnow() >= cooldown_end:
        return True, 0
    
    remaining = int((cooldown_end - datetime.utcnow()).total_seconds())
    return False, remaining


def store_pending_signup(phone: str, name: str, email: Optional[str]) -> None:
    """Store pending signup data until OTP verification."""
    pending_signups[phone] = {
        "name": name,
        "email": email,
        "created_at": datetime.utcnow()
    }


def get_pending_signup(phone: str) -> Optional[dict]:
    """Get pending signup data if not expired."""
    if phone not in pending_signups:
        return None
    
    data = pending_signups[phone]
    expiry = data["created_at"] + timedelta(minutes=PENDING_SIGNUP_EXPIRY_MINUTES)
    
    if datetime.utcnow() > expiry:
        del pending_signups[phone]
        return None
    
    return data


def clear_pending_signup(phone: str) -> None:
    """Clear pending signup data after successful registration."""
    if phone in pending_signups:
        del pending_signups[phone]


async def send_otp_sms(phone: str, otp: str, otp_type: str) -> bool:
    """
    Send OTP via SMS.
    
    Currently prints to console for development.
    TODO: Integrate Twilio/MSG91 for production.
    """
    type_label = "Registration" if otp_type == "signup" else "Login"
    
    print("\n" + "=" * 50)
    print(f"📱 {type_label} OTP for {phone}: {otp}")
    print("=" * 50 + "\n")
    
    logger.info(f"{type_label} OTP sent to {phone}: {otp}")
    
    # TODO: Production SMS integration
    # message = f"Your ShopInStreet {type_label} OTP is: {otp}. Valid for 5 minutes."
    # client.messages.create(body=message, from_=TWILIO_NUMBER, to=phone)
    
    return True


# ============================================
# SIGNUP ENDPOINTS
# ============================================

@router.post(
    "/signup",
    response_model=SignupResponse,
    status_code=status.HTTP_200_OK,
    summary="Signup - Step 1: Register & Send OTP",
    description="""
    Initiate user registration by providing details and receiving OTP.
    
    **Flow:**
    1. User provides name, phone, and optional email
    2. System validates phone is not already registered
    3. System sends OTP to phone
    4. User must call `/verify-signup` with OTP to complete registration
    
    **Validation:**
    - Phone: Indian mobile (10 digits, starts with 6/7/8/9)
    - Name: 2-255 characters, letters only
    - Email: Valid format (optional)
    
    **Rate Limiting:**
    - 60 seconds cooldown between OTP requests
    - OTP expires after 5 minutes
    """
)
async def signup(
    request: SignupRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Initiate signup: validate details, check phone availability, send OTP.
    """
    phone = request.phone  # Already normalized by validator
    
    # Check if phone already registered
    stmt = select(User).where(User.phone == phone)
    result = await db.execute(stmt)
    existing_user = result.scalar_one_or_none()
    
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Phone number already registered. Please use login instead."
        )
    
    # Check email uniqueness if provided
    if request.email:
        email_check = select(User).where(User.email == request.email)
        email_result = await db.execute(email_check)
        if email_result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email already in use by another account."
            )
    
    # Check resend cooldown
    can_resend, seconds_remaining = can_resend_otp(phone)
    if not can_resend:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {seconds_remaining} seconds before requesting new OTP."
        )
    
    # Store pending signup data
    store_pending_signup(phone, request.name, request.email)
    
    # Generate and store OTP
    otp = generate_otp()
    store_otp(phone, otp, "signup")
    
    # Send OTP
    await send_otp_sms(phone, otp, "signup")
    
    logger.info(f"Signup initiated for {phone}")
    
    return SignupResponse(
        message="OTP sent successfully. Please verify to complete registration.",
        phone=phone,
        expires_in=OTP_EXPIRY_MINUTES * 60
    )


@router.post(
    "/verify-signup",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Signup - Step 2: Verify OTP & Create Account",
    description="""
    Complete registration by verifying OTP.
    
    **Flow:**
    1. Verify OTP from `/signup` request
    2. Create user account with stored details
    3. Return JWT access token
    
    **Errors:**
    - 400: Invalid/expired OTP
    - 404: No pending signup found (expired or not initiated)
    - 409: Phone already registered (race condition)
    
    **Token:**
    - Algorithm: HS256
    - Expiration: 7 days
    """
)
async def verify_signup(
    request: VerifySignupRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Complete signup: verify OTP, create user account, return token.
    """
    phone = request.phone
    otp = request.otp
    
    # Get pending signup data
    pending_data = get_pending_signup(phone)
    if not pending_data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No pending signup found. Please start signup again."
        )
    
    # Verify OTP (must be signup type)
    is_valid, message = verify_stored_otp(phone, otp, "signup")
    
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=message
        )
    
    # Double-check phone not registered (race condition protection)
    stmt = select(User).where(User.phone == phone)
    result = await db.execute(stmt)
    if result.scalar_one_or_none():
        clear_pending_signup(phone)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Phone number already registered. Please use login instead."
        )
    
    # Create new user
    user = User(
        phone=phone,
        name=pending_data["name"],
        email=pending_data["email"],
        is_verified=True,
        is_active=True,
        loyalty_points=0,
        last_login_at=datetime.utcnow()
    )
    db.add(user)
    
    await db.commit()
    await db.refresh(user)
    
    # Clear pending signup
    clear_pending_signup(phone)
    
    # Generate JWT token
    access_token = create_access_token(
        data={"sub": str(user.id), "phone": user.phone}
    )
    
    logger.info(f"User registered successfully: {phone}")
    
    return AuthResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user)
    )


# ============================================
# LOGIN ENDPOINTS
# ============================================

@router.post(
    "/login",
    response_model=LoginResponse,
    status_code=status.HTTP_200_OK,
    summary="Login - Step 1: Request OTP",
    description="""
    Initiate login by requesting OTP for registered phone.
    
    **Flow:**
    1. User provides registered phone number
    2. System validates phone is registered and active
    3. System sends OTP to phone
    4. User must call `/verify-login` with OTP to authenticate
    
    **Errors:**
    - 404: Phone not registered
    - 403: Account deactivated
    - 429: Rate limited (60s cooldown)
    """
)
async def login(
    request: LoginRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Initiate login: validate phone exists, send OTP.
    """
    phone = request.phone  # Already normalized
    
    # Check if user exists
    stmt = select(User).where(User.phone == phone)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Phone number not registered. Please signup first."
        )
    
    # Check if account is active
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Please contact support."
        )
    
    # Check resend cooldown
    can_resend, seconds_remaining = can_resend_otp(phone)
    if not can_resend:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {seconds_remaining} seconds before requesting new OTP."
        )
    
    # Generate and store OTP
    otp = generate_otp()
    store_otp(phone, otp, "login")
    
    # Send OTP
    await send_otp_sms(phone, otp, "login")
    
    logger.info(f"Login OTP sent to {phone}")
    
    return LoginResponse(
        message="OTP sent successfully. Please verify to login.",
        phone=phone,
        expires_in=OTP_EXPIRY_MINUTES * 60
    )


@router.post(
    "/verify-login",
    response_model=AuthResponse,
    status_code=status.HTTP_200_OK,
    summary="Login - Step 2: Verify OTP & Authenticate",
    description="""
    Complete login by verifying OTP.
    
    **Flow:**
    1. Verify OTP from `/login` request
    2. Update last login timestamp
    3. Return JWT access token
    
    **Errors:**
    - 400: Invalid/expired OTP
    - 404: User not found
    - 403: Account deactivated
    
    **Token:**
    - Algorithm: HS256
    - Expiration: 7 days
    """
)
async def verify_login(
    request: VerifyLoginRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Complete login: verify OTP, authenticate user, return token.
    """
    phone = request.phone
    otp = request.otp
    
    # Verify OTP (must be login type)
    is_valid, message = verify_stored_otp(phone, otp, "login")
    
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=message
        )
    
    # Get user
    stmt = select(User).where(User.phone == phone)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found. Please signup first."
        )
    
    # Check if account is active
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Please contact support."
        )
    
    # Update user
    user.is_verified = True
    user.last_login_at = datetime.utcnow()
    
    await db.commit()
    await db.refresh(user)
    
    # Generate JWT token
    access_token = create_access_token(
        data={"sub": str(user.id), "phone": user.phone}
    )
    
    logger.info(f"User logged in: {phone}")
    
    return AuthResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user)
    )


# ============================================
# PROFILE ENDPOINTS
# ============================================

@router.get(
    "/profile",
    response_model=ProfileResponse,
    status_code=status.HTTP_200_OK,
    summary="Get User Profile",
    description="""
    Get current authenticated user's profile with stats.
    
    **Includes:**
    - User details (phone, name, email)
    - Account status (active, verified)
    - Loyalty points balance
    - Restaurant count (if owner)
    - Order count
    
    **Requires:** Bearer token authentication
    """
)
async def get_profile(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get authenticated user's profile with statistics.
    """
    # Count restaurants owned by user
    restaurants_stmt = select(func.count(Restaurant.id)).where(
        Restaurant.owner_id == current_user.id
    )
    restaurants_result = await db.execute(restaurants_stmt)
    restaurants_count = restaurants_result.scalar() or 0
    
    # Count orders placed by user
    orders_stmt = select(func.count(Order.id)).where(
        Order.customer_id == current_user.id
    )
    orders_result = await db.execute(orders_stmt)
    orders_count = orders_result.scalar() or 0
    
    return ProfileResponse(
        user=UserResponse.model_validate(current_user),
        restaurants_count=restaurants_count,
        orders_count=orders_count
    )


@router.put(
    "/profile",
    response_model=ProfileUpdateResponse,
    status_code=status.HTTP_200_OK,
    summary="Update User Profile",
    description="""
    Update authenticated user's profile.
    
    **Updatable Fields:**
    - `name`: User's full name (2-255 chars)
    - `email`: Valid email address
    
    **Note:** Phone number cannot be changed.
    
    **Requires:** Bearer token authentication
    """
)
async def update_profile(
    profile_data: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Update user profile (name, email).
    """
    update_data = profile_data.model_dump(exclude_unset=True)
    
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields to update"
        )
    
    # Check email uniqueness if being updated
    if 'email' in update_data and update_data['email']:
        email_check = select(User).where(
            User.email == update_data['email'],
            User.id != current_user.id
        )
        result = await db.execute(email_check)
        if result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email already in use by another account"
            )
    
    # Apply updates
    for field, value in update_data.items():
        setattr(current_user, field, value)
    
    await db.commit()
    await db.refresh(current_user)
    
    logger.info(f"Profile updated for user: {current_user.phone}")
    
    return ProfileUpdateResponse(
        message="Profile updated successfully",
        user=UserResponse.model_validate(current_user)
    )


@router.get(
    "/me",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Get Current User",
    description="""
    Get minimal authenticated user information.
    
    Lighter endpoint than `/profile` - no additional stats.
    
    **Requires:** Bearer token authentication
    """
)
async def get_current_user_info(
    current_user: User = Depends(get_current_user)
):
    """
    Get current user's basic information.
    """
    return UserResponse.model_validate(current_user)


# ============================================
# LOGOUT ENDPOINT
# ============================================

@router.post(
    "/logout",
    response_model=LogoutResponse,
    status_code=status.HTTP_200_OK,
    summary="Logout",
    description="""
    Logout current user.
    
    **Note:** JWT is stateless - client should discard token.
    
    **Requires:** Bearer token authentication
    """
)
async def logout(
    current_user: User = Depends(get_current_user)
):
    """
    Logout user (client should discard token).
    """
    logger.info(f"User logged out: {current_user.phone}")
    
    # TODO: Production - Add token to Redis blacklist
    
    return LogoutResponse(message="Logged out successfully")


# ============================================
# UTILITY ENDPOINTS
# ============================================

@router.post(
    "/check-phone",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Check Phone Registration",
    description="""
    Check if a phone number is already registered.
    
    **Use Case:** Frontend can show appropriate button (Login vs Signup)
    """
)
async def check_phone(
    request: LoginRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Check if phone number is registered.
    """
    phone = request.phone
    
    stmt = select(User).where(User.phone == phone)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    
    if user:
        return MessageResponse(
            message="Phone number is registered",
            success=True
        )
    else:
        return MessageResponse(
            message="Phone number is not registered",
            success=False
        )


@router.delete(
    "/account",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Delete Account",
    description="""
    Soft delete (deactivate) user account.
    
    **Effects:**
    - Sets is_active to False
    - User cannot login
    - Data preserved for restoration
    
    **Requires:** Bearer token authentication
    """
)
async def delete_account(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Soft delete user account.
    """
    # Check for active restaurants
    restaurants_stmt = select(func.count(Restaurant.id)).where(
        Restaurant.owner_id == current_user.id,
        Restaurant.is_active == True
    )
    result = await db.execute(restaurants_stmt)
    active_restaurants = result.scalar() or 0
    
    if active_restaurants > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot delete account with {active_restaurants} active restaurant(s). Please deactivate restaurants first."
        )
    
    current_user.is_active = False
    await db.commit()
    
    logger.info(f"Account deactivated: {current_user.phone}")
    
    return MessageResponse(
        message="Account deleted successfully",
        success=True
    )