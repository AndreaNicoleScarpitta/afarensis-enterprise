"""
Audit request middleware — automatically logs every mutating HTTP request.

This is a catch-all layer. Endpoints that need rich semantic details
(file hashes, analysis results, decisions, etc.) call write_audit_log directly
with regulatory=True. This middleware ensures nothing at the HTTP level
slips through.
"""

import re
import time
import logging
import base64
import json
from typing import Optional

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

logger = logging.getLogger("audit_middleware")

# Only mutating methods change state
_MUTATING_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})

# Paths that are always skipped
_SKIP_EXACT = frozenset({
    "/health",
    "/health/circuit-breakers",
    "/docs",
    "/redoc",
    "/openapi.json",
})

# Path prefixes to skip (high-frequency or no useful semantics)
_SKIP_PREFIX = (
    "/api/v1/auth/refresh",  # token rotation — high-frequency, not a meaningful action
)

# UUID pattern for redaction in action strings
_UUID_RE = re.compile(
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}",
    re.IGNORECASE,
)


def _extract_user_id(request: Request) -> Optional[str]:
    """Parse user_id from JWT payload without signature verification (audit only)."""
    auth = request.headers.get("authorization", "")
    if not auth.startswith("Bearer "):
        return None
    try:
        payload_b64 = auth[7:].split(".")[1]
        # Fix base64 padding
        payload_b64 += "=" * (4 - len(payload_b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(payload_b64))
        return payload.get("sub") or payload.get("user_id")
    except Exception:
        return None


def _extract_project_id(path: str) -> Optional[str]:
    """Pull project UUID from paths like /api/v1/projects/{uuid}/... or /sar-pipeline/{uuid}/..."""
    parts = path.split("/")
    for i, part in enumerate(parts):
        if part in ("projects", "sar-pipeline") and i + 1 < len(parts):
            candidate = parts[i + 1]
            if _UUID_RE.fullmatch(candidate):
                return candidate
    return None


def _path_to_action(method: str, path: str) -> str:
    """Build a readable action key from method + path.

    Example: POST /api/v1/projects/{uuid}/ingestion/upload
             → 'post:projects/{id}/ingestion/upload'
    """
    tail = path.split("/api/v1", 1)[-1].lstrip("/")
    tail = _UUID_RE.sub("{id}", tail)
    return f"{method.lower()}:{tail}"


def _resource_type_from_path(path: str) -> str:
    """Infer the primary resource type from the URL."""
    for keyword in (
        "ingestion", "artifact", "decision", "evidence",
        "study", "sar-pipeline", "projects",
    ):
        if f"/{keyword}" in path:
            return keyword
    return "api"


class AuditRequestMiddleware(BaseHTTPMiddleware):
    """Writes one audit_log row per successful mutating request.

    This is intentionally lightweight — it never blocks the response
    and silently swallows its own errors so it can never break the API.
    """

    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        method = request.method

        # Fast path: skip non-mutating requests and excluded paths
        if method not in _MUTATING_METHODS:
            return await call_next(request)
        if path in _SKIP_EXACT:
            return await call_next(request)
        if any(path.startswith(p) for p in _SKIP_PREFIX):
            return await call_next(request)

        t0 = time.monotonic()
        user_id = _extract_user_id(request)
        project_id = _extract_project_id(path)
        ip = (
            (request.headers.get("x-forwarded-for") or "").split(",")[0].strip()
            or (request.client.host if request.client else None)
        )
        user_agent = request.headers.get("user-agent", "")[:500]

        response = await call_next(request)

        duration_ms = int((time.monotonic() - t0) * 1000)
        status = response.status_code

        # Only log successful mutations with an authenticated user
        if 200 <= status < 300 and user_id:
            try:
                from app.core.database import AsyncSessionLocal
                from app.services.audit_writer import write_audit_log
                async with AsyncSessionLocal() as db:
                    await write_audit_log(
                        db,
                        user_id=user_id,
                        action=_path_to_action(method, path),
                        resource_type=_resource_type_from_path(path),
                        resource_id=None,
                        project_id=project_id,
                        details={
                            "http_method": method,
                            "path": path,
                            "status_code": status,
                            "duration_ms": duration_ms,
                        },
                        regulatory=False,
                        ip_address=ip,
                        user_agent=user_agent,
                    )
                    await db.commit()
            except Exception as exc:
                logger.warning(
                    "Audit middleware write failed [%s %s]: %s", method, path, exc
                )

        return response
