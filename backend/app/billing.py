import os
import time
from collections import defaultdict

from fastapi import Depends, Header, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import ApiKey

FREE_DAILY_LIMIT = int(os.getenv("FREE_DAILY_SCANS", "10"))
PRO_DAILY_LIMIT = int(os.getenv("PRO_DAILY_SCANS", "500"))
PRO_API_KEYS = {
    k.strip()
    for k in os.getenv("PRO_API_KEYS", "").split(",")
    if k.strip()
}

# In-memory daily counter keyed by (plan_identity, YYYY-MM-DD)
_USAGE: dict[tuple[str, str], int] = defaultdict(int)


async def enforce_scan_quota(
    request: Request,
    x_api_key: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> str:
    plan = "free"
    limit = FREE_DAILY_LIMIT

    if x_api_key:
        if x_api_key in PRO_API_KEYS:
            plan, limit = "pro", PRO_DAILY_LIMIT
        else:
            result = await db.execute(
                select(ApiKey).where(ApiKey.key == x_api_key, ApiKey.is_active.is_(True))
            )
            if result.scalar_one_or_none():
                plan, limit = "pro", PRO_DAILY_LIMIT

    client_ip = request.client.host if request.client else "unknown"
    forwarded_for = request.headers.get("x-forwarded-for")
    client_identity = (
        forwarded_for.split(",")[0].strip() if forwarded_for else client_ip
    )
    identity = (
        f"key:{x_api_key[:8]}"
        if plan == "pro" and x_api_key
        else f"ip:{client_identity}"
    )

    day_key = time.strftime("%Y-%m-%d", time.gmtime())
    bucket = (plan, f"{identity}:{day_key}")

    if _USAGE[bucket] >= limit:
        raise HTTPException(
            status_code=429,
            detail={
                "error": "quota_exceeded",
                "plan": plan,
                "limit": limit,
                "message": "Daily scan limit reached. Upgrade to Pro for higher limits.",
            },
        )

    _USAGE[bucket] = _USAGE[bucket] + 1
    return plan