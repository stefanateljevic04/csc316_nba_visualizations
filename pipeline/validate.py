"""Check data/processed/ against the Milestone 6 figures and the D3 contract.

    python -m pipeline.validate

Exits non-zero if any check fails. Do NOT edit a target to make a check pass:
either the pipeline or the original analysis is wrong, and the team decides which.
"""
from __future__ import annotations

import json
import sys

from . import config

PCT_TOL = 0.001        # ±0.1 percentage point
APPROX_PCT_TOL = 0.01  # ±1 pp for targets written as "~58%" in Milestone 6
MAX_FILE_KB = 100

results: list[tuple[bool, str, str]] = []


def check(ok: bool, label: str, detail: str = "") -> None:
    results.append((bool(ok), label, detail))


def eq(label: str, actual, target) -> None:
    check(actual == target, label, f"got {actual}, target {target}")


def near(label: str, actual: float | None, target: float, tol: float = PCT_TOL) -> None:
    ok = actual is not None and abs(actual - target) <= tol + 1e-9
    fmt = lambda x: "None" if x is None else f"{x:.2%}" if x <= 1 else f"{x}"
    check(ok, label, f"got {fmt(actual)}, target {fmt(target)} (±{tol:.1%})")


def load(name: str) -> dict:
    path = config.PROCESSED_DIR / name
    size_kb = path.stat().st_size / 1024
    check(size_kb <= MAX_FILE_KB, f"{name} is small enough for D3", f"{size_kb:.1f} KB")
    data = json.loads(path.read_text())
    m = data.get("meta", {})
    check(
        {"source", "season", "generated", "notes"} <= set(m) and m.get("season") == config.SEASON,
        f"{name} has meta",
        str(sorted(m)),
    )
    return data


def no_numeric_strings(name: str, obj, path="") -> None:
    """Fail if a value that should be numeric was serialized as a string."""
    bad = []

    def walk(o, p):
        if isinstance(o, dict):
            for k, v in o.items():
                walk(v, f"{p}.{k}")
        elif isinstance(o, list):
            for i, v in enumerate(o):
                walk(v, f"{p}[{i}]")
        elif isinstance(o, str) and not p.endswith(("game_id", ".final", ".notes", ".generated", ".season")):
            try:
                float(o)
                bad.append(p)
            except ValueError:
                pass

    walk(obj, path)
    check(not bad, f"{name} stores numbers as numbers", ", ".join(bad[:5]))


# ---------------------------------------------------------------- checks

def check_games(d: dict) -> None:
    targets = {1: (105, 95), 2: (105, 104), 3: (111, 115), 4: (107, 106), 5: (94, 90)}
    eq("Games: 5 Finals games", len(d["games"]), 5)
    for g in d["games"]:
        eq(f"Games: G{g['game']} score NYK-SAS", (g["nyk_pts"], g["sas_pts"]), targets.get(g["game"]))


def check_pass_network(d: dict) -> None:
    nyk, sas = d["teams"]["NYK"], d["teams"]["SAS"]
    for team, t in d["teams"].items():
        ids = {n["id"] for n in t["nodes"]}
        dangling = [l for l in t["links"] if l["source"] not in ids or l["target"] not in ids]
        check(not dangling, f"1: {team} every link endpoint is a node (d3.forceLink)", f"{len(dangling)} dangling")
        check(all(l["ast"] >= 1 for l in t["links"]), f"1: {team} links all have ast >= 1")
        eq(f"1: {team} summary.total_ast = sum of link ast", t["summary"]["total_ast"], sum(l["ast"] for l in t["links"]))

    eq("1: NYK assist pairs", nyk["summary"]["assist_pairs"], 52)
    eq("1: SAS assist pairs", sas["summary"]["assist_pairs"], 39)
    eq("1: NYK players with >=5 ast", nyk["summary"]["players_5plus_ast"], 8)
    eq("1: SAS players with >=5 ast", sas["summary"]["players_5plus_ast"], 6)
    eq("1: NYK total passes", nyk["summary"]["total_passes"], 1452)
    eq("1: SAS total passes", sas["summary"]["total_passes"], 1273)

    top = [(n["name"], n["ast"]) for n in sorted(nyk["nodes"], key=lambda n: -n["ast"])[:3]]
    eq("1: top Knicks assisters", top, [("Jalen Brunson", 23), ("Josh Hart", 22), ("Mikal Bridges", 17)])

    by_name = {n["name"]: n["id"] for n in sas["nodes"]}
    wemby = by_name.get("Victor Wembanyama")
    feeders = {by_name.get("Stephon Castle"), by_name.get("De'Aaron Fox")}
    to_wemby = sum(l["ast"] for l in sas["links"] if l["target"] == wemby and l["source"] in feeders)
    eq("1: Castle+Fox -> Wembanyama assists", to_wemby, 20)
    eq("1: SAS tracked assists", sas["summary"]["total_ast"], 107)


