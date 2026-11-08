import { json } from 'd3';
import gamesUrl from '../data/processed/finals_games.json?url';
import networkUrl from '../data/processed/pass_network.json?url';
import quartersUrl from '../data/processed/quarters.json?url';
import shootingUrl from '../data/processed/spurs_2p.json?url';

export async function loadStory(signal) {
  const [finals, network, quarters, shooting] = await Promise.all(
    [gamesUrl, networkUrl, quartersUrl, shootingUrl].map(url => json(url, { signal }))
  );
  return { finals, network, quarters, shooting };
}
