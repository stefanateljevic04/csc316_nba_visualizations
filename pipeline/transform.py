"""Build the D3-ready JSON files in data/processed/ from the cached data/raw/ files.

Reads only data/raw/ (never calls the API).

    python -m pipeline.transform
"""
from __future__ import annotations

import json
import re
from datetime import date

import pandas as pd

from . import config
from .client import frame, load_raw, raw_path

STAGES = ["Regular Season", "Playoffs", "Finals"]


# ---------------------------------------------------------------- helpers

def meta(notes: str) -> dict:
    return {
        "source": config.SOURCE,
        "season": config.SEASON,
        "generated": date.today().isoformat(),
        "notes": notes,
    }


def write(name: str, obj: dict, compact: bool = False) -> None:
    """compact=True drops indentation so large per-shot files stay small enough for D3."""
    config.PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    path = config.PROCESSED_DIR / name
    text = json.dumps(obj, separators=(",", ":"), ensure_ascii=False) if compact else json.dumps(obj, indent=2, ensure_ascii=False)
    path.write_text(text + "\n")
    print(f"  wrote {path.relative_to(config.ROOT)} ({path.stat().st_size / 1024:.1f} KB)")


def pct(made: float, att: float) -> float | None:
    return round(made / att, 4) if att else None


def as_int(x) -> int:
    return int(round(float(x)))


def two_point(df: pd.DataFrame) -> tuple[int, int]:
    """Aggregate made/attempted 2-pointers over rows (never averages percentages)."""
    fgm2 = as_int(df["FGM"].sum() - df["FG3M"].sum())
    fga2 = as_int(df["FGA"].sum() - df["FG3A"].sum())
    return fgm2, fga2


# ---------------------------------------------------------------- 0. Finals games

def finals_games() -> pd.DataFrame:
    """One row per Finals game (NYK perspective) with game number, date and both scores."""
    df = frame(load_raw("finals_games"), "LeagueGameFinderResults")
    df = df.sort_values("GAME_DATE").reset_index(drop=True)
    df["game"] = df.index + 1
    df["nyk_pts"] = df["PTS"].astype(int)
    df["sas_pts"] = (df["PTS"] - df["PLUS_MINUS"]).round().astype(int)
    df["nyk_home"] = df["MATCHUP"].str.contains("vs.")
    return df


def build_games(games: pd.DataFrame) -> dict:
    rows = [
        {
            "game": int(g.game),
            "game_id": g.GAME_ID,
            "date": g.GAME_DATE[:10],
            "home": "NYK" if g.nyk_home else "SAS",
            "nyk_pts": int(g.nyk_pts),
            "sas_pts": int(g.sas_pts),
            "winner": "NYK" if g.WL == "W" else "SAS",
        }
        for g in games.itertuples()
    ]
    return {
        "meta": meta(
            "2026 NBA Finals, New York Knicks vs San Antonio Spurs. Games numbered 1-5 by date. "
            "SAS score derived as NYK PTS - PLUS_MINUS."
        ),
        "date_from": rows[0]["date"],
        "date_to": rows[-1]["date"],
        "games": rows,
    }


# ---------------------------------------------------------------- 1. Playmaking network

