"""Pull every raw dataset the pipeline needs from stats.nba.com into data/raw/.

This is the only module that calls the API. Calls already cached in data/raw/
are skipped; pass --refresh to re-download everything.

    python -m pipeline.extract [--refresh] [--skip-pbp]

Run this locally: stats.nba.com often blocks or hangs on cloud IPs.
"""
from __future__ import annotations

import argparse
from datetime import datetime

from nba_api.stats.endpoints import (
    commonteamroster,
    leaguedashteamstats,
    leaguegamefinder,
    playbyplayv3,
    playerdashptpass,
    playergamelogs,
    shotchartdetail,
    teamgamelogs,
)

from . import config
from .client import fetch, frame

# Team minutes above regulation (5 players x 48 min = 240, plus rounding) mean OT.
REGULATION_TEAM_MIN = 242


def api_date(iso: str) -> str:
    """'2026-06-03' -> '06/03/2026' (format stats.nba.com expects for date filters)."""
    return datetime.strptime(iso[:10], "%Y-%m-%d").strftime("%m/%d/%Y")


def extract_finals_games(refresh: bool):
    print("[0] Finals games")
    payload = fetch(
        leaguegamefinder.LeagueGameFinder,
        "finals_games",
        refresh,
        player_or_team_abbreviation="T",
        team_id_nullable=config.NYK,
        vs_team_id_nullable=config.SAS,
        season_nullable=config.SEASON,
        season_type_nullable=config.PLAYOFFS,
    )
    games = frame(payload, "LeagueGameFinderResults").sort_values("GAME_DATE")
    if len(games) != 5:
        raise RuntimeError(f"expected 5 Finals games, found {len(games)}")
    has_ot = bool((games["MIN"] > REGULATION_TEAM_MIN).any())
    date_from = api_date(games["GAME_DATE"].iloc[0])
    date_to = api_date(games["GAME_DATE"].iloc[-1])
    print(f"  Finals {date_from} – {date_to}, overtime: {has_ot}")
    return games, date_from, date_to, has_ot


def extract_rosters(refresh: bool):
    print("[1] Rosters")
    for team, team_id in config.TEAM_IDS.items():
        fetch(commonteamroster.CommonTeamRoster, f"roster_{team}", refresh,
              team_id=team_id, season=config.SEASON)


def extract_finals_player_logs(refresh: bool, date_from: str, date_to: str) -> dict:
    """Per-player Finals box scores; used to know who logged Finals minutes
    and to compare tracked vs box-score assists."""
    print("[1] Finals player box scores")
    minutes = {}
    for team, team_id in config.TEAM_IDS.items():
        payload = fetch(
            playergamelogs.PlayerGameLogs,
            f"finals_plogs_{team}",
            refresh,
            season_nullable=config.SEASON,
            season_type_nullable=config.PLAYOFFS,
            team_id_nullable=team_id,
            opp_team_id_nullable=config.TEAM_IDS[config.OPPONENT[team]],
            date_from_nullable=date_from,
            date_to_nullable=date_to,
        )
        logs = frame(payload, "PlayerGameLogs")
        minutes[team] = logs.groupby("PLAYER_ID")["MIN"].sum()
    return minutes


def extract_passes(refresh: bool, date_from: str, date_to: str, finals_minutes: dict):
    print("[1] Player pass tracking (Finals)")
    for team, team_id in config.TEAM_IDS.items():
        mins = finals_minutes[team]
        played = sorted(int(pid) for pid, m in mins.items() if m > 0)
        print(f"  {team}: {len(played)} players with Finals minutes")
        for player_id in played:
            fetch(
                playerdashptpass.PlayerDashPtPass,
                f"pass_{team}_{player_id}",
                refresh,
                team_id=team_id,
                player_id=player_id,
                season=config.SEASON,
                season_type_all_star=config.PLAYOFFS,
                per_mode_simple="Totals",
                opponent_team_id=config.TEAM_IDS[config.OPPONENT[team]],
                date_from_nullable=date_from,
                date_to_nullable=date_to,
            )


def extract_quarters(refresh: bool, has_ot: bool):
    print("[2] Team game logs by period")
    periods = [1, 2, 3, 4] + ([5] if has_ot else [])
    for team, team_id in config.TEAM_IDS.items():
        for period in periods:
            fetch(
                teamgamelogs.TeamGameLogs,
                f"teamlogs_{team}_q{period}",
                refresh,
                season_nullable=config.SEASON,
                season_type_nullable=config.PLAYOFFS,
                team_id_nullable=team_id,
                period_nullable=period,
            )


def extract_pbp(refresh: bool, games):
    print("[2] Play-by-play for Games 4 and 5")
    for game_id in games["GAME_ID"].iloc[3:5]:
        fetch(playbyplayv3.PlayByPlayV3, f"pbp_{game_id}", refresh, game_id=game_id)


def extract_two_point(refresh: bool, date_from: str, date_to: str):
    print("[3] Team totals by stage")
    base = dict(season=config.SEASON, measure_type_detailed_defense="Base", per_mode_detailed="Totals")
    fetch(leaguedashteamstats.LeagueDashTeamStats, "team_regular", refresh,
          season_type_all_star=config.REGULAR, **base)
    fetch(leaguedashteamstats.LeagueDashTeamStats, "team_playoffs", refresh,
          season_type_all_star=config.PLAYOFFS, **base)
    fetch(leaguedashteamstats.LeagueDashTeamStats, "team_finals", refresh,
          season_type_all_star=config.PLAYOFFS, opponent_team_id=config.NYK,
          date_from_nullable=date_from, date_to_nullable=date_to, **base)

    print("[3] Spurs player game logs (whole team)")
    # One call per stage returns every player's games for SAS. Games a player
    # played for another team (before a trade) are excluded by the team filter.
    for stage, season_type in (("regular", config.REGULAR), ("playoffs", config.PLAYOFFS)):
        fetch(playergamelogs.PlayerGameLogs, f"plog_SAS_{stage}", refresh,
              season_nullable=config.SEASON, season_type_nullable=season_type,
              team_id_nullable=config.SAS)


def extract_spurs_shots(refresh: bool):
    """Every Spurs field-goal attempt with its court location (LOC_X, LOC_Y) and result.
    player_id=0 with a team_id returns the whole team. Finals shots are picked out of the
    playoff file by GAME_ID in transform.py. Shot-clock time is not part of this endpoint."""
    print("[3] Spurs shot locations")
    for stage, season_type in (("regular", config.REGULAR), ("playoffs", config.PLAYOFFS)):
        fetch(shotchartdetail.ShotChartDetail, f"shots_SAS_{stage}", refresh,
              team_id=config.SAS, player_id=0, context_measure_simple="FGA",
              season_nullable=config.SEASON, season_type_all_star=season_type)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--refresh", action="store_true", help="re-download files already in data/raw/")
    parser.add_argument("--skip-pbp", action="store_true", help="skip the optional play-by-play calls")
    args = parser.parse_args()

    games, date_from, date_to, has_ot = extract_finals_games(args.refresh)
    extract_rosters(args.refresh)
    finals_minutes = extract_finals_player_logs(args.refresh, date_from, date_to)
    extract_passes(args.refresh, date_from, date_to, finals_minutes)
    extract_quarters(args.refresh, has_ot)
    if not args.skip_pbp:
        extract_pbp(args.refresh, games)
    extract_two_point(args.refresh, date_from, date_to)
    extract_spurs_shots(args.refresh)
    print("Done. Next: python -m pipeline.transform")


if __name__ == "__main__":
    main()
