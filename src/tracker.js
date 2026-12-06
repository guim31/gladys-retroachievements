// -----------------------------------------------------------------------------
// What is new since the last refresh: unlocks and game awards. Pure functions
// over a small per-user record kept in /data (src/store.js), so that a restart
// of the integration neither fires again what was already seen nor misses an
// unlock made while it restarted.
//
// The first look at a user only records the situation (no event): an
// integration installed today does not announce yesterday's unlocks. The same
// goes after a long stop: when the record is older than STALE_MS, it is
// rebuilt silently.
// -----------------------------------------------------------------------------

/** Unlocks are read over this window (API_GetUserRecentAchievements `m`). */
export const UNLOCK_WINDOW_MINUTES = 24 * 60;

/** A record older than this is rebuilt without events. */
export const STALE_MS = 2 * 60 * 60 * 1000;

/** An award older than this is never announced (hidden then shown again, late sync). */
export const AWARD_FRESH_MS = 24 * 60 * 60 * 1000;

/** At most this many unlock events per user and per refresh (a burst in a busy set). */
export const MAX_UNLOCK_EVENTS = 10;

/**
 * An unlock key is remembered this long after it was last seen, a little
 * more than the API window: an answer that briefly omits an entry (a late
 * replica, a clock skew at the window's edge) must not fire it again.
 */
export const UNLOCK_MEMORY_MS = 25 * 60 * 60 * 1000;

/** @returns {{ unlocks: Record<string, number>|null, awards: string[]|null, checkedAt: number|null }} */
export function emptyTrack() {
  return { unlocks: null, awards: null, checkedAt: null };
}

/**
 * @param {object|undefined} stored
 */
function normalize(stored) {
  const track = emptyTrack();
  if (stored && typeof stored === 'object') {
    track.unlocks = readUnlocks(stored.unlocks);
    track.awards = Array.isArray(stored.awards) ? stored.awards.map(String) : null;
    track.checkedAt = Number.isFinite(stored.checkedAt) ? stored.checkedAt : null;
  }
  return track;
}

/** `{ key: last seen }`; also reads the older plain list of keys. */
function readUnlocks(value) {
  if (Array.isArray(value)) {
    return Object.fromEntries(value.map((key) => [String(key), 0]));
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, seen]) => Number.isFinite(seen)));
  }
  return null;
}

/**
 * @param {object|undefined} stored the user's record
 * @param {import('./ra/model.js').Unlock[]} unlocks the 24-hour list, newest first
 * @param {number} now
 * @returns {{ track: object, fresh: import('./ra/model.js').Unlock[], skipped: number, baseline: boolean }}
 *   fresh: the new unlocks, oldest first; baseline: the record was (re)built silently
 */
export function observeUnlocks(stored, unlocks, now) {
  const track = normalize(stored);
  const stale = track.checkedAt === null || now - track.checkedAt > STALE_MS;
  const known = track.unlocks ?? {};
  const baseline = track.unlocks === null || stale;
  const fresh = baseline ? [] : unlocks.filter((unlock) => !(unlock.key in known));
  // Entries leave the API window after 24 hours and never come back: a key
  // not seen for UNLOCK_MEMORY_MS is dropped, so the record stays small.
  const kept = {};
  if (!baseline) {
    for (const [key, seen] of Object.entries(known)) {
      if (now - seen <= UNLOCK_MEMORY_MS) {
        kept[key] = seen;
      }
    }
  }
  for (const unlock of unlocks) {
    kept[unlock.key] = now;
  }
  track.unlocks = kept;
  track.checkedAt = now;
  const announced = fresh.slice(0, MAX_UNLOCK_EVENTS).reverse();
  return { track, fresh: announced, skipped: fresh.length - announced.length, baseline };
}

/**
 * @param {object|undefined} stored the user's record (after observeUnlocks)
 * @param {import('./ra/model.js').Award[]} awards the visible awards
 * @param {number} now
 * @param {{ baseline?: boolean }} [options] baseline: record without events (long stop)
 * @returns {{ track: object, fresh: import('./ra/model.js').Award[] }} fresh: oldest first
 */
export function observeAwards(stored, awards, now, { baseline = false } = {}) {
  const track = normalize(stored);
  const known = new Set(track.awards ?? []);
  const fresh =
    track.awards === null || baseline
      ? []
      : awards
          .filter((award) => !known.has(award.key))
          .filter((award) => award.at === null || now - award.at <= AWARD_FRESH_MS)
          .sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  track.awards = awards.map((award) => award.key);
  return { track, fresh };
}