def build_pass_network() -> dict:
    teams = {}
    for team in config.TEAM_IDS:
        box = frame(load_raw(f"finals_plogs_{team}"), "PlayerGameLogs")
        roster = frame(load_raw(f"roster_{team}"), "CommonTeamRoster").set_index("PLAYER_ID")
        per_player = box.groupby("PLAYER_ID").agg(
            name=("PLAYER_NAME", "first"),
            min=("MIN", "sum"),
            gp=("GAME_ID", "nunique"),
            box_ast=("AST", "sum"),
        )
        per_player = per_player[per_player["min"] > 0]

        # Links come ONLY from PassesMade; PassesReceived would double-count every pair.
        made = []
        for pid in per_player.index:
            path = raw_path(f"pass_{team}_{pid}")
            if not path.exists():
                raise FileNotFoundError(f"{path} missing; re-run extract")
            df = frame(load_raw(f"pass_{team}_{pid}"), "PassesMade")
            if not df.empty:
                made.append(df)
        made = pd.concat(made, ignore_index=True)
        pairs = (
            made.groupby(["PLAYER_ID", "PASS_TEAMMATE_PLAYER_ID"], as_index=False)[["PASS", "AST"]]
            .sum()
            .rename(columns={"PLAYER_ID": "source", "PASS_TEAMMATE_PLAYER_ID": "target"})
        )

        made_by = pairs.groupby("source")[["PASS", "AST"]].sum()
        recv_by = pairs.groupby("target")[["PASS", "AST"]].sum()

        node_ids = set(per_player.index) | set(pairs["source"]) | set(pairs["target"])
        nodes = []
        for pid in sorted(node_ids):
            pid = int(pid)
            info = per_player.loc[pid] if pid in per_player.index else None
            name = info["name"] if info is not None else roster.loc[pid, "PLAYER"]
            nodes.append({
                "id": pid,
                "name": name,
                "position": roster.loc[pid, "POSITION"] if pid in roster.index else None,
                "min": round(float(info["min"]), 1) if info is not None else 0.0,
                "gp": int(info["gp"]) if info is not None else 0,
                "ast": as_int(made_by["AST"].get(pid, 0)),
                "passes": as_int(made_by["PASS"].get(pid, 0)),
                "ast_received": as_int(recv_by["AST"].get(pid, 0)),
                "passes_received": as_int(recv_by["PASS"].get(pid, 0)),
                "box_ast": as_int(info["box_ast"]) if info is not None else 0,
            })
        nodes.sort(key=lambda n: (-n["ast"], -n["passes"]))

        linked = pairs[pairs["AST"] >= 1].sort_values(["AST", "PASS"], ascending=False)
        links = [
            {"source": int(r.source), "target": int(r.target), "ast": as_int(r.AST), "passes": as_int(r.PASS)}
            for r in linked.itertuples()
        ]

        teams[team] = {
            "nodes": nodes,
            "links": links,
            "summary": {
                "assist_pairs": len(links),
                "players_5plus_ast": sum(n["ast"] >= 5 for n in nodes),
                "total_passes": as_int(pairs["PASS"].sum()),
                "total_ast": as_int(pairs["AST"].sum()),
                "box_score_ast": as_int(per_player["box_ast"].sum()),
                "players": len(nodes),
            },
        }

    n, s = teams["NYK"]["summary"], teams["SAS"]["summary"]
    return {
        "meta": meta(
            "Finals games only (Playoffs vs opponent, Finals date range). Built from NBA player-tracking "
            "pass data (PlayerDashPtPass, PassesMade only, so each passer->receiver pair is counted once). "
            f"Tracked assists can differ slightly from box-score assists: NYK {n['total_ast']} tracked vs "
            f"{n['box_score_ast']} box score, SAS {s['total_ast']} tracked vs {s['box_score_ast']} box score. "
            "links include pairs with ast >= 1; passes is the total passes from source to target. "
            "Node ast/passes = made by that player; *_received = received from teammates."
        ),
        "teams": teams,
    }


# ---------------------------------------------------------------- 2. Fourth-quarter takeover

def quarter_label(q: int) -> str:
    return "OT" if q == 5 else f"Q{q}"


def clock_label(iso_clock: str) -> str:
    """'PT05M12.00S' -> '5:12'."""
    m = re.match(r"PT(\d+)M(\d+)(?:\.\d+)?S", iso_clock or "")
    return f"{int(m.group(1))}:{int(m.group(2)):02d}" if m else iso_clock


def largest_deficit(game_id: str, nyk_home: bool) -> dict | None:
    """Largest NYK deficit in a game from cached play-by-play (None if not extracted)."""
    if not raw_path(f"pbp_{game_id}").exists():
        return None
    actions = pd.DataFrame(load_raw(f"pbp_{game_id}")["response"]["game"]["actions"])
    actions = actions[(actions["scoreHome"] != "") & (actions["scoreAway"] != "")].copy()
    home, away = actions["scoreHome"].astype(int), actions["scoreAway"].astype(int)
    actions["nyk_margin"] = (home - away) if nyk_home else (away - home)
    worst = actions.loc[actions["nyk_margin"].idxmin()]
    return {
        "max_deficit": int(-worst["nyk_margin"]),
        "max_deficit_quarter": int(worst["period"]),
        "max_deficit_clock": clock_label(worst["clock"]),
    }


