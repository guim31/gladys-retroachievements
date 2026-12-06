// -----------------------------------------------------------------------------
// From the raw answers of the RetroAchievements API to the plain objects the
// rest of the integration uses. Pure functions: the clock is a parameter.
//
// Dates: the API writes "YYYY-MM-DD HH:MM:SS" in UTC (the RAWeb application
// time zone) for unlocks and rich presence, ISO 8601 with an offset for
// awards. Both are read here as milliseconds since the epoch.
// -----------------------------------------------------------------------------

/** Rich presence refreshed this recently means the player is in game now. */
export const PLAYING_WINDOW_MS = 10 * 60 * 1000;

export const MEDIA_BASE = 'https://media.retroachievements.org';
export const SITE_BASE = 'https://retroachievements.org';

/**
 * @param {unknown} text
 * @returns {number|null} milliseconds, null when absent or unreadable
 */
export function parseRaDate(text) {
  if (typeof text !== 'string' || text === '') {
    return null;
  }
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text)
    ? `${text.replace(' ', 'T')}Z`
    : text;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

const int = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : null;
};

const str = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * @typedef {object} Unlock
 * @property {string} key unique per achievement and mode
 * @property {number} id
 * @property {string} title
 * @property {string} description
 * @property {number} points
 * @property {boolean} hardcore
 * @property {string} badge badge name (digits)
 * @property {number|null} gameId
 * @property {string} game
 * @property {string} console
 * @property {number|null} at
 */

/**
 * One entry of API_GetUserRecentAchievements, or of the RecentAchievements
 * map of the summary (other field names).
 * @returns {Unlock|null}
 */
export function toUnlock(raw, fallback = {}) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const id = int(raw.AchievementID ?? raw.ID);
  if (id === null) {
    return null;
  }
  const hardcore = Number(raw.HardcoreMode ?? raw.HardcoreAchieved ?? 0) === 1;
  return {
    key: `${id}:${hardcore ? 'h' : 's'}`,
    id,
    title: str(raw.Title),
    description: str(raw.Description),
    points: int(raw.Points) ?? 0,
    hardcore,
    badge: str(raw.BadgeName),
    gameId: int(raw.GameID),
    game: str(raw.GameTitle) || fallback.game || '',
    console: str(raw.ConsoleName) || fallback.console || '',
    at: parseRaDate(raw.Date ?? raw.DateAwarded),
  };
}

/**
 * @param {object[]} list API_GetUserRecentAchievements
 * @returns {Unlock[]} newest first
 */
export function toUnlocks(list) {
  return list
    .map((raw) => toUnlock(raw))
    .filter(Boolean)
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
}

/**
 * @typedef {object} UserSnapshot
 * @property {string} ulid
 * @property {string} user display name
 * @property {number} hardcorePoints
 * @property {number} softcorePoints
 * @property {number} retroPoints
 * @property {number|null} rank null when unranked
 * @property {boolean} playing
 * @property {{ id: number, title: string, console: string, achieved: number|null, possible: number|null }|null} game
 *   the last game played
 * @property {string|null} richPresence
 * @property {Unlock|null} latestUnlock the newest unlock the summary knows
 */

/**
 * @param {object} summary API_GetUserSummary
 * @param {number} now
 * @returns {UserSnapshot}
 */
export function toSnapshot(summary, now) {
  const lastGameId = int(summary.LastGameID);
  const lastGame =
    summary.LastGame && typeof summary.LastGame === 'object' ? summary.LastGame : null;
  const awarded = lastGameId !== null ? summary.Awarded?.[String(lastGameId)] : undefined;
  const game =
    lastGameId && lastGame
      ? {
          id: lastGameId,
          title: str(lastGame.Title),
          console: str(lastGame.ConsoleName),
          achieved: awarded ? int(awarded.NumAchieved) : null,
          possible: awarded ? int(awarded.NumPossibleAchievements) : null,
        }
      : null;
  const richAt = parseRaDate(summary.RichPresenceMsgDate);
  const playing = Boolean(game) && richAt !== null && now - richAt < PLAYING_WINDOW_MS;
  const rank = int(summary.Rank);

  let latestUnlock = null;
  for (const [gameId, unlocks] of Object.entries(summary.RecentAchievements ?? {})) {
    for (const raw of Object.values(unlocks ?? {})) {
      const fallback =
        game && String(game.id) === gameId ? { game: game.title, console: game.console } : {};
      const unlock = toUnlock(raw, fallback);
      if (unlock && (!latestUnlock || (unlock.at ?? 0) > (latestUnlock.at ?? 0))) {
        latestUnlock = unlock;
      }
    }
  }

  return {
    ulid: summary.ULID,
    user: str(summary.User),
    hardcorePoints: int(summary.TotalPoints) ?? 0,
    softcorePoints: int(summary.TotalSoftcorePoints) ?? 0,
    retroPoints: int(summary.TotalTruePoints) ?? 0,
    rank: rank !== null && rank > 0 ? rank : null,
    playing,
    game,
    richPresence: str(summary.RichPresenceMsg) || null,
    latestUnlock,
  };
}

/**
 * @typedef {object} Award
 * @property {string} key unique per award
 * @property {'mastered'|'completed'|'beaten_hardcore'|'beaten_softcore'} kind
 * @property {number} gameId
 * @property {string} game
 * @property {string} console
 * @property {number|null} at
 */

/**
 * @param {object} raw API_GetUserAwards
 * @returns {{ mastered: number, completed: number, beaten: number, awards: Award[] }}
 */
export function toAwards(raw) {
  const awards = [];
  for (const entry of raw.VisibleUserAwards) {
    const hardcore = Number(entry.AwardDataExtra) === 1;
    let kind = null;
    if (entry.AwardType === 'Mastery/Completion') {
      kind = hardcore ? 'mastered' : 'completed';
    } else if (entry.AwardType === 'Game Beaten') {
      kind = hardcore ? 'beaten_hardcore' : 'beaten_softcore';
    }
    const gameId = int(entry.AwardData);
    if (kind && gameId !== null) {
      awards.push({
        key: `${kind}:${gameId}`,
        kind,
        gameId,
        game: str(entry.Title),
        console: str(entry.ConsoleName),
        at: parseRaDate(entry.AwardedAt),
      });
    }
  }
  return {
    mastered: int(raw.MasteryAwardsCount) ?? 0,
    completed: int(raw.CompletionAwardsCount) ?? 0,
    beaten: (int(raw.BeatenHardcoreAwardsCount) ?? 0) + (int(raw.BeatenSoftcoreAwardsCount) ?? 0),
    awards,
  };
}

/** @param {string} badge */
export function badgeUrl(badge) {
  return `${MEDIA_BASE}/Badge/${badge}.png`;
}

/** @param {number} id */
export function achievementUrl(id) {
  return `${SITE_BASE}/achievement/${id}`;
}
