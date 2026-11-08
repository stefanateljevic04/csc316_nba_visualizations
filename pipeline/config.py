"""Shared constants for the Knicks championship data pipeline."""
from pathlib import Path

SEASON = "2025-26"
REGULAR = "Regular Season"
PLAYOFFS = "Playoffs"

NYK = 1610612752  # New York Knicks
SAS = 1610612759  # San Antonio Spurs
TEAM_IDS = {"NYK": NYK, "SAS": SAS}
OPPONENT = {"NYK": "SAS", "SAS": "NYK"}

# Paths
ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
PROCESSED_DIR = ROOT / "data" / "processed"

# Rate limiting / robustness for stats.nba.com
TIMEOUT = 60          # seconds per request
SLEEP_BETWEEN = 1.0   # seconds between live calls
MAX_RETRIES = 3       # retries after the first attempt
BACKOFF_BASE = 2.0    # wait = BACKOFF_BASE ** attempt seconds

SOURCE = "stats.nba.com via nba_api"
