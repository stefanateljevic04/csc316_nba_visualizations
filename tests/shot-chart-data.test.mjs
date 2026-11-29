import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { shotsFor, shotDetail } from '../src/shot-chart-data.js';

// Two players; stage 0 = regular season, 1 = playoffs before the Finals, 2 = Finals.
const fixture = {
  players: [{ player_id: 10, player_name: 'A' }, { player_id: 20, player_name: 'B' }],
  shots: { player: [0, 0, 1, 1, 0], x: [1, 2, 3, 4, 5], y: [9, 8, 7, 6, 5], made: [1, 0, 1, 1, 0], stage: [0, 1, 2, 2, 2] },
};

test('stages filter shots, with All playoffs including the Finals', () => {
  assert.deepEqual(shotsFor(fixture, 'Regular Season').map(d => d.id), [0]);
  assert.deepEqual(shotsFor(fixture, 'Playoffs').map(d => d.id), [1, 2, 3, 4]);
  assert.deepEqual(shotsFor(fixture, 'Finals').map(d => d.id), [2, 3, 4]);
});

test('a selected player keeps only that player\'s shots, and an unknown player has none', () => {
  assert.deepEqual(shotsFor(fixture, 'Finals', 20).map(d => d.id), [2, 3]);
  assert.deepEqual(shotsFor(fixture, 'Finals', 99), []);
  assert.deepEqual(shotsFor(null, 'Finals'), []);
  assert.deepEqual(shotsFor(fixture, 'Finals', 10)[0], { id: 4, x: 5, y: 5, made: false, player: 'A' });
});

const shotsPath = new URL('../data/processed/spurs_shots.json', import.meta.url);
test('built shot data matches the two-point totals in the slope chart', { skip: !existsSync(shotsPath) && 'run the pipeline to build spurs_shots.json' }, () => {
  const shots = JSON.parse(readFileSync(shotsPath));
  const spurs = JSON.parse(readFileSync(new URL('../data/processed/spurs_2p.json', import.meta.url)));
  for (const row of spurs.team) {
    const selected = shotsFor(shots, row.stage);
    assert.equal(selected.length, row.fga2, `${row.stage} attempts`);
    assert.equal(selected.filter(d => d.made).length, row.fgm2, `${row.stage} makes`);
  }
});

test('tooltip details read shot type, game, and game time', () => {
  const details = {
    action_types: ['Driving Layup Shot', 'Pullup Jump shot'],
    games: [{ game_id: '1', date: '2026-06-03', opponent: 'NYK', home: true }, { game_id: '2', date: '2026-04-19', opponent: 'POR', home: false }],
    shots: { action: [1, 0], game: [0, 1], period: [4, 5], clock: [151, 7] },
  };
  assert.deepEqual(shotDetail(details, 0), { shotType: 'Pullup jump shot', game: 'Jun 3, 2026, vs NYK', gameTime: 'Q4, 2:31 left' });
  assert.deepEqual(shotDetail(details, 1), { shotType: 'Driving layup shot', game: 'Apr 19, 2026, at POR', gameTime: 'OT, 0:07 left' });
  assert.equal(shotDetail(null, 0), null);
});
