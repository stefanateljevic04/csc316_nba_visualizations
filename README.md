# csc316_nba_visualizations

**Why did the Knicks win the 2026 NBA championship?** Data pipeline for the CSC316 D3 visualizations.
Project rules and the data contract are in [`static/CLAUDE_datapipeline.md`](static/CLAUDE_datapipeline.md).

## Running the pipeline

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

python -m pipeline.extract     # stats.nba.com -> data/raw/ (cached; --refresh to re-download, --skip-pbp)
python -m pipeline.transform   # data/raw/ -> data/processed/ (no network)
python -m pipeline.validate    # Milestone 6 checks + D3 contract; -v prints every check
```

Run `extract` on your own machine. stats.nba.com tends to block cloud IPs.

## Output files (`data/processed/`, loaded with `d3.json`)

All files have a `meta` block (`source`, `season`, `generated`, `notes`). Use `meta.notes` for chart captions.
Percentages are stored as fractions 0–1, so format them with `d3.format(".1%")`.

| File | Visualization | Shape |
|---|---|---|
| `finals_games.json` | Game labels and scores | `games[]`: `{game, game_id, date, home, nyk_pts, sas_pts, winner}` |
| `pass_network.json` | Force-directed passing network | `teams.NYK / teams.SAS`: `{nodes[], links[], summary}` |
| `quarters.json` | Quarter-by-quarter line chart | `rows[]` (team × game × quarter), `annotations[]`, `summary[]` (Q1–Q3 vs Q4) |
| `spurs_2p.json` | Slope chart of 2P% by stage | `stages[]`, `team[]`, `players[]`: `{stage, fgm2, fga2, pct2, ...}` |

### D3 snippets

```js
const [games, net, quarters, spurs] = await Promise.all([
  d3.json("data/processed/finals_games.json"),
  d3.json("data/processed/pass_network.json"),
  d3.json("data/processed/quarters.json"),
  d3.json("data/processed/spurs_2p.json"),
]);

// Pass network: forceLink replaces source/target ids with node objects in place,
// so clone the arrays if you draw both teams or redraw.
const { nodes, links } = net.teams.NYK;
const sim = d3.forceSimulation(nodes.map(d => ({ ...d })))
  .force("link", d3.forceLink(links.map(d => ({ ...d }))).id(d => d.id))
  .force("charge", d3.forceManyBody())
  .force("center", d3.forceCenter(width / 2, height / 2));
const width_scale = d3.scaleLinear().domain([1, d3.max(links, d => d.ast)]).range([1, 8]);

// Quarter lines: one series per team for a single game
const byGameTeam = d3.group(quarters.rows, d => d.game, d => d.team);
const g4 = byGameTeam.get(4);   // Map { "NYK" => [...], "SAS" => [...] }; use d.pts or d.cum_pts

// Slope chart
const x = d3.scalePoint().domain(spurs.stages).range([0, width]);
const y = d3.scaleLinear().domain([0.35, 0.65]).range([height, 0]);
const playerLines = d3.group(spurs.players, d => d.player_name);
const fmt = d3.format(".1%");   // fmt(0.481) -> "48.1%"
```

## Ad-hoc data pulls (`scripts/`)

Outside the shared pipeline, `scripts/nba_data.py` can pull any NBA.com stats table for exploration.

### Layout

- `scripts/nba_data.py`: pulls any NBA.com stats table into pandas / CSV
- `data/`: saved CSVs (`data/.cache/` holds raw API responses and is git-ignored)
- `images/`: sketch screenshots

### Setup

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

### Pulling data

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

### Insight: The Knicks took over in the 4th quarter (`visualizations/insight_charts/fourth_q_knicks_viz.html`)

Series total points per quarter for both teams, with the Game 4 and 5 comebacks called out.
Reads `data/processed/quarters.json` and `data/processed/finals_games.json` from the shared pipeline with `d3.json`,
so serve the repo root over HTTP (e.g. `python3 -m http.server`) and open
`http://localhost:8000/visualizations/insight_charts/fourth_q_knicks_viz.html`.

## Sketch 15 — Finals playmaking

From the repository root, with Node.js 20.19+ or 22.12+:

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite. Both teams use the same assist-to-line-width
scale. Filter by minimum assists per passer-to-scorer pair, or select a player to
inspect their outgoing and incoming assists. The SVG uses D3 to lay out the
players and scale the links, and Svelte renders the network and controls.

The view loads the checked-in `data/processed/pass_network.json` with D3.
NBA player portraits fall back to initials if the images can't load. Run
`npm run build` to generate a static build in `dist/`, and
`npm run preview` to check that build locally.
