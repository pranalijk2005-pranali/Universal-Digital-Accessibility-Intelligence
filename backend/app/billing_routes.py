import hashlib
import hmac
import json
import os
import secrets
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import ApiKey

router = APIRouter(prefix="/api/billing", tags=["billing"])

RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "")
RAZORPAY_WEBHOOK_SECRET = os.getenv("RAZORPAY_WEBHOOK_SECRET", "")


class CreateOrderRequest(BaseModel):
    plan: str = "pro_monthly"  # ₹799/month -> 79900 paise
    email: str


@router.post("/create-order")
async def create_order(payload: CreateOrderRequest):
    if not RAZORPAY_KEY_ID or not RAZORPAY_KEY_SECRET:
        raise HTTPException(status_code=503, detail="Payment gateway not configured yet.")

    import httpx

    amount_paise = 79900  # ₹799.00
    async with httpx.AsyncClient(timeout=15) as client:
        res = await client.post(
            "https://api.razorpay.com/v1/orders",
            auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET),
            json={
                "amount": amount_paise,
                "currency": "INR",
                "receipt": f"uspro_{secrets.token_hex(6)}",
                "notes": {"email": payload.email, "plan": payload.plan},
            },
        )

    if res.status_code >= 400:
        raise HTTPException(status_code=502, detail="Failed to create Razorpay order.")

    order = res.json()
    return {
        "key_id": RAZORPAY_KEY_ID,
        "order_id": order["id"],
        "amount": order["amount"],
        "currency": order["currency"],
    }


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
):
    if not RAZORPAY_WEBHOOK_SECRET or not x_razorpay_signature:
        raise HTTPException(status_code=400, detail="Missing webhook signature.")

    raw_body = await request.body()
    expected = hmac.new(
        RAZORPAY_WEBHOOK_SECRET.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(expected, x_razorpay_signature):
        raise HTTPException(status_code=401, detail="Invalid webhook signature.")

    event = json.loads(raw_body.decode("utf-8"))
    if event.get("event") in {"payment.captured", "order.paid"}:
        notes = (
            event.get("payload", {})
            .get("payment", {})
            .get("entity", {})
            .get("notes", {})
        )
        email = notes.get("email", "customer")
        new_key = f"usp_pro_{secrets.token_urlsafe(18)}"

        db.add(ApiKey(key=new_key, email=email, plan="pro", is_active=True))
        await db.commit()

    return {"status": "ok"}