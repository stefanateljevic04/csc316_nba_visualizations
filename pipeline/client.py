"""Shared wrapper around nba_api calls.

Every API call in the project goes through `fetch()`, which:
  * skips the call if `data/raw/<name>.json` already exists (unless refresh=True),
  * uses a 60 s timeout,
  * sleeps ~1 s between live calls,
  * retries 3 times with exponential backoff,
  * caches the raw response (plus the call's parameters) to `data/raw/`.

`load_raw()` and `frame()` are pure file readers used by transform.py; they
never touch the network.
"""
from __future__ import annotations

import json
import time
from datetime import datetime, timezone

import pandas as pd

from . import config

_last_call = 0.0


def raw_path(name: str):
    return config.RAW_DIR / f"{name}.json"


def fetch(endpoint_cls, name: str, refresh: bool = False, **params) -> dict:
    """Call an nba_api endpoint class and cache its raw JSON as data/raw/<name>.json."""
    global _last_call
    path = raw_path(name)
    if path.exists() and not refresh:
        print(f"  cached  {path.name}")
        return json.loads(path.read_text())

    last_err = None
    for attempt in range(config.MAX_RETRIES + 1):
        wait = config.SLEEP_BETWEEN - (time.monotonic() - _last_call)
        if wait > 0:
            time.sleep(wait)
        try:
            _last_call = time.monotonic()
            endpoint = endpoint_cls(timeout=config.TIMEOUT, **params)
            response = endpoint.get_dict()
            break
        except Exception as err:  # network errors, timeouts, JSON decode errors
            last_err = err
            if attempt == config.MAX_RETRIES:
                raise RuntimeError(
                    f"{endpoint_cls.__name__} failed after {attempt + 1} attempts: {err}"
                ) from err
            backoff = config.BACKOFF_BASE ** (attempt + 1)
            print(f"  retry   {name} in {backoff:.0f}s ({type(err).__name__}: {err})")
            time.sleep(backoff)

    payload = {
        "endpoint": endpoint_cls.__name__,
        "params": params,
        "fetched": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "response": response,
    }
    config.RAW_DIR.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload))
    print(f"  fetched {path.name}")
    return payload


def load_raw(name: str) -> dict:
    path = raw_path(name)
    if not path.exists():
        raise FileNotFoundError(f"{path} is missing; run `python -m pipeline.extract` first")
    return json.loads(path.read_text())


def frame(payload: dict, dataset: str) -> pd.DataFrame:
    """Return one named result set from a cached stats.nba.com response as a DataFrame."""
    resp = payload["response"]
    sets = resp.get("resultSets", resp.get("resultSet"))
    if isinstance(sets, dict):
        sets = [sets]
    for rs in sets or []:
        if rs.get("name") == dataset:
            return pd.DataFrame(rs["rowSet"], columns=rs["headers"])
    available = [rs.get("name") for rs in sets or []]
    raise KeyError(f"dataset {dataset!r} not in {payload['endpoint']} response (have {available})")
