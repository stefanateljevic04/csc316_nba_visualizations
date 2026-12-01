import test from 'node:test';
import assert from 'node:assert/strict';
import { rgb } from 'd3';
import { createAssistScales, ASSIST_ACTIVE_OPACITY } from '../src/network-appearance.js';

const channels = value => { const c = rgb(value); return [c.r, c.g, c.b]; };
function luminance(channels) {
  return channels.map(value => {
    const s = value / 255;
    return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
  }).reduce((total, value, i) => total + value * [.2126, .7152, .0722][i], 0);
}
function contrastAfterOpacity(foreground, background) {
  const bg = channels(background);
  const painted = channels(foreground).map((value, i) => value * ASSIST_ACTIVE_OPACITY + bg[i] * (1 - ASSIST_ACTIVE_OPACITY));
  return (luminance(bg) + .05) / (luminance(painted) + .05);
}

test('active one-assist colours meet 3:1 after opacity on light network panels', () => {
  const { colors } = createAssistScales(10);
  for (const team of ['NYK', 'SAS']) for (const background of ['#ffffff', '#fffefa', '#ffe8d5']) {
    assert.ok(contrastAfterOpacity(colors[team](1), background) >= 3, `${team} on ${background}`);
  }
});

test('shared widths keep one-assist links visible and distinguish the 1, 5, and 10 legend samples', () => {
  const { width, colors } = createAssistScales(10);
  assert.equal(width(1), 1.8);
  assert.equal(width(10), 6);
  assert.ok(width(5) - width(1) > 1.5);
  assert.ok(width(10) - width(5) > 2);
  assert.ok(width(6) > width(1) * 2);
  for (const team of ['NYK', 'SAS']) assert.equal(new Set([1, 5, 10].map(colors[team])).size, 3);
});
