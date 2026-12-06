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

/** @returns {{ unlocks: string[]|null, awards: string[]|null, checkedAt: number|null }} */
export function emptyTrack() {
  return { unlocks: null, awards: null, checkedAt: null };
}

/**
 * @param {object|undefined} stored
 */
function normalize(stored) {
  const track = emptyTrack();
  if (stored && typeof stored === 'object') {
    track.unlocks = Array.isArray(stored.unlocks) ? stored.unlocks.map(String) : null;
    track.awards = Array.isArray(stored.awards) ? stored.awards.map(String) : null;
    track.checkedAt = Number.isFinite(stored.checkedAt) ? stored.checkedAt : null;
  }
  return track;
}

/**
 * @param {object|undefined} stored the user's record
 * @param {import('./ra/model.js').Unlock[]} unlocks the 24-hour list, newest first
 * @param {number} now
 * @returns {{ track: object, fresh: import('./ra/model.js').Unlock[], skipped: number }}
 *   fresh: the new unlocks, oldest first
 */
export function observeUnlocks(stored, unlocks, now) {
  const track = normalize(stored);
  const stale = track.checkedAt === null || now - track.checkedAt > STALE_MS;
  const known = new Set(track.unlocks ?? []);
  const baseline = track.unlocks === null || stale;
  const fresh = baseline ? [] : unlocks.filter((unlock) => !known.has(unlock.key));
  // Entries leave the API window after 24 hours and never come back: the
  // record only needs the keys of the current window.
  track.unlocks = unlocks.map((unlock) => unlock.key);
  track.checkedAt = now;
  const kept = fresh.slice(0, MAX_UNLOCK_EVENTS).reverse();
  return { track, fresh: kept, skipped: fresh.length - kept.length };
}

/**
 * @param {object|undefined} stored the user's record (after observeUnlocks)
 * @param {import('./ra/model.js').Award[]} awards the visible awards
 * @param {number} now
 * @returns {{ track: object, fresh: import('./ra/model.js').Award[] }} fresh: oldest first
 */
export function observeAwards(stored, awards, now) {
  const track = normalize(stored);
  const known = new Set(track.awards ?? []);
  const fresh =
    track.awards === null
      ? []
      : awards
          .filter((award) => !known.has(award.key))
          .filter((award) => award.at === null || now - award.at <= AWARD_FRESH_MS)
          .sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  track.awards = awards.map((award) => award.key);
  return { track, fresh };
}
