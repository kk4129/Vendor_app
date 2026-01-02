"""
Razorpay Payment Integration Client
Handles all Razorpay API interactions.
"""

import razorpay
import hmac
import hashlib
from typing import Optional, Dict, Any

# Global client instance
_client: Optional[razorpay.Client] = None


def init_razorpay(key_id: str, key_secret: str) -> razorpay.Client:
    """
    Initialize Razorpay client with credentials.
    
    Args:
        key_id: Razorpay Key ID (rzp_test_xxx or rzp_live_xxx)
        key_secret: Razorpay Key Secret
    
    Returns:
        Initialized Razorpay client
    """
    global _client
    _client = razorpay.Client(auth=(key_id, key_secret))
    return _client


def get_client() -> razorpay.Client:
    """
    Get the initialized Razorpay client.
    
    Returns:
        Razorpay client instance
    
    Raises:
        RuntimeError: If client not initialized
    """
    if _client is None:
        raise RuntimeError("Razorpay client not initialized. Call init_razorpay() first.")
    return _client


def create_order(
    amount: int,
    currency: str = "INR",
    receipt: Optional[str] = None,
    notes: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Create a Razorpay order.
    
    Args:
        amount: Amount in smallest currency unit (paise for INR)
                Example: 50000 = ₹500.00
        currency: Currency code (default: INR)
        receipt: Unique receipt ID for tracking
        notes: Additional metadata (key-value pairs)
    
    Returns:
        Razorpay order object with id, amount, status, etc.
    
    Example:
        order = create_order(50000, "INR", "rcpt_001", {"order_id": "123"})
        # order["id"] = "order_xxxxxxxxxxxxx"
    """
    client = get_client()
    
    order_data = {
        "amount": amount,
        "currency": currency,
        "receipt": receipt or "",
        "notes": notes or {},
    }
    
    return client.order.create(order_data)


def verify_payment_signature(
    order_id: str,
    payment_id: str,
    signature: str
) -> bool:
    """
    Verify Razorpay payment signature.
    
    This is CRITICAL for payment security. Always verify before
    considering a payment successful.
    
    Args:
        order_id: Razorpay order ID (order_xxx)
        payment_id: Razorpay payment ID (pay_xxx)
        signature: Razorpay signature from checkout response
    
    Returns:
        True if signature is valid, False otherwise
    """
    client = get_client()
    
    try:
        client.utility.verify_payment_signature({
            "razorpay_order_id": order_id,
            "razorpay_payment_id": payment_id,
            "razorpay_signature": signature,
        })
        return True
    except razorpay.errors.SignatureVerificationError:
        return False
    except Exception as e:
        print(f"[Razorpay] Signature verification error: {e}")
        return False


def fetch_payment(payment_id: str) -> Dict[str, Any]:
    """
    Fetch payment details from Razorpay.
    
    Args:
        payment_id: Razorpay payment ID (pay_xxx)
    
    Returns:
        Payment object with method, status, amount, etc.
    
    Example response:
        {
            "id": "pay_xxx",
            "amount": 50000,
            "currency": "INR",
            "status": "captured",
            "method": "upi",
            "vpa": "user@upi",
            ...
        }
    """
    client = get_client()
    return client.payment.fetch(payment_id)


def fetch_order(order_id: str) -> Dict[str, Any]:
    """
    Fetch order details from Razorpay.
    
    Args:
        order_id: Razorpay order ID (order_xxx)
    
    Returns:
        Order object with amount, status, payments, etc.
    """
    client = get_client()
    return client.order.fetch(order_id)


def capture_payment(
    payment_id: str,
    amount: int,
    currency: str = "INR"
) -> Dict[str, Any]:
    """
    Capture an authorized payment.
    
    Note: Most payments are auto-captured. Use this only for
    manual capture scenarios.
    
    Args:
        payment_id: Razorpay payment ID
        amount: Amount to capture (in paise)
        currency: Currency code
    
    Returns:
        Updated payment object
    """
    client = get_client()
    return client.payment.capture(payment_id, amount, {"currency": currency})


def create_refund(
    payment_id: str,
    amount: Optional[int] = None,
    notes: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Create a refund for a payment.
    
    Args:
        payment_id: Razorpay payment ID to refund
        amount: Amount to refund in paise (None = full refund)
        notes: Additional metadata
    
    Returns:
        Refund object with id, amount, status
    """
    client = get_client()
    
    refund_data: Dict[str, Any] = {}
    if amount is not None:
        refund_data["amount"] = amount
    if notes:
        refund_data["notes"] = notes
    
    return client.payment.refund(payment_id, refund_data)


def fetch_refund(refund_id: str) -> Dict[str, Any]:
    """
    Fetch refund details.
    
    Args:
        refund_id: Razorpay refund ID (rfnd_xxx)
    
    Returns:
        Refund object with amount, status, etc.
    """
    client = get_client()
    return client.refund.fetch(refund_id)


def verify_webhook_signature(
    body: str,
    signature: str,
    webhook_secret: str
) -> bool:
    """
    Verify Razorpay webhook signature.
    
    Use this to validate incoming webhooks are from Razorpay.
    
    Args:
        body: Raw request body (string)
        signature: X-Razorpay-Signature header value
        webhook_secret: Webhook secret from Razorpay dashboard
    
    Returns:
        True if signature is valid
    """
    try:
        expected_signature = hmac.new(
            key=webhook_secret.encode("utf-8"),
            msg=body.encode("utf-8"),
            digestmod=hashlib.sha256
        ).hexdigest()
        
        return hmac.compare_digest(expected_signature, signature)
    except Exception as e:
        print(f"[Razorpay] Webhook verification error: {e}")
        return False


def get_payment_methods() -> Dict[str, Any]:
    """
    Get available payment methods.
    
    Returns list of enabled payment methods for the account.
    """
    client = get_client()
    # This is a placeholder - Razorpay doesn't have a direct API for this
    # Payment methods are configured in the dashboard
    return {
        "upi": True,
        "card": True,
        "netbanking": True,
        "wallet": True,
    }


# ============================================
# UTILITY FUNCTIONS
# ============================================

def amount_to_paise(amount_rupees: float) -> int:
    """Convert rupees to paise."""
    return int(round(amount_rupees * 100))


def paise_to_rupees(amount_paise: int) -> float:
    """Convert paise to rupees."""
    return amount_paise / 100


def is_test_mode(key_id: str) -> bool:
    """Check if using test mode credentials."""
    return key_id.startswith("rzp_test_")


def is_live_mode(key_id: str) -> bool:
    """Check if using live mode credentials."""
    return key_id.startswith("rzp_live_")