def check_quarters(d: dict, games: dict) -> None:
    rows = d["rows"]

    def total(team, quarters, field="pts"):
        return sum(r[field] for r in rows if r["team"] == team and r["quarter"] in quarters)

    q13, q4 = {1, 2, 3}, {4}
    eq("2: Q4 points NYK", total("NYK", q4), 131)
    eq("2: Q4 points SAS", total("SAS", q4), 105)
    eq("2: Q1-Q3 points NYK", total("NYK", q13), 391)
    eq("2: Q1-Q3 points SAS", total("SAS", q13), 405)
    eq("2: SAS FG Q1-Q3", (total("SAS", q13, "fgm"), total("SAS", q13, "fga")), (143, 322))
    eq("2: SAS FG Q4", (total("SAS", q4, "fgm"), total("SAS", q4, "fga")), (34, 101))
    eq("2: SAS 3P Q1-Q3", (total("SAS", q13, "fg3m"), total("SAS", q13, "fg3a")), (54, 152))
    eq("2: SAS 3P Q4", (total("SAS", q4, "fg3m"), total("SAS", q4, "fg3a")), (9, 34))

    # Sanity: quarters sum to the final score, five-game totals.
    all_q = {r["quarter"] for r in rows}
    for g in games["games"]:
        for team, key in (("NYK", "nyk_pts"), ("SAS", "sas_pts")):
            s = sum(r["pts"] for r in rows if r["game"] == g["game"] and r["team"] == team)
            eq(f"Sanity: G{g['game']} {team} quarters sum to final", s, g[key])
    eq("Sanity: five-game total NYK", total("NYK", all_q), 522)
    eq("Sanity: five-game total SAS", total("SAS", all_q), 510)
    eq("Sanity: 2 teams x 5 games x quarters rows", len(rows), 2 * 5 * len(all_q))

    ann = {a["game"]: a for a in d["annotations"]}
    eq("2: comeback annotations for games", sorted(ann), [4, 5])
    if 4 in ann:
        eq("2: G4 annotation", (ann[4]["deficit_entering_q4"], ann[4]["q4_nyk"], ann[4]["q4_sas"], ann[4]["final"]), (15, 32, 16, "107-106"))
    if 5 in ann:
        eq("2: G5 annotation", (ann[5]["deficit_entering_q4"], ann[5]["q4_nyk"], ann[5]["q4_sas"], ann[5]["final"]), (7, 29, 18, "94-90"))


def check_spurs_2p(d: dict) -> None:
    team = {r["stage"]: r for r in d["team"]}
    eq("3: stages", d["stages"], ["Regular Season", "Playoffs", "Finals"])
    near("3: SAS 2P% Regular Season", team["Regular Season"]["pct2"], 0.574)
    near("3: SAS 2P% Playoffs", team["Playoffs"]["pct2"], 0.528)
    near("3: SAS 2P% Finals", team["Finals"]["pct2"], 0.481)
    eq("3: SAS 2PM/game Regular Season", team["Regular Season"]["fgm2_per_game"], 29.8)
    eq("3: SAS 2PM/game Finals", team["Finals"]["fgm2_per_game"], 22.8)
    eq("3: SAS PPG Regular Season", team["Regular Season"]["ppg"], 119.8)
    eq("3: SAS PPG Finals", team["Finals"]["ppg"], 102.0)
    eq("3: SAS Finals games", team["Finals"]["gp"], 5)

    players = {(r["player_name"], r["stage"]): r["pct2"] for r in d["players"]}
    near("3: Fox 2P% Regular Season (~58%)", players.get(("De'Aaron Fox", "Regular Season")), 0.58, APPROX_PCT_TOL)
    near("3: Fox 2P% Finals", players.get(("De'Aaron Fox", "Finals")), 0.405)
    near("3: Wembanyama 2P% Regular Season (~59%)", players.get(("Victor Wembanyama", "Regular Season")), 0.59, APPROX_PCT_TOL)
    near("3: Wembanyama 2P% Finals", players.get(("Victor Wembanyama", "Finals")), 0.493)

    check(all(r["pct2"] is not None and 0 <= r["pct2"] <= 1 for r in d["team"]), "3: team percentages are fractions 0-1")
    check(all(r["pct2"] is None or 0 <= r["pct2"] <= 1 for r in d["players"]), "3: player percentages are fractions 0-1 or null")
    check(all((r["pct2"] is None) == (r["fga2"] == 0) for r in d["players"]), "3: player pct2 is null only when fga2 = 0")

    # Whole-team coverage: the player rows must add up to the team totals in every stage.
    for stage, t in team.items():
        rows = [r for r in d["players"] if r["stage"] == stage]
        eq(f"3: {stage} player 2PM/2PA sum to team", (sum(r["fgm2"] for r in rows), sum(r["fga2"] for r in rows)), (t["fgm2"], t["fga2"]))
        share = sum(r["share_fga2"] or 0 for r in rows)
        check(abs(share - 1) < 0.01, f"3: {stage} share_fga2 sums to 1", f"{share:.4f}")


