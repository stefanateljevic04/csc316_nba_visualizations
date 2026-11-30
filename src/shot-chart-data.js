// Stage codes in spurs_shots.json: 0 = regular season, 1 = playoffs before the Finals, 2 = Finals.
// 'Playoffs' includes the Finals, matching spurs_2p.json and the slope chart.
export const STAGE_CODES = { 'Regular Season': [0], Playoffs: [1, 2], Finals: [2] };

// Filtering (not highlighting): returns only the shots in the chosen stage and, if given, by one player.
export function shotsFor(data, stage, playerId = null) {
  if (!data) return [];
  const codes = STAGE_CODES[stage] ?? [];
  const { shots, players } = data;
  const playerIndex = playerId == null ? null : players.findIndex(player => player.player_id === playerId);
  const selected = [];
  for (let i = 0; i < shots.x.length; i++) {
    if (!codes.includes(shots.stage[i])) continue;
    if (playerIndex != null && shots.player[i] !== playerIndex) continue;
    selected.push({ id: i, x: shots.x[i], y: shots.y[i], made: shots.made[i] === 1, player: players[shots.player[i]]?.player_name });
  }
  return selected;
}

// Keep other opponents as context without including them in the court's hit testing.
// Shot ids retain the original array position, including after stage/player filtering.
export function shotLayers(shots, details, opponent = null) {
  if (opponent == null) return { focus: shots, context: [] };
  const focus = [], context = [];
  for (const shot of shots) {
    const game = details?.games?.[details.shots?.game?.[shot.id]];
    (game?.opponent === opponent ? focus : context).push(shot);
  }
  return { focus, context };
}

// Tooltip text for one shot, from spurs_shot_details.json (same order as spurs_shots.json).
const sentenceCase = text => text.charAt(0) + text.slice(1).toLowerCase();
const periodLabel = period => period <= 4 ? `Q${period}` : period === 5 ? 'OT' : `${period - 4}OT`;

export function shotDetail(details, id) {
  if (!details) return null;
  const { shots, action_types, games } = details;
  const game = games[shots.game[id]];
  const date = new Date(`${game.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const clock = shots.clock[id];
  return {
    shotType: sentenceCase(action_types[shots.action[id]]),
    game: `${date}, ${game.home ? 'vs' : 'at'} ${game.opponent}`,
    gameTime: `${periodLabel(shots.period[id])}, ${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')} left`,
  };
}
