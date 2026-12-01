# Against the Odds — CSC316 NBA data story

**How did the Knicks win the 2026 NBA championship?** A scrollytelling website built with Svelte 5, D3 7, and Vite, using the team's existing visualizations and checked-in NBA datasets.

The site combines the revised Prototype 2 narrative and chart layouts with the Knicks theme: badge, subway chapter numbers, jersey stripes, skyline, trophy, championship banner, and watermark. The theme is enabled by default; `?theme=default` opens the plain version for comparison. Knicks assist connections, arrowheads, and legends use a shared orange scale; Spurs use grey. Line width also encodes assist count. Gap brackets follow the active quarters: grey for the Spurs’ Q1 lead, orange for New York’s Q2/Q3 recovery and Q4 comebacks.

## Run the website

Install **Node.js 20.19+ or 22.12+** (with npm). From the repository root:

```bash
npm ci
npm run dev
```

Open the **Local** URL printed by Vite, normally **http://localhost:5173/**. If that port is occupied, Vite prints a different port. Keep the terminal running while viewing the website; stop it with `Ctrl+C`.

The homepage is the complete scrolling story. You do **not** need Python, NBA credentials, or a new data scrape to view it: all chart data is already in the repository. Serve the app with Vite instead of double-clicking `index.html`.

### Build and preview the submission version

```bash
npm run build
npm run preview
```

Open the URL printed by the preview command, normally **http://localhost:4173/csc316_nba_visualizations/**. `dist/` contains the deployable static website. Serve that entire directory with a static web server; opening `dist/index.html` directly from the filesystem will not load modules correctly.

### GitHub Pages

The public story is deployed at **https://stefanateljevic04.github.io/csc316_nba_visualizations/**.
The `Deploy NBA story to GitHub Pages` workflow builds and tests pushes to `main`, then deploys only `dist/` through the `github-pages` environment. It can also be started manually from GitHub Actions.
Production builds and `npm run preview` use `/csc316_nba_visualizations/` as the base path; `npm run dev` continues to use `/`.

The build also copies the original standalone visualizations, their datasets, and a local D3 bundle into `dist/`, so the “Go deeper” links work in the built website. The main story uses D3 from npm. The original charts use their existing D3 CDN during development; the build replaces that dependency with the local bundle. Google Fonts and NBA player portraits are optional network requests: system fonts and player initials provide fallbacks.

## Follow the story

The structure follows the selected Milestone 6 storyboard: hook → three rising insights → main message → suggested next steps.

1. **The hook:** a 4–1 Finals result, the five game scores, and a series scoring margin of just 12 points. The unverified betting odds in the sketch are not presented as sourced data.
2. **Knicks’ Chemistry:** two portrait networks share assist-width and sequential colour scales. The default story presents three factual findings: more Knicks with 5+ assists, San Antonio’s strongest repeated pairs, and the share of assists from each team’s top five pairs. Readers see their position (Finding 1 of 3), choose numbered findings directly, or use Back/Next. The final action hands off to Explore players; an Explore shortcut is available throughout.

   Explore players selects one player across the maps and shows a compact unit strip below: one square per assist, grouped by teammate. Made/received controls change direction; selecting a group isolates that directed edge. Clicking a portrait from any finding also enters Explore. A sticky mode bar names the selected player and returns readers to the finding they left, clearing exploration settings. Player selection reveals the detail panel only when needed, accounting for both the page header and mode bar. Keyboard entry places focus on the new mode controls or player details. The standalone network retains its team switching and minimum-assist filter.
