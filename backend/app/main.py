import asyncio
import ipaddress
import os
import socket
import sys
import time
import uuid
from collections import defaultdict
from collections.abc import Sequence
from contextlib import asynccontextmanager
from urllib.parse import urlparse

if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, HttpUrl
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auditor import run_persona_audit
from app.billing import enforce_scan_quota
from app.billing_routes import router as billing_router
from app.db import Base, engine, get_db
from app.models import AccessibilityIssue, Scan

EXPECTED_API_KEY = os.getenv("API_KEY", "")
RATE_LIMIT_MAX = int(os.getenv("RATE_LIMIT_MAX", "10"))  # max scans per minute per IP
_request_log: dict[str, list[float]] = defaultdict(list)


def verify_api_key(x_api_key: str | None = Header(default=None)):
    # Allow browser requests without a key; if X-API-Key is sent, it must match
    if x_api_key is not None and EXPECTED_API_KEY and x_api_key != EXPECTED_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid API key")


def check_rate_limit(request: Request):
    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    recent = [t for t in _request_log[client_ip] if now - t < 60]
    if len(recent) >= RATE_LIMIT_MAX:
        raise HTTPException(status_code=429, detail="Too many scan requests. Try again in a minute.")
    recent.append(now)
    _request_log[client_ip] = recent


def is_safe_url(url: str) -> bool:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        return False
    host = parsed.hostname.lower()
    if host in {"localhost", "127.0.0.1", "0.0.0.0", "::1"} or host.endswith(".local"):
        return False
    try:
        for info in socket.getaddrinfo(host, None):
            ip = ipaddress.ip_address(info[4][0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                return False
    except socket.gaierror:
        return False
    return True


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


app = FastAPI(title="Accessibility Intelligence API", lifespan=lifespan)

raw_origins = os.getenv("ALLOWED_ORIGINS", "*")
allow_origins = [o.strip() for o in raw_origins.split(",") if o.strip()] or ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(billing_router)


class ScanRequest(BaseModel):
    url: HttpUrl


@app.get("/api/scans")
async def list_scans(
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
    _: None = Depends(verify_api_key),
):
    safe_limit = max(1, min(limit, 100))
    result = await db.execute(
        select(Scan).order_by(Scan.id.desc()).limit(safe_limit)
    )
    scans = result.scalars().all()

    return [
        {
            "id": str(s.id),
            "target_url": s.target_url,
            "status": s.status,
            "overall_score": s.overall_score,
            "persona_summary": s.persona_summary,
        }
        for s in scans
    ]


@app.post("/api/scans")
async def create_and_run_scan(
    payload: ScanRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    _: None = Depends(verify_api_key),
    plan: str = Depends(enforce_scan_quota),
):
    check_rate_limit(request)
    target = str(payload.url)
    if not is_safe_url(target):
        raise HTTPException(status_code=400, detail="URL is unreachable or points to a restricted internal network.")

    scan = Scan(target_url=target, status="running")
    db.add(scan)
    await db.commit()
    await db.refresh(scan)

    try:
        score, summary, raw_issues = await run_persona_audit(target)
        for item in raw_issues:
            db.add(
                AccessibilityIssue(
                    scan_id=scan.id,
                    persona=item["persona"],
                    wcag_ref=item["wcag_ref"],
                    priority_score=item["priority_score"],
                    selector=item["selector"],
                    description=item["description"],
                    suggested_fix=item["suggested_fix"],
                )
            )
        scan.status = "completed"
        scan.overall_score = score
        scan.persona_summary = summary
        await db.commit()
        await db.refresh(scan)
    except Exception as exc:
        scan.status = "failed"
        await db.commit()
        error_msg = f"{type(exc).__name__}: {exc}".strip(": ")
        raise HTTPException(status_code=400, detail=error_msg or repr(exc))

    return {
        "scan_id": str(scan.id),
        "status": scan.status,
        "overall_score": scan.overall_score,
        "plan": plan,
    }


STANDARDS_MAP = {
    "1.1.1": {"section_508": "508 1194.22(a)", "eaa_en301549": "EN 301 549 9.1.1.1"},
    "1.4.10": {"section_508": "508 E207.2", "eaa_en301549": "EN 301 549 9.1.4.10"},
    "2.1.1": {"section_508": "508 502.3.1", "eaa_en301549": "EN 301 549 9.2.1.1"},
    "3.1.1": {"section_508": "508 E207.2", "eaa_en301549": "EN 301 549 9.3.1.1"},
}


def build_compliance_summary(issues: Sequence[AccessibilityIssue]) -> dict:
    failed_codes = {str(i.wcag_ref).split()[0] for i in issues if i.wcag_ref is not None}
    criteria = []
    for code, stds in STANDARDS_MAP.items():
        failed = code in failed_codes
        criteria.append({
            "wcag_criterion": code,
            "section_508": stds["section_508"],
            "eaa_en301549": stds["eaa_en301549"],
            "status": "Does Not Support" if failed else "Supports",
        })

    return {
        "standards": ["WCAG 2.2 AA", "Section 508", "EN 301 549 / EAA"],
        "overall_conformance": "Partially Supports" if failed_codes else "Supports",
        "criteria_breakdown": criteria,
    }


@app.get("/api/scans/{scan_id}")
async def get_scan_report(
    scan_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: None = Depends(verify_api_key),
):
    scan = await db.get(Scan, scan_id)
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    result = await db.execute(
        select(AccessibilityIssue)
        .where(AccessibilityIssue.scan_id == scan.id)
        .order_by(AccessibilityIssue.priority_score.desc())
    )
    issues = result.scalars().all()

    return {
        "id": str(scan.id),
        "target_url": scan.target_url,
        "status": scan.status,
        "overall_score": scan.overall_score,
        "persona_summary": scan.persona_summary,
        "issues": [
            {
                "id": str(i.id),
                "persona": i.persona,
                "wcag_ref": i.wcag_ref,
                "priority_score": i.priority_score,
                "selector": i.selector,
                "description": i.description,
                "suggested_fix": i.suggested_fix,
            }
            for i in issues
        ],
        "compliance_summary": build_compliance_summary(issues),
    }