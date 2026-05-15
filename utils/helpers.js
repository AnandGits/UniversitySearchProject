export function fitRank(fit) {
  return { match: 0, safety: 1, reach: 2, 'far-reach': 3 }[fit] ?? 4;
}

export function formatPercent(rate) {
  if (rate == null) return null;
  return `${(rate * 100).toFixed(1)}%`;
}
