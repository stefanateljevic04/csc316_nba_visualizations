# csc316_nba_visualizations

Visualizations built on data pulled from [NBA.com stats](https://www.nba.com/stats).

## Layout

- `scripts/nba_data.py`: pulls any NBA.com stats table into pandas / CSV
- `data/`: saved CSVs (`data/.cache/` holds raw API responses and is git-ignored)
- `images/`: sketch screenshots

## Setup

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

## Pulling data

Every table on nba.com/stats is served by a `stats.nba.com` endpoint. To find the one behind a
page, open DevTools → Network, filter for `stats.nba.com`, and reload. The request name is the
endpoint, and its query string holds the parameters (`nba_data.py` takes them in snake_case).

```sh
.venv/bin/python scripts/nba_data.py list                          # all ~140 endpoints
.venv/bin/python scripts/nba_data.py params LeagueDashPlayerStats  # parameters + defaults
.venv/bin/python scripts/nba_data.py player "steph curry"          # look up player id
.venv/bin/python scripts/nba_data.py team celtics                  # look up team id

# nba.com/stats/players/traditional?PerMode=Totals  ->  data/leaguedashplayerstats_2025-26_totals.csv
.venv/bin/python scripts/nba_data.py get LeagueDashPlayerStats season=2025-26 per_mode_detailed=Totals
```

From Python:

```python
from scripts.nba_data import fetch, fetch_one, find_player

df = fetch_one("LeagueDashPlayerStats", season="2025-26", per_mode_detailed="Totals")
shots = fetch_one("ShotChartDetail", player_id=find_player("Luka Doncic")["id"],
                  team_id=0, season_nullable="2025-26", context_measure_simple="FGA")
```

Responses are cached for 12 hours (`refresh=True` or `--refresh` to force a re-download).

Commonly useful endpoints:

| Data | Endpoint |
|---|---|
| Player stats (traditional / advanced / misc / scoring…) | `LeagueDashPlayerStats` (`measure_type_detailed_defense=Advanced`) |
| Team stats | `LeagueDashTeamStats` |
| Standings | `LeagueStandingsV3` |
| Every game result of a season | `LeagueGameLog` |
| One player's game-by-game log | `PlayerGameLog` |
| Career / season-by-season | `PlayerCareerStats` |
| Shot locations (x, y, made/missed) | `ShotChartDetail` |
| Shooting by zone | `LeagueDashPlayerShotLocations` |
| Tracking (speed, distance, touches…) | `LeagueDashPtStats` |
| Hustle (deflections, charges…) | `LeagueHustleStatsPlayer` |
| Play types (isolation, P&R…) | `SynergyPlayTypes` |
| Height / weight / draft / country | `LeagueDashPlayerBioStats` |
| Rosters | `CommonTeamRoster` |
| Box score / play-by-play for a game | `BoxScoreTraditionalV3` / `PlayByPlayV3` |
| Draft history | `DraftHistory` |

## Visualizations

### Sketch 3: Shot Clock Pressure (`visualizations/shot_clock_pressure/`)

FG% by shot-clock range for five high-volume scorers, with the league average for reference.
Open `index.html` in a browser. URL options for screenshots: `?theme=light|dark`, `?view=combined|multiples|table`.

- Rebuild the data: `.venv/bin/python scripts/build_shot_clock_data.py` (writes `data.js` + `data/shot_clock_fg_2025-26.csv`)
- Change the players: edit `PLAYERS` at the top of the script in `index.html` (any of the top-30 shooters in `data.js`)
