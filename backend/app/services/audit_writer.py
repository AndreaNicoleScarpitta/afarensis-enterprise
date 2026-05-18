"""
21 CFR Part 11 compliant audit log writer.

Every audit entry includes a SHA-256 entry_hash computed from its own content.
Auditors can re-derive the hash from the stored fields and compare to detect
any post-write tampering (§11.10(e) — tamper-evident audit trail).

Usage in a route:
    from app.services.audit_writer import write_audit_log

    await write_audit_log(
        db, user_id=str(current_user.id),
        action="analyze_dataset",
        resource_type="project", resource_id=project_id,
        project_id=project_id,
        details={"dataset_id": ds_id, "records": n},
        regulatory=True,
        reason_for_change="Protocol-specified analysis triggered by study coordinator",
    )
"""

import hashlib
import json
import logging
import uuid
from datetime import datetime
from typing import Any, Dict, Optional

from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger("audit_writer")


def _compute_entry_hash(
    entry_id: str,
    user_id: str,
    action: str,
    resource_type: str,
    resource_id: Optional[str],
    project_id: Optional[str],
    timestamp_iso: str,
    old_values: Optional[Dict],
    new_values: Optional[Dict],
    details: Optional[Dict],
    reason_for_change: Optional[str],
) -> str:
    """SHA-256 of the canonical JSON representation of this audit entry.

    The hash covers every meaningful field. An auditor can reconstruct this
    hash from the stored columns and compare it to the stored entry_hash to
    detect any database-level tampering.
    """
    canonical = {
        "id": entry_id,
        "user_id": user_id,
        "action": action,
        "resource_type": resource_type or "",
        "resource_id": resource_id or "",
        "project_id": project_id or "",
        "timestamp": timestamp_iso,
        "old_values": old_values or {},
        "new_values": new_values or {},
        "details": details or {},
        "reason_for_change": reason_for_change or "",
    }
    content = json.dumps(canonical, sort_keys=True, default=str)
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


async def write_audit_log(
    db: AsyncSession,
    *,
    user_id: str,
    action: str,
    resource_type: str = "",
    resource_id: Optional[str] = None,
    project_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    old_values: Optional[Dict[str, Any]] = None,
    new_values: Optional[Dict[str, Any]] = None,
    regulatory: bool = False,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    reason_for_change: Optional[str] = None,
) -> Optional[str]:
    """Write one 21 CFR Part 11-compliant audit log row.

    - Computes entry_hash over all meaningful fields for tamper detection.
    - NEVER raises — catches all exceptions internally so callers don't need
      try/except. Failures are logged at WARNING level.
    - Returns the log entry ID on success, None on failure.
    """
    from app.models import AuditLog  # late import to avoid circular deps

    entry_id = str(uuid.uuid4())
    timestamp = datetime.utcnow()

    entry_hash = _compute_entry_hash(
        entry_id=entry_id,
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        project_id=project_id,
        timestamp_iso=timestamp.isoformat(),
        old_values=old_values,
        new_values=new_values,
        details=details,
        reason_for_change=reason_for_change,
    )

    # Merge details into new_values for storage (details is an informal field)
    stored_new = dict(new_values or {})
    if details:
        stored_new["_details"] = details

    human_summary = (
        f"{action} on {resource_type}"
        + (f" {resource_id}" if resource_id else "")
        + (f" — {reason_for_change}" if reason_for_change else "")
    )

    try:
        entry = AuditLog(
            id=entry_id,
            project_id=project_id,
            user_id=user_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            ip_address=ip_address,
            user_agent=user_agent,
            old_values=old_values,
            new_values=stored_new if stored_new else None,
            change_summary=human_summary,
            timestamp=timestamp,
            regulatory_significance=regulatory,
            entry_hash=entry_hash,
            reason_for_change=reason_for_change,
        )
        db.add(entry)
        await db.flush()  # flush into the open transaction; caller commits
        return entry_id
    except Exception as exc:
        logger.warning("Failed to write audit log [%s]: %s", action, exc)
        try:
            await db.rollback()
        except Exception:
            pass
        return None
