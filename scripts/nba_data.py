"""Pull any data from NBA.com stats (stats.nba.com) into pandas / CSV.

Every table on nba.com/stats is served by a stats.nba.com JSON endpoint. The
nba_api library knows ~140 of them and their required parameters; this module
wraps it with retries, polite throttling, and an on-disk cache so repeated runs
don't re-hit NBA.com.

Python usage (run from the repo root with .venv/bin/python):

    from scripts.nba_data import fetch, find_player, find_team

    # The table at nba.com/stats/players/traditional?PerMode=Totals
    df = fetch("LeagueDashPlayerStats", season="2025-26", per_mode_detailed="Totals")["LeagueDashPlayerStats"]

    lebron = find_player("LeBron James")
    logs = fetch("PlayerGameLog", player_id=lebron["id"], season="2025-26")["PlayerGameLog"]

CLI usage:

    .venv/bin/python scripts/nba_data.py list                         # all endpoints
    .venv/bin/python scripts/nba_data.py params LeagueDashTeamStats   # an endpoint's parameters
    .venv/bin/python scripts/nba_data.py get LeagueDashTeamStats season=2025-26 per_mode_detailed=PerGame
    .venv/bin/python scripts/nba_data.py player "Stephen Curry"
    .venv/bin/python scripts/nba_data.py team celtics

`get` saves every result table to data/<endpoint>[_<table>]_<params>.csv.

Finding the right endpoint for an nba.com page: open the page, DevTools ->
Network -> filter "stats.nba.com"; the request name is the endpoint and its
query string holds the parameters (nba_api uses snake_case versions of them).
"""

import hashlib
import inspect
import json
import re
import sys
import time
from pathlib import Path

import pandas as pd
from nba_api.stats import endpoints
from nba_api.stats.library.http import NBAStatsResponse
from nba_api.stats.static import players, teams

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
CACHE_DIR = DATA_DIR / ".cache"

CURRENT_SEASON = "2025-26"
MIN_SECONDS_BETWEEN_REQUESTS = 0.6
_last_request = 0.0


def list_endpoints():
    """Names of every stats.nba.com endpoint nba_api supports."""
    return sorted(
        name for name, obj in vars(endpoints).items()
        if inspect.isclass(obj) and hasattr(obj, "endpoint")
    )


def endpoint_params(name):
    """{param_name: default} accepted by an endpoint (snake_case, as fetch() takes them)."""
    sig = inspect.signature(_endpoint_class(name).__init__)
    skip = {"self", "proxy", "headers", "timeout", "get_request"}
    return {
        p.name: (None if p.default is inspect.Parameter.empty else p.default)
        for p in sig.parameters.values() if p.name not in skip
    }


def fetch(endpoint, refresh=False, max_age_hours=12, retries=3, timeout=30, **params):
    """Call a stats.nba.com endpoint and return {table_name: DataFrame}.

    endpoint:      nba_api class name, e.g. "LeagueDashPlayerStats" (case-insensitive)
    params:        snake_case endpoint parameters; omitted ones use nba_api's defaults
    refresh:       ignore the cache and re-download
    max_age_hours: cached responses older than this are re-downloaded
                   (None = cache forever, fine for finished seasons)
    """
    cls = _endpoint_class(endpoint)
    ep = cls(**params, timeout=timeout, get_request=False)

    key = json.dumps({"endpoint": cls.endpoint, "params": ep.parameters}, sort_keys=True, default=str)
    cache_file = CACHE_DIR / f"{cls.endpoint}_{hashlib.sha1(key.encode()).hexdigest()[:16]}.json"

    if not refresh and cache_file.exists() and (
        max_age_hours is None or time.time() - cache_file.stat().st_mtime < max_age_hours * 3600
    ):
        ep.nba_response = NBAStatsResponse(response=cache_file.read_text(), status_code=200, url=None)
        ep.load_response()
    else:
        _request_with_retries(ep, retries)
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(ep.nba_response.get_response())

    # nba_api exposes each table as a snake_case attribute (ep.shot_chart_detail, ...).
    named = {k: v for k, v in vars(ep).items() if isinstance(v, ep.DataSet) and k != "data_sets"}
    if named:
        return {_camel(k): v.get_data_frame() for k, v in named.items()}
    return {f"result_{i}": df for i, df in enumerate(ep.get_data_frames())}


