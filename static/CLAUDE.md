# CLAUDE.md — CSC316 Knicks Championship Data Pipeline

## Project context

CSC316 group data-visualization project: **"Why did the Knicks win the 2026 NBA championship?"**
(2025-26 season, Finals: New York Knicks vs San Antonio Spurs, Knicks won 4–1).

This repo's pipeline pulls data from stats.nba.com via the `nba_api` Python package, cleans it with pandas,
and exports **small, static JSON files** that the website's **D3.js** visualizations load with `d3.json()`.
The site never calls NBA.com at runtime.

The pipeline supports three insights (Milestone 6):

1. **Playmaking network:** the Knicks created chances through more players than the Spurs.
2. **Fourth-quarter takeover:** the Knicks' Q4 advantage turned late deficits into wins.
3. **Spurs 2P% decline:** San Antonio's two-point efficiency fell from the regular season to the playoffs to the Finals.
   This is a **whole-team** finding: the data covers every Spurs player, not a few selected stars.

## Stack

- Python 3.10+, `nba_api`, `pandas`
- Output: JSON in `data/processed/`, consumed by D3 v7 on the site

## Layout

```
pipeline/
  config.py      # season, season types, team IDs, paths, rate-limit settings
  client.py      # shared wrapper: timeout, sleep, retries, raw-response caching
  extract.py     # API calls only → data/raw/
  transform.py   # pandas only (no API calls) → data/processed/
  validate.py    # asserts processed data against Milestone 6 figures
data/
  raw/           # cached raw API responses, one file per call
  processed/     # D3-ready JSON (the only thing the site reads)
```

Run in order:

```
python -m pipeline.extract     # slow; skips calls already cached in data/raw/
python -m pipeline.transform   # fast; rebuilds data/processed/ from data/raw/
python -m pipeline.validate    # must pass before committing processed data
```

## Constants (config.py)

```python
SEASON = "2025-26"
REGULAR = "Regular Season"
PLAYOFFS = "Playoffs"
NYK = 1610612752   # New York Knicks
SAS = 1610612759   # San Antonio Spurs
```

- Take player IDs from API responses (rosters, team-filtered game logs). If a single player's ID is ever needed,
  resolve it with `nba_api.stats.static.players`. Do not guess IDs, and do not hard-code player lists in `config.py`.
- **Finals filter:** the Knicks and Spurs only met in the Finals during the playoffs, so
  `season_type = Playoffs` + `opponent_team_id = <other team>` isolates the 5 Finals games.
  Also store the Finals date range from `finals_games.json` and pass it where an endpoint supports it.

## Dataset: what to pull for each insight

### 0. Finals games (needed by everything)

| Endpoint | Params | Raw file |
|---|---|---|
| `leaguegamefinder.LeagueGameFinder` | `player_or_team_abbreviation="T"`, `team_id_nullable=NYK`, `vs_team_id_nullable=SAS`, `season_nullable=SEASON`, `season_type_nullable=PLAYOFFS` | `raw/finals_games.json` |

Sort by `GAME_DATE` and number the games 1–5. Store `game_id`, `game_date`, game number and final score per team.

### 1. Playmaking network

| Endpoint | Params | Raw file |
|---|---|---|
| `commonteamroster.CommonTeamRoster` | `team_id`, `season` (once each for NYK and SAS) | `raw/roster_{team}.json` |
| `playerdashptpass.PlayerDashPtPass` | `team_id`, `player_id`, `season`, `season_type_all_star=PLAYOFFS`, `per_mode_simple="Totals"`, `opponent_team_id=<other team>`, Finals `date_from_nullable`/`date_to_nullable` | `raw/pass_{team}_{player_id}.json` |

- Call `PlayerDashPtPass` once per roster player, roughly 30 calls total. Skip players with no Finals minutes.
- Build links **only from the `PassesMade` dataset**. Using `PassesReceived` as well double-counts every pair.
- Pair fields: `PLAYER_ID` (passer), `PASS_TEAMMATE_PLAYER_ID` (receiver), `PASS`, `AST`.
- Tracking-data assist totals can differ slightly from box-score assists (Spurs: 107 tracked vs 108 box score).
  Use tracking data for the network and say so in the visualization note.

### 2. Fourth-quarter takeover

