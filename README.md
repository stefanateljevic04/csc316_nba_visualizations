# csc316_nba_visualizations

**Why did the Knicks win the 2026 NBA championship?** Data pipeline for the CSC316 D3 visualizations.
Project rules and the data contract are in [`static/CLAUDE.md`](static/CLAUDE.md).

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