def fetch_one(endpoint, **kwargs):
    """Like fetch(), but return only the main table: the one named after the endpoint, else the largest."""
    tables = fetch(endpoint, **kwargs)
    base = re.sub(r"V\d+$", "", _endpoint_class(endpoint).__name__).lower()
    for name, df in tables.items():
        if name.lower() == base:
            return df
    return max(tables.values(), key=len)


def find_player(name):
    """Best match for a player name (active players preferred) -> dict with 'id', 'full_name', ..."""
    matches = players.find_players_by_full_name(name)
    if not matches:
        # Fall back to word-prefix matching so nicknames like "steph curry" work.
        words = name.lower().split()
        matches = [
            p for p in players.get_players()
            if all(any(part.startswith(w) for part in p["full_name"].lower().split()) for w in words)
        ]
    if not matches:
        raise ValueError(f"No player matching {name!r}")
    return sorted(matches, key=lambda p: (not p["is_active"], len(p["full_name"])))[0]


def find_team(name):
    """Team by name, city, nickname, or abbreviation -> dict with 'id', 'abbreviation', ..."""
    q = name.strip().lower()
    for t in teams.get_teams():
        if q in (t["abbreviation"].lower(), t["nickname"].lower(), t["city"].lower(), t["full_name"].lower()):
            return t
    for t in teams.get_teams():
        if q in t["full_name"].lower():
            return t
    raise ValueError(f"No team matching {name!r}")


def save(df, name):
    """Write a DataFrame to data/<name>.csv and return the path."""
    path = DATA_DIR / f"{name}.csv"
    path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(path, index=False)
    return path


def _endpoint_class(name):
    lookup = {n.lower(): n for n in list_endpoints()}
    if name.lower() not in lookup:
        raise ValueError(f"Unknown endpoint {name!r}. Run `nba_data.py list` to see all of them.")
    return getattr(endpoints, lookup[name.lower()])


def _request_with_retries(ep, retries):
    global _last_request
    for attempt in range(1, retries + 1):
        wait = MIN_SECONDS_BETWEEN_REQUESTS - (time.time() - _last_request)
        if wait > 0:
            time.sleep(wait)
        _last_request = time.time()
        try:
            ep.get_request()
            return
        except Exception as e:
            if attempt == retries:
                raise RuntimeError(
                    f"{ep.endpoint} failed after {retries} tries: {e}. "
                    "A blank HTTP 500 usually means a required parameter is missing or invalid."
                ) from e
            time.sleep(2 * attempt)


def _camel(snake):
    return "".join(part[:1].upper() + part[1:] for part in snake.split("_"))


def _slug(params):
    s = "_".join(str(v) for v in params.values())
    return re.sub(r"[^a-z0-9.-]+", "_", s.lower()).strip("_")


def _main(argv):
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return
    cmd, rest = argv[0], argv[1:]

    if cmd == "list":
        print("\n".join(list_endpoints()))
    elif cmd == "params":
        for k, v in endpoint_params(rest[0]).items():
            print(f"{k} = {v!r}")
    elif cmd == "player":
        print(find_player(" ".join(rest)))
    elif cmd == "team":
        print(find_team(" ".join(rest)))
    elif cmd == "get":
        endpoint = rest[0]
        params = dict(a.split("=", 1) for a in rest[1:] if a != "--refresh")
        tables = fetch(endpoint, refresh="--refresh" in rest, **params)
        for table, df in tables.items():
            if df.empty:
                print(f"{table}: (empty)")
                continue
            name = endpoint.lower() if len(tables) == 1 else f"{endpoint.lower()}_{table.lower()}"
            if params:
                name += "_" + _slug(params)
            path = save(df, name)
            print(f"{table}: {len(df)} rows x {len(df.columns)} cols -> {path.relative_to(ROOT)}")
    else:
        sys.exit(f"Unknown command {cmd!r}. Use list | params | get | player | team.")


if __name__ == "__main__":
    _main(sys.argv[1:])
