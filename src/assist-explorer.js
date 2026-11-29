// The map and partner chart read the same directed subset of the assist data.
export function assistLinks(links, playerId, direction = 'both', partnerId = null) {
  if (playerId == null) return [];
  return links.filter(link => {
    const made = link.source === playerId && (partnerId == null || link.target === partnerId);
    const received = link.target === playerId && (partnerId == null || link.source === partnerId);
    return direction === 'made' ? made : direction === 'received' ? received : made || received;
  });
}

export function playerSummary(network, playerId, direction = 'made') {
  const links = assistLinks(network.links, playerId, direction);
  const partners = new Set(links.map(link => direction === 'received' ? link.source : link.target));
  return { links, total: links.reduce((sum, link) => sum + link.ast, 0), partners: partners.size };
}