3. **Knicks’ Comebacks:** the Spurs won every first quarter; New York recovered across Q2–Q4. Four scroll scenes highlight Q1, Q2–Q3, Game 4’s fourth-quarter comeback, then Game 5’s title-clinching comeback. Lines and points animate between games on a shared individual-game scale, with reduced-motion support. A read-only label shows which games the chart covers; the scroll scenes choose them.
4. **The decline:** the proposed Spurs two-point slope chart is now functional. Scrolling emphasizes the Finals and compares Fox and Wembanyama; every Spurs player is available in the selector. Attempt counts and missing values stay visible in a table, and small samples use hollow dots. The three panels form a column with a stage filter (Regular season / All playoffs / Finals only) on top; the filter chooses the stage and a click on a panel (Spurs overall / Fox / Wembanyama) chooses the player for the linked half-court shot chart beside it of every two-point attempt, marked made or missed. Its data, `data/processed/spurs_shots.json`, comes from `ShotChartDetail`; run `python -m pipeline.extract` and `python -m pipeline.transform` locally to build it.
5. **The takeaway:** shared creation, late-game execution, and declining opponent efficiency, followed by the process book's suggestions for San Antonio.
6. **Go deeper:** the other working playoff shot-clock, positional-shooting, and regular-season shot-clock charts.

Charts stay beside the narrative on desktop and above it on narrower screens. The passing comparison uses explicit scene controls; the quarter and shooting charts change with scroll position and retain their manual controls. The page includes chapter navigation, reading progress, keyboard-operable player selection, data tables, loading/error states, and reduced-motion support. The passing network preserves the process book's novel player-portrait / directional-assist view.

The original full passing-network page is still available at **http://localhost:5173/?view=playmaking** (use your actual Vite port).

## Data accuracy and scope

The story loads `data/processed/*.json` with `d3.json()`. Headlines, comparison counts, scoring margins, and percentages come from those files. Dataset notes are available at the bottom of the page. No processed numbers were changed for this website.

**Known pre-existing discrepancy:** `python3 -m pipeline.validate` currently passes **74 of 79 checks**. The five failures compare the current passing data with older Milestone 6 targets:

| Measure | Current dataset | Older target |
|---|---:|---:|
| Knicks assist connections | 53 | 52 |
| Spurs assist connections | 40 | 39 |
| Knicks total passes | 1,462 | 1,452 |
| Spurs total passes | 1,286 | 1,273 |
| Spurs tracked assists | 108 | 107 |

The website uses the current dataset (including 103 Knicks tracked assists) rather than repeating the earlier figures. Reconcile these differences in the process book before the final submission; do not change validation targets simply to make the check pass. Tracked assists and box-score assists are separate measures.

“Team chemistry,” “experience,” and “pressure management” remain the storyboard's interpretations. These charts show descriptive patterns, not a causal test of those ideas. The all-playoffs shooting stage includes the Finals.

## Website files

| File | Purpose |
|---|---|
| `src/App.svelte` | Story, data-derived text, navigation, game scores, sources |
| `src/ScrollChapter.svelte` | Sticky layout and scroll-driven narrative steps |
| `src/NetworkStory.svelte` | Guided findings, exploration state, sticky mode bar, and return navigation |
| `src/TeamNetwork.svelte` | Portrait network with directional player/pair highlighting |
| `src/AssistPartners.svelte` | Compact assist-unit strip, made/received controls, and conditional panel reveal |
| `src/assist-explorer.js` | Shared directional-link selection and player summaries |
| `src/QuarterStory.svelte` | Series/game quarter scoring with D3 scales and paths |
| `src/ShootingStory.svelte` | Team/player two-point shooting with D3 scales and paths |
| `src/story-data.js` | Parallel, abortable loading of the four processed JSON files |
| `src/story.css` | Responsive editorial design and reduced-motion styles |
| `scripts/copy-static.mjs` | Package original charts, data, and local D3 into `dist/` |

For a code submission, include source files, `package.json`, `package-lock.json`, and the checked-in data. Omit `node_modules/` and virtual environments; teammates can recreate dependencies with `npm ci`. This website change does not modify the process-book PDF or assemble the team's final submission ZIP.

Project pipeline rules and the data contract are in [`static/CLAUDE_datapipeline.md`](static/CLAUDE_datapipeline.md).

Check assist direction, reciprocal pairs, zero-assist players, and reconciliation against the checked-in data with `node --test tests/assist-explorer.test.mjs`. Run `npm run build` to check the Svelte production build.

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
With Vite running, open `/visualizations/shot_clock_pressure/index.html`. URL options for screenshots: `?theme=light|dark`, `?view=combined|multiples|table`.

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
