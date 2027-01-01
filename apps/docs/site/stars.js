// How many people starred the repository. GitHub says it itself, so it's always right.
const address = 'https://api.github.com/repos/navedux/slashtui';
/** GitHub answers 60 times an hour, for everyone behind one address together. */
const often = 10 * 60 * 1000;

/** The number, or `undefined` when there is none. `memory` keeps it between pages. */
export async function countStars(memory, {send = fetch, now = Date.now()} = {}) {
  const last = memory.get('stars');
  if (last && now - last.at < often) return last.count;
  try {
    const answer = await send(address, {referrerPolicy: 'no-referrer'});
    const {stargazers_count: count} = answer.ok ? await answer.json() : {};
    if (Number.isInteger(count)) {
      memory.set('stars', {count, at: now});
      return count;
    }
  } catch {}
  return last?.count;
}

/** 940, 1.2k, 56.2k */
export const shortNumber = number => new Intl.NumberFormat('en', {notation: 'compact', maximumFractionDigits: 1}).format(number).toLowerCase();