| Endpoint | Params | Raw file |
|---|---|---|
| `teamgamelogs.TeamGameLogs` | `season_nullable`, `season_type_nullable=PLAYOFFS`, `team_id_nullable`, `period_nullable` = 1, 2, 3, 4 (one call per team per period) | `raw/teamlogs_{team}_q{n}.json` |
| `playbyplayv3.PlayByPlayV3` (optional, for comeback annotations) | `game_id` for Games 4 and 5 | `raw/pbp_{game_id}.json` |

- Filter the logs to the 5 Finals `game_id`s after loading.
- Keep `PTS, FGM, FGA, FG3M, FG3A` per team, game and quarter.
- Ignore overtime unless a Finals game went to OT. If one did, add `period_nullable=5` and label it `OT`.

### 3. Spurs two-point decline

| Endpoint | Params | Raw file |
|---|---|---|
| `leaguedashteamstats.LeagueDashTeamStats` | `season`, `measure_type_detailed_defense="Base"`, `per_mode_detailed="Totals"`; three calls: Regular Season, Playoffs, Playoffs + `opponent_team_id=NYK` (Finals) | `raw/team_{stage}.json` |
| `playergamelogs.PlayerGameLogs` | `season_nullable`, `season_type_nullable` (Regular Season and Playoffs), `team_id_nullable=SAS` (whole team, not selected players) | `raw/plog_SAS_{stage}.json` |

- Two-point fields are derived, not returned by the API:
  `FGM2 = FGM − FG3M`, `FGA2 = FGA − FG3A`, `PCT2 = FGM2 / FGA2`.
- The "Playoffs" stage **includes** the Finals (matches the storyboard: "All playoffs (including Finals)").
- For players, aggregate made and attempted totals across games before dividing. Never average per-game percentages.
- The insight is about the **whole team's** decline: `players` covers every Spurs player in every stage they played
  (games for SAS only, so players traded in or out count only for their Spurs games). Player rows must sum to the team row.
  Fox and Wembanyama are validation spot-checks, not the only players in the data.

## Processed output (D3 contract)

General rules:

- Keys in `snake_case`. Numbers stored as numbers, never strings.
- Percentages stored as **fractions 0–1** (e.g. `0.481`), formatted in D3 with `d3.format(".1%")`.
- Prefer **tidy row arrays** (one object per observation) so D3 can `d3.group`/`d3.rollup` them without reshaping.
- Teams are identified as `"NYK"` / `"SAS"`. Players are identified by `player_id`, with `player_name` alongside.
- Every file has a top-level `meta`: `{ "source": "stats.nba.com via nba_api", "season": "2025-26", "generated": "<ISO date>", "notes": "..." }`.

### `finals_games.json`
```json
{ "meta": {}, "games": [
  { "game": 1, "game_id": "...", "date": "2026-06-..", "nyk_pts": 105, "sas_pts": 95, "winner": "NYK" }
]}
```

### `pass_network.json` (d3.forceSimulation + d3.forceLink with `.id(d => d.id)`)
```json
{ "meta": {}, "teams": {
  "NYK": {
    "nodes": [ { "id": 1628973, "name": "Jalen Brunson", "ast": 23, "passes": 0 } ],
    "links": [ { "source": 1628973, "target": 0, "ast": 0, "passes": 0 } ],
    "summary": { "assist_pairs": 52, "players_5plus_ast": 8, "total_passes": 1452, "total_ast": 104 }
  },
  "SAS": { "nodes": [], "links": [], "summary": {} }
}}
```
`links` includes pairs with `ast >= 1` only. `passes` is kept for line thickness or tooltips.

### `quarters.json` (line chart: quarter on x, points on y, one line per team)
```json
{ "meta": {}, "rows": [
  { "game": 4, "game_id": "...", "team": "NYK", "quarter": 4, "pts": 32, "fgm": 0, "fga": 0, "fg3m": 0, "fg3a": 0 }
],
  "annotations": [
    { "game": 4, "deficit_entering_q4": 15, "q4_nyk": 32, "q4_sas": 16, "final": "107-106" },
    { "game": 5, "deficit_entering_q4": 7,  "q4_nyk": 29, "q4_sas": 18, "final": "94-90" }
  ]
}
```
`annotations` is **computed** from `rows`, never typed in by hand.

