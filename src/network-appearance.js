import { scaleLinear, scaleSequential, interpolateOranges, interpolateGreys } from 'd3';

export const ASSIST_ACTIVE_OPACITY = .95;

// Both teams and the legend share these widths. Dark palette starts retain
// at least 3:1 contrast at active opacity on the network panel background.
export function createAssistScales(maximum) {
  const domain = [1, maximum];
  return {
    width: scaleLinear().domain(domain).range([1.8, 6]).clamp(true),
    colors: {
      NYK: scaleSequential(t => interpolateOranges(.74 + .21 * t)).domain(domain).clamp(true),
      SAS: scaleSequential(t => interpolateGreys(.62 + .28 * t)).domain(domain).clamp(true),
    },
  };
}
