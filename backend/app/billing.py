import os
import time
from collections import defaultdict
from fastapi import Header, HTTPException, Request

FREE_DAILY_LIMIT = int(os.getenv("FREE_DAILY_SCANS", "10"))
PRO_DAILY_LIMIT = int(os.getenv("PRO_DAILY_SCANS", "500"))
PRO_API_KEYS = {
    k.strip()
    for k in os.getenv("PRO_API_KEYS", "").split(",")
    if k.strip()
}

# In-memory daily counter keyed by (plan_identity, YYYY-MM-DD)
_USAGE: dict[tuple[str, str], int] = defaultdict(int)


def resolve_plan(request: Request, x_api_key: str | None = Header(default=None)) -> tuple[str, str, int]:
    if x_api_key and x_api_key in PRO_API_KEYS:
        return ("pro", f"key:{x_api_key[:8]}", PRO_DAILY_LIMIT)

    client_ip = request.client.host if request.client else "unknown"
    forwarded_for = request.headers.get("x-forwarded-for")
    identity = forwarded_for.split(",")[0].strip() if forwarded_for else client_ip
    return ("free", f"ip:{identity}", FREE_DAILY_LIMIT)


def enforce_scan_quota(request: Request, x_api_key: str | None = Header(default=None)) -> str:
    plan, identity, limit = resolve_plan(request, x_api_key)
    day_key = time.strftime("%Y-%m-%d", time.gmtime())
    bucket = (plan, f"{identity}:{day_key}")

    current = _USAGE[bucket]
    if current >= limit:
        raise HTTPException(
            status_code=429,
            detail={
                "error": "quota_exceeded",
                "plan": plan,
                "limit": limit,
                "message": "Daily scan limit reached. Upgrade to Pro for higher limits.",
            },
        )

    _USAGE[bucket] = current + 1
    return plan