### `spurs_2p.json` (slope chart: stage on x, 2P% on y)
```json
{ "meta": {}, "stages": ["Regular Season", "Playoffs", "Finals"],
  "team":    [ { "stage": "Regular Season", "fgm2": 0, "fga2": 0, "pct2": 0.574, "fgm2_per_game": 29.8, "ppg": 119.8 } ],
  "players": [ { "player_id": 0, "player_name": "Victor Wembanyama", "stage": "Finals", "gp": 5, "min": 0,
                 "fgm2": 0, "fga2": 0, "pct2": 0.493, "fga2_per_game": 0, "share_fga2": 0.3,
                 "pct2_change_vs_regular": -0.097 } ]
}
```
- `players` has one row per Spurs player per stage they played in, ordered by regular-season 2-point attempts.
- `pct2` is `null` when `fga2 = 0` (use `.defined(d => d.pct2 != null)` on D3 lines).
- `share_fga2` is the player's share of the team's 2-point attempts in that stage.
  `pct2_change_vs_regular` is that stage's `pct2` minus the regular-season `pct2` (`null` for the Regular Season row).
- Finals samples are small for most players, so the chart should filter on or encode `fga2`.

## Validation targets (validate.py)

These figures are from Milestone 6. Assert them with a small tolerance (±0.1 pp for percentages, exact for counts).
If a check fails, report which number differs. **Do not change the target to make it pass.**
Either the pipeline or the original analysis is wrong, and the team needs to decide which.

| Insight | Check | Target |
|---|---|---|
| Games | Finals scores (NYK–SAS) | G1 105–95, G2 105–104, G3 111–115, G4 107–106, G5 94–90 |
| 1 | Passer→receiver pairs with ≥1 assist | NYK 52, SAS 39 |
| 1 | Players with ≥5 assists | NYK 8, SAS 6 |
| 1 | Top Knicks assisters | Brunson 23, Hart 22, Bridges 17 |
| 1 | Total passes | NYK 1452, SAS 1273 |
| 1 | Castle→Wembanyama + Fox→Wembanyama assists | 20 of SAS's 107 tracked |
| 2 | Q4 total points | NYK 131, SAS 105 |
| 2 | Q1–Q3 total points | NYK 391, SAS 405 |
| 2 | SAS FG, Q1–Q3 vs Q4 | 143/322 vs 34/101 |
| 2 | SAS 3P, Q1–Q3 vs Q4 | 54/152 vs 9/34 |
| 3 | SAS 2P% Regular / Playoffs / Finals | 57.4% / 52.8% / 48.1% |
| 3 | SAS 2PM per game, Regular / Finals | 29.8 / 22.8 |
| 3 | SAS PPG, Regular / Finals | 119.8 / 102.0 |
| 3 | Fox 2P%, Regular → Finals (spot-check) | ~58% → 40.5% |
| 3 | Wembanyama 2P%, Regular → Finals (spot-check) | ~59% → 49.3% |

Targets written as `~` are checked within ±1 pp.

Sanity checks:
- Per-team quarter points summed per game must equal the final score. The five-game totals must be NYK 522, SAS 510.
- **Whole-team coverage (insight 3):** for each stage, the Spurs player rows' `fgm2`/`fga2` must sum to the team row,
  and `share_fga2` must sum to 1.

## Rules for working in this repo

- **Never invent or hand-edit numbers** in `data/processed/`. Every value must come from `transform.py`.
- `extract.py` is the only file that calls the API. `transform.py` reads only `data/raw/`.
- All API calls go through `client.py`: `timeout=60`, sleep ~1 s between calls, 3 retries with exponential backoff,
  and skip the call if the raw file already exists (`--refresh` flag to force).
- **Run extraction locally.** stats.nba.com often blocks or hangs on cloud IPs (CI runners, Colab, cloud containers).
- If an endpoint returns empty data for 2025-26, check whether `nba_api` has a newer version of it (V2 → V3)
  before changing the approach. Note the change here.
- Run `python -m pipeline.validate` after any pipeline change and before committing processed JSON.
- Keep processed files small (tens of KB). D3 should load and render them directly, with no reshaping in the browser.
- When a definition matters for the story (tracking vs box-score assists, Playoffs including Finals),
  record it in that file's `meta.notes` so the site can show it in a caption.

## Implementation notes

- **Who gets a `PlayerDashPtPass` call:** `extract.py` also caches Finals player box scores
  (`PlayerGameLogs`, Playoffs + `opp_team_id_nullable` + Finals dates) as `raw/finals_plogs_{team}.json`.
  Only players with Finals minutes > 0 in those logs get a pass call. The logs also supply the box-score
  assist totals shown next to the tracked totals in `pass_network.json` `meta.notes`.
- **Overtime:** detected from team minutes in `finals_games.json` (none in the 2026 Finals, so periods 1–4 only).
- **Play-by-play (V3)** is used only for `max_deficit*` fields on the comeback annotations.
