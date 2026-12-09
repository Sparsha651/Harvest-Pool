"""Tiny in-memory attempt limiter for auth endpoints (single-instance demo deployment).

Counts attempts per (bucket, client IP) in a sliding window; over the limit -> 429.
"""

import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

_attempts: dict[tuple[str, str], deque] = defaultdict(deque)


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(bucket: str, max_attempts: int, window_seconds: int):
    async def dependency(request: Request) -> None:
        key = (bucket, client_ip(request))
        now = time.monotonic()
        hits = _attempts[key]
        while hits and now - hits[0] > window_seconds:
            hits.popleft()
        if len(hits) >= max_attempts:
            wait = int(window_seconds - (now - hits[0])) + 1
            raise HTTPException(status_code=429, detail=f"Too many attempts — try again in {wait} seconds")
        hits.append(now)

    return dependency