def build_quarters(games: pd.DataFrame) -> dict:
    game_no = dict(zip(games["GAME_ID"], games["game"]))
    periods = sorted(
        int(p.stem.rsplit("_q", 1)[1]) for p in config.RAW_DIR.glob("teamlogs_NYK_q*.json")
    )

    frames = []
    for team in config.TEAM_IDS:
        for q in periods:
            df = frame(load_raw(f"teamlogs_{team}_q{q}"), "TeamGameLogs")
            df = df[df["GAME_ID"].isin(game_no)].copy()
            df["team"], df["quarter"] = team, q
            frames.append(df)
    logs = pd.concat(frames, ignore_index=True)
    logs["game"] = logs["GAME_ID"].map(game_no)
    logs = logs.sort_values(["game", "team", "quarter"])
    logs["cum_pts"] = logs.groupby(["game", "team"])["PTS"].cumsum()

    rows = [
        {
            "game": int(r.game),
            "game_id": r.GAME_ID,
            "team": r.team,
            "quarter": int(r.quarter),
            "quarter_label": quarter_label(int(r.quarter)),
            "pts": int(r.PTS),
            "cum_pts": int(r.cum_pts),
            "fgm": int(r.FGM),
            "fga": int(r.FGA),
            "fg3m": int(r.FG3M),
            "fg3a": int(r.FG3A),
        }
        for r in logs.itertuples()
    ]

    # Annotations: games NYK won after trailing entering Q4. Computed from rows only.
    pts = logs.pivot_table(index=["game", "quarter"], columns="team", values="PTS", aggfunc="sum")
    annotations = []
    for g in games.itertuples():
        gp = pts.loc[g.game]
        thru_q3 = gp.loc[gp.index <= 3].sum()
        deficit = int(thru_q3["SAS"] - thru_q3["NYK"])
        if deficit > 0 and g.WL == "W":
            note = {
                "game": int(g.game),
                "game_id": g.GAME_ID,
                "deficit_entering_q4": deficit,
                "q4_nyk": int(gp.loc[4, "NYK"]),
                "q4_sas": int(gp.loc[4, "SAS"]),
                "final": f"{int(g.nyk_pts)}-{int(g.sas_pts)}",
            }
            extra = largest_deficit(g.GAME_ID, bool(g.nyk_home))
            if extra:
                note.update(extra)
            annotations.append(note)

    totals = logs.assign(span=logs["quarter"].map(lambda q: "q4" if q == 4 else ("q1_q3" if q <= 3 else "ot")))
    totals = totals.groupby(["team", "span"])[["PTS", "FGM", "FGA", "FG3M", "FG3A"]].sum()
    summary = [
        {
            "team": team,
            "span": span,
            "pts": int(t.PTS),
            "fgm": int(t.FGM),
            "fga": int(t.FGA),
            "fg_pct": pct(t.FGM, t.FGA),
            "fg3m": int(t.FG3M),
            "fg3a": int(t.FG3A),
            "fg3_pct": pct(t.FG3M, t.FG3A),
        }
        for (team, span), t in totals.iterrows()
    ]

    return {
        "meta": meta(
            "Finals games only. Team box score by quarter (TeamGameLogs with period filter). "
            "cum_pts is the running score at the end of each quarter. annotations list games the Knicks "
            "won after trailing entering Q4, computed from rows; max_deficit comes from play-by-play. "
            "summary totals all five games, split Q1-Q3 vs Q4."
            + (" Overtime is included as quarter 5 (label OT)." if 5 in periods else " No Finals game went to overtime.")
        ),
        "rows": rows,
        "annotations": annotations,
        "summary": summary,
    }


# ---------------------------------------------------------------- 3. Spurs two-point decline

