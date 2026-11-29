import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assistLinks, playerSummary } from '../src/assist-explorer.js';

const { teams } = JSON.parse(readFileSync(new URL('../data/processed/pass_network.json', import.meta.url)));
const brunson = 1628973, fox = 1628368, anunoby = 1628384;

test('player exploration respects the direction of tracked assists', () => {
  for (const [network, id, made, recipients, received, passers] of [
    [teams.NYK, brunson, 23, 9, 16, 6], [teams.SAS, fox, 30, 6, 11, 4],
  ]) {
    const out = playerSummary(network, id, 'made');
    const into = playerSummary(network, id, 'received');
    assert.equal(out.total, made); assert.equal(out.partners, recipients);
    assert.equal(into.total, received); assert.equal(into.partners, passers);
    assert.ok(out.links.every(link => link.source === id));
    assert.ok(into.links.every(link => link.target === id));
  }
});

test('a selected pair isolates one directed connection, not its reciprocal', () => {
  assert.equal(assistLinks(teams.NYK.links, brunson, 'made', anunoby).length, 1);
  assert.equal(assistLinks(teams.NYK.links, brunson, 'made', anunoby)[0].ast, 6);
  assert.equal(assistLinks(teams.NYK.links, brunson, 'received', anunoby)[0].ast, 1);
});

test('zero-assist players and cleared selections do not invent connections', () => {
  const sochan = teams.NYK.nodes.find(player => player.name.includes('Sochan'));
  assert.equal(playerSummary(teams.NYK, sochan.id, 'made').total, 0);
  assert.equal(playerSummary(teams.NYK, sochan.id, 'received').partners, 0);
  assert.deepEqual(assistLinks(teams.NYK.links, null), []);
});

test('directional summaries reconcile with every player and both tracked team totals', () => {
  for (const network of Object.values(teams)) {
    for (const player of network.nodes) {
      assert.equal(playerSummary(network, player.id, 'made').total, player.ast);
      assert.equal(playerSummary(network, player.id, 'received').total, player.ast_received);
    }
    assert.equal(network.nodes.reduce((sum, player) => sum + player.ast, 0), network.summary.total_ast);
    assert.equal(network.nodes.filter(player => player.ast >= 5).length, network.summary.players_5plus_ast);
  }
});
