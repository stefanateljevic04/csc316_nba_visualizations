import { json } from 'd3';
import gamesUrl from '../data/processed/finals_games.json?url';
import networkUrl from '../data/processed/pass_network.json?url';
import quartersUrl from '../data/processed/quarters.json?url';
import shootingUrl from '../data/processed/spurs_2p.json?url';

// The shot-location file is optional until `python -m pipeline.extract` and `transform` have been run;
// a glob import resolves to nothing (instead of failing the build) when the file does not exist yet.
const [shotsUrl] = Object.values(import.meta.glob('../data/processed/spurs_shots.json', { query: '?url', import: 'default', eager: true }));
const [shotDetailsUrl] = Object.values(import.meta.glob('../data/processed/spurs_shot_details.json', { query: '?url', import: 'default', eager: true }));

export async function loadStory(signal) {
  const [finals, network, quarters, shooting, shots, shotDetails] = await Promise.all(
    [gamesUrl, networkUrl, quartersUrl, shootingUrl, shotsUrl, shotDetailsUrl].map(url => url ? json(url, { signal }) : null)
  );
  return { finals, network, quarters, shooting, shots, shotDetails };
}