def build_spurs_2p(games: pd.DataFrame) -> dict:
    finals_ids = set(games["GAME_ID"])

    team_rows = []
    for stage, raw in zip(STAGES, ["team_regular", "team_playoffs", "team_finals"]):
        df = frame(load_raw(raw), "LeagueDashTeamStats")
        sas = df[df["TEAM_ID"] == config.SAS]
        if len(sas) != 1:
            raise ValueError(f"{raw}: expected one SAS row, got {len(sas)}")
        fgm2, fga2 = two_point(sas)
        gp = int(sas["GP"].iloc[0])
        team_rows.append({
            "team": "SAS",
            "stage": stage,
            "gp": gp,
            "fgm2": fgm2,
            "fga2": fga2,
            "pct2": pct(fgm2, fga2),
            "fgm2_per_game": round(fgm2 / gp, 1),
            "fga2_per_game": round(fga2 / gp, 1),
            "ppg": round(float(sas["PTS"].iloc[0]) / gp, 1),
        })

    # Every Spurs player, every stage they played in (games for SAS only).
    regular = frame(load_raw("plog_SAS_regular"), "PlayerGameLogs")
    playoffs = frame(load_raw("plog_SAS_playoffs"), "PlayerGameLogs")
    finals = playoffs[playoffs["GAME_ID"].isin(finals_ids)]
    stage_logs = dict(zip(STAGES, [regular, playoffs, finals]))

    per_stage = {}
    for stage, df in stage_logs.items():
        df = df.assign(FGM2=df["FGM"] - df["FG3M"], FGA2=df["FGA"] - df["FG3A"])
        per_stage[stage] = df.groupby("PLAYER_ID").agg(
            player_name=("PLAYER_NAME", "first"),
            gp=("GAME_ID", "nunique"),
            min=("MIN", "sum"),
            fgm2=("FGM2", "sum"),
            fga2=("FGA2", "sum"),
        )

    # Order players by regular-season 2P volume so the busiest shooters come first.
    order = per_stage["Regular Season"]["fga2"].sort_values(ascending=False).index.tolist()
    order += [pid for s in STAGES[1:] for pid in per_stage[s].index if pid not in order]
    order = list(dict.fromkeys(order))

    player_rows = []
    for pid in order:
        reg = per_stage["Regular Season"]
        reg_pct = pct(reg.loc[pid, "fgm2"], reg.loc[pid, "fga2"]) if pid in reg.index else None
        for stage in STAGES:
            agg = per_stage[stage]
            if pid not in agg.index:
                continue
            p = agg.loc[pid]
            team_fga2 = agg["fga2"].sum()
            pct2 = pct(p["fgm2"], p["fga2"])
            player_rows.append({
                "player_id": int(pid),
                "player_name": p["player_name"],
                "stage": stage,
                "gp": int(p["gp"]),
                "min": round(float(p["min"]), 1),
                "fgm2": as_int(p["fgm2"]),
                "fga2": as_int(p["fga2"]),
                "pct2": pct2,
                "fga2_per_game": round(float(p["fga2"]) / p["gp"], 1),
                "share_fga2": pct(p["fga2"], team_fga2),
                "pct2_change_vs_regular": (
                    round(pct2 - reg_pct, 4) if pct2 is not None and reg_pct is not None and stage != "Regular Season" else None
                ),
            })

    return {
        "meta": meta(
            "San Antonio two-point shooting by stage. 2P is derived: fgm2 = FGM - FG3M, fga2 = FGA - FG3A, "
            "pct2 = fgm2 / fga2 (fraction 0-1). 'Playoffs' includes the Finals. Finals = playoff games vs NYK. "
            "players lists every Spurs player in every stage they played (games for SAS only), ordered by "
            "regular-season 2-point attempts. Player percentages aggregate makes and attempts across games; "
            "per-game percentages are never averaged. pct2 is null when a player had no 2-point attempts. "
            "share_fga2 = player's share of the team's 2-point attempts in that stage. "
            "pct2_change_vs_regular = stage pct2 minus regular-season pct2. "
            "Small samples (low fga2) are noisy, so filter on fga2 before comparing players."
        ),
        "stages": STAGES,
        "team": team_rows,
        "players": player_rows,
    }


# ---------------------------------------------------------------- 3b. Spurs shot locations

SHOT_STAGE_CODES = {"Regular Season": 0, "Playoffs": 1, "Finals": 2}