def check_spurs_shots(d: dict, spurs: dict) -> None:
    """The shot locations must account for exactly the attempts and makes in spurs_2p.json."""
    shots = d["shots"]
    n = len(shots["x"])
    check(all(len(shots[k]) == n for k in ("player", "y", "made", "stage")), "3b: shot columns have equal length")
    check(set(shots["made"]) <= {0, 1}, "3b: made is 0 or 1")
    check(set(shots["stage"]) <= {0, 1, 2}, "3b: stage codes are 0, 1 or 2")
    check(all(-250 <= x <= 250 for x in shots["x"]) and all(-60 <= y <= 420 for y in shots["y"]),
          "3b: every shot lies on the half court")

    in_stage = {"Regular Season": {0}, "Playoffs": {1, 2}, "Finals": {2}}
    ids = [p["player_id"] for p in d["players"]]
    for t in spurs["team"]:
        rows = [i for i in range(n) if shots["stage"][i] in in_stage[t["stage"]]]
        eq(f"3b: {t['stage']} team 2PM/2PA match spurs_2p.json",
           (sum(shots["made"][i] for i in rows), len(rows)), (t["fgm2"], t["fga2"]))
    for name in ("De'Aaron Fox", "Victor Wembanyama"):
        for r in (r for r in spurs["players"] if r["player_name"] == name):
            pi = ids.index(r["player_id"]) if r["player_id"] in ids else -1
            rows = [i for i in range(n) if shots["player"][i] == pi and shots["stage"][i] in in_stage[r["stage"]]]
            eq(f"3b: {name} {r['stage']} 2PM/2PA match spurs_2p.json",
               (sum(shots["made"][i] for i in rows), len(rows)), (r["fgm2"], r["fga2"]))


def check_spurs_shot_details(d: dict, shots: dict) -> None:
    """Tooltip details must line up one-to-one with spurs_shots.json."""
    det, n = d["shots"], len(shots["shots"]["x"])
    check(all(len(det[k]) == n for k in ("action", "game", "period", "clock")), "3b: shot details line up with every shot")
    check(all(0 <= a < len(d["action_types"]) for a in det["action"]), "3b: every shot has a known shot type")
    check(all(0 <= g < len(d["games"]) for g in det["game"]), "3b: every shot has a known game")
    check(all(1 <= p <= 8 for p in det["period"]), "3b: periods are quarters 1-4 or overtime")
    check(all(0 <= c <= 720 for c in det["clock"]), "3b: clock is 0-720 seconds left in the period")


def main() -> int:
    games = load("finals_games.json")
    network = load("pass_network.json")
    quarters = load("quarters.json")
    spurs = load("spurs_2p.json")
    shots = load("spurs_shots.json")
    shot_details = load("spurs_shot_details.json")
    for name, d in [("finals_games.json", games), ("pass_network.json", network),
                    ("quarters.json", quarters), ("spurs_2p.json", spurs), ("spurs_shots.json", shots),
                    ("spurs_shot_details.json", shot_details)]:
        no_numeric_strings(name, d)

    check_games(games)
    check_pass_network(network)
    check_quarters(quarters, games)
    check_spurs_2p(spurs)
    check_spurs_shots(shots, spurs)
    check_spurs_shot_details(shot_details, shots)

    failed = [r for r in results if not r[0]]
    for ok, label, detail in results:
        if not ok or "-v" in sys.argv:
            print(f"{'PASS' if ok else 'FAIL'}  {label}" + (f"  ({detail})" if detail else ""))
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed.")
    if failed:
        print("Do not change the targets: decide whether the pipeline or the Milestone 6 analysis is wrong.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
