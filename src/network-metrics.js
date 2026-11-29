// Keep equal-count selections deterministic without changing tied assist totals.
export function topConnections(network, count = 5) {
  const names = new Map(network.nodes.map(player => [player.id, player.name]));
  return [...network.links].sort((a, b) => b.ast - a.ast
    || names.get(a.source).localeCompare(names.get(b.source))
    || names.get(a.target).localeCompare(names.get(b.target))).slice(0, count);
}

export function connectionShare(network, count = 5) {
  return topConnections(network, count).reduce((sum, link) => sum + link.ast, 0) / network.summary.total_ast;
}