def build_spurs_shots(games: pd.DataFrame) -> tuple[dict, dict]:
    """One entry per Spurs two-point attempt: who took it, where, the result, and the stage.
    Stored column-wise (one array per field) so ~5,400 shots stay under the D3 size limit.
    Returns (shots, details): details holds the tooltip fields in a second file, in the same order."""
    finals_ids = set(games["GAME_ID"])
    frames = []
    for stage, raw in (("Regular Season", "shots_SAS_regular"), ("Playoffs", "shots_SAS_playoffs")):
        df = frame(load_raw(raw), "Shot_Chart_Detail")
        df = df[(df["TEAM_ID"] == config.SAS) & (df["SHOT_TYPE"] == "2PT Field Goal")].copy()
        df["stage_code"] = SHOT_STAGE_CODES[stage]
        if stage == "Playoffs":
            df.loc[df["GAME_ID"].isin(finals_ids), "stage_code"] = SHOT_STAGE_CODES["Finals"]
        frames.append(df)
    shots = pd.concat(frames, ignore_index=True).sort_values(["GAME_ID", "GAME_EVENT_ID"])

    players = (shots.groupby("PLAYER_ID")["PLAYER_NAME"].first()
               .loc[shots["PLAYER_ID"].value_counts().index])  # busiest shooters first
    index = {pid: i for i, pid in enumerate(players.index)}

    shot_data = {
        "meta": meta(
            "Every San Antonio two-point field-goal attempt (SHOT_TYPE = '2PT Field Goal') from ShotChartDetail. "
            "Columns are parallel arrays: shots.player[i] indexes players; shots.x / shots.y are LOC_X / LOC_Y in "
            "tenths of a foot with the basket at (0, 0) and y increasing away from the baseline; shots.made is 1 or 0; "
            "shots.stage is 0 = regular season, 1 = playoffs before the Finals, 2 = Finals (playoff games vs NYK). "
            "'All playoffs' = stage >= 1, matching spurs_2p.json where 'Playoffs' includes the Finals. "
            "Shot-clock time is not available per shot and is not included. "
            "Tooltip details for the same shots, in the same order, are in spurs_shot_details.json."
        ),
        "stages": STAGES,
        "players": [{"player_id": int(pid), "player_name": name} for pid, name in players.items()],
        "shots": {
            "player": [index[pid] for pid in shots["PLAYER_ID"]],
            "x": [as_int(v) for v in shots["LOC_X"]],
            "y": [as_int(v) for v in shots["LOC_Y"]],
            "made": [as_int(v) for v in shots["SHOT_MADE_FLAG"]],
            "stage": [int(v) for v in shots["stage_code"]],
        },
    }

    # Shot details. Repeated text (shot types, zones, games) is stored once and referenced by index.
    actions = shots["ACTION_TYPE"].value_counts().index.tolist()
    action_index = {a: i for i, a in enumerate(actions)}
    zones = shots["SHOT_ZONE_BASIC"].value_counts().index.tolist()
    zone_index = {zone: i for i, zone in enumerate(zones)}
    game_rows = shots.drop_duplicates("GAME_ID")[["GAME_ID", "GAME_DATE", "HTM", "VTM"]]
    game_list = []
    for g in game_rows.itertuples(index=False):
        home = g.HTM == "SAS"
        game_list.append({
            "game_id": g.GAME_ID,
            "date": f"{g.GAME_DATE[:4]}-{g.GAME_DATE[4:6]}-{g.GAME_DATE[6:8]}",
            "opponent": g.VTM if home else g.HTM,
            "home": bool(home),
        })
    game_index = {g["game_id"]: i for i, g in enumerate(game_list)}

    details = {
        "meta": meta(
            "Tooltip details for spurs_shots.json; shots.* arrays are parallel to (same order as) that file's. "
            "shots.action indexes action_types (NBA.com ACTION_TYPE, e.g. 'Driving Layup Shot'); "
            "shots.zone indexes zones (NBA.com SHOT_ZONE_BASIC); shots.distance is SHOT_DISTANCE in feet; "
            "shots.event_id is GAME_EVENT_ID within its game. Zone comparisons use the same player and "
            "NBA basic zone across all opponents; Playoffs includes the Finals. "
            "shots.game indexes games (date, opponent, and whether San Antonio was at home); "
            "shots.period is the quarter (5+ = overtime); shots.clock is the seconds left in that period."
        ),
        "action_types": actions,
        "zones": zones,
        "games": game_list,
        "shots": {
            "action": [action_index[a] for a in shots["ACTION_TYPE"]],
            "zone": [zone_index[zone] for zone in shots["SHOT_ZONE_BASIC"]],
            "distance": [as_int(v) for v in shots["SHOT_DISTANCE"]],
            "event_id": [as_int(v) for v in shots["GAME_EVENT_ID"]],
            "game": [game_index[g] for g in shots["GAME_ID"]],
            "period": [int(v) for v in shots["PERIOD"]],
            "clock": [int(m) * 60 + int(sec) for m, sec in zip(shots["MINUTES_REMAINING"], shots["SECONDS_REMAINING"])],
        },
    }
    return shot_data, details

# ---------------------------------------------------------------- main

def main():
    print("Transforming data/raw -> data/processed")
    games = finals_games()
    write("finals_games.json", build_games(games))
    write("pass_network.json", build_pass_network())
    write("quarters.json", build_quarters(games))
    write("spurs_2p.json", build_spurs_2p(games))
    shot_data, shot_details = build_spurs_shots(games)
    write("spurs_shots.json", shot_data, compact=True)
    write("spurs_shot_details.json", shot_details, compact=True)
    print("Done. Next: python -m pipeline.validate")


if __name__ == "__main__":
    main()
