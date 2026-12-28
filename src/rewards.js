import { tally } from './model.js?v=notebook25';

export function isSpreadComplete(page) {
  const { found, total } = tally(page?.items ?? []);
  return total > 0 && found === total;
}

// Rewards are derived from the current checklist, never stored separately.
// Empty spreads do not earn stars or qualify for a finished book.
export function rewardSummary(state) {
  const pages = state?.pages ?? [];
  const stars = pages.filter(isSpreadComplete).length;
  const total = pages.length;
  const halfway = Math.ceil(total / 2);
  return {
    stars, total, halfway,
    medal: total > 0 && stars >= halfway,
    trophy: total > 0 && stars === total,
  };
}

// A single finding only celebrates a newly completed spread. Prefer the
// highest milestone when the same finding also earns a medal or trophy.
export function earnedReward(before, after, spreadWasComplete, spreadIsComplete) {
  if (spreadWasComplete || !spreadIsComplete || after.stars <= before.stars) return null;
  if (!before.trophy && after.trophy) return 'trophy';
  if (!before.medal && after.medal) return 'medal';
  return 'star';
}
