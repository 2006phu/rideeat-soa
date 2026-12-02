"""Shared daily/weekly revenue & order aggregation helper for Admin analytics."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Iterable, List, Optional

VN_TZ = timezone(timedelta(hours=7))


def _to_vn_date(dt: Optional[datetime], fallback_now: datetime) -> datetime.date:
    if dt is None:
        return fallback_now.date()
    aware = dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)
    return aware.astimezone(VN_TZ).date()


def build_daily_weekly_stats(
    records: Iterable[Any],
    *,
    amount_attr: str,
    completed_status: str,
    cancelled_status: str = "cancelled",
    now_utc: Optional[datetime] = None,
) -> Dict[str, Any]:
    """Aggregate today and rolling 7-day counts/revenue in Asia/Ho_Chi_Minh (UTC+7)."""
    now_vn = (now_utc or datetime.now(timezone.utc)).astimezone(VN_TZ)
    today = now_vn.date()
    start_date = today - timedelta(days=6)

    buckets: Dict[Any, Dict[str, Any]] = {}
    for offset in range(7):
        d = start_date + timedelta(days=offset)
        buckets[d] = {
            "date": d.isoformat(),
            "label": d.strftime("%d/%m"),
            "total_count": 0,
            "completed_count": 0,
            "cancelled_count": 0,
            "active_count": 0,
            "revenue_vnd": 0.0,
        }

    for rec in records:
        rec_date = _to_vn_date(getattr(rec, "created_at", None), now_vn)
        bucket = buckets.get(rec_date)
        if bucket is None:
            continue
        status = str(getattr(rec, "status", "") or "").lower()
        bucket["total_count"] += 1
        if status == completed_status:
            bucket["completed_count"] += 1
            bucket["revenue_vnd"] = round(
                bucket["revenue_vnd"] + float(getattr(rec, amount_attr, 0.0) or 0.0), 0
            )
        elif status == cancelled_status:
            bucket["cancelled_count"] += 1
        else:
            bucket["active_count"] += 1

    series: List[Dict[str, Any]] = [buckets[start_date + timedelta(days=i)] for i in range(7)]
    today_bucket = buckets[today]
    week_summary = {
        "start_date": start_date.isoformat(),
        "end_date": today.isoformat(),
        "total_count": sum(b["total_count"] for b in series),
        "completed_count": sum(b["completed_count"] for b in series),
        "cancelled_count": sum(b["cancelled_count"] for b in series),
        "active_count": sum(b["active_count"] for b in series),
        "revenue_vnd": round(sum(b["revenue_vnd"] for b in series), 0),
    }

    return {
        "timezone": "Asia/Ho_Chi_Minh",
        "today": today_bucket,
        "week": week_summary,
        "daily_series": series,
    }
