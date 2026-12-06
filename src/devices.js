// -----------------------------------------------------------------------------
// One Gladys device per followed RetroAchievements user.
//
// External ids: `gladys.externalIds('user', <ULID>)`. The ULID is the stable
// id of an account (user names can be changed since 2025). The feature keys
// below are forever too.
//
// The refresh interval (5 minutes and more) is outside the core's poll list:
// the devices are published with `should_poll: false` and the container
// refreshes them by itself on a timer.
// -----------------------------------------------------------------------------

import { NAMES, TEXT, pick } from './i18n.js';

export const DEVICE_TYPE = 'user';

/** Feature keys (part of the external ids: never rename one). */
export const FEATURE = {
  POINTS_HARDCORE: 'points_hardcore',
  POINTS_SOFTCORE: 'points_softcore',
  RETROPOINTS: 'retropoints',
  RANK: 'rank',
  IN_GAME: 'in_game',
  GAME: 'game',
  RICH_PRESENCE: 'rich_presence',
  LAST_ACHIEVEMENT: 'last_achievement',
  ACHIEVEMENTS_24H: 'achievements_24h',
  MASTERED_GAMES: 'mastered_games',
  COMPLETED_GAMES: 'completed_games',
  BEATEN_GAMES: 'beaten_games',
};

// Counters: the bounds are display bounds only (Gladys never enforces them).
const counter = (key, max) => ({ key, category: 'counter-sensor', type: 'integer', min: 0, max });
const text = (key) => ({ key, category: 'text', type: 'text', min: 0, max: 0 });

const FEATURES = [
  counter(FEATURE.POINTS_HARDCORE, 10000000),
  counter(FEATURE.POINTS_SOFTCORE, 10000000),
  counter(FEATURE.RETROPOINTS, 100000000),
  counter(FEATURE.RANK, 10000000),
  { key: FEATURE.IN_GAME, category: 'input', type: 'binary', min: 0, max: 1 },
  text(FEATURE.GAME),
  text(FEATURE.RICH_PRESENCE),
  text(FEATURE.LAST_ACHIEVEMENT),
  counter(FEATURE.ACHIEVEMENTS_24H, 1000),
  counter(FEATURE.MASTERED_GAMES, 100000),
  counter(FEATURE.COMPLETED_GAMES, 100000),
  counter(FEATURE.BEATEN_GAMES, 100000),
];

/** @param {object} gladys @param {string} ulid */
export function userIds(gladys, ulid) {
  return gladys.externalIds(DEVICE_TYPE, ulid);
}

/**
 * The ULID of one of the integration's device or feature external ids, or null.
 * @param {object} gladys
 * @param {unknown} externalId
 */
export function ulidOf(gladys, externalId) {
  const prefix = gladys.externalId(`${DEVICE_TYPE}:`);
  if (typeof externalId !== 'string' || !externalId.startsWith(prefix)) {
    return null;
  }
  const ulid = externalId.slice(prefix.length).split(':')[0];
  return /^[0-9A-Z]{26}$/i.test(ulid) ? ulid.toUpperCase() : null;
}

/**
 * @param {object} gladys
 * @param {{ ulid: string, name: string }} user
 * @param {string} language
 */
export function buildDevice(gladys, user, language) {
  const ids = userIds(gladys, user.ulid);
  const names = pick(NAMES, language);
  return {
    name: `RetroAchievements ${user.name}`,
    external_id: ids.device,
    should_poll: false,
    params: [{ name: 'ulid', value: user.ulid }],
    features: FEATURES.map(({ key, ...feature }) => ({
      name: names[key],
      external_id: ids.feature(key),
      read_only: true,
      has_feedback: false,
      ...feature,
    })),
  };
}

/**
 * "Title (Game)" of an unlock.
 * @param {import('./ra/model.js').Unlock} unlock
 */
export function unlockLabel(unlock) {
  return unlock.game ? `${unlock.title} (${unlock.game})` : unlock.title;
}

/**
 * The states of one user.
 * @param {object} gladys
 * @param {object} input
 * @param {import('./ra/model.js').UserSnapshot} input.snapshot
 * @param {import('./ra/model.js').Unlock[]} input.unlocks the 24-hour list, newest first
 * @param {import('./ra/model.js').Unlock|null} input.lastUnlock
 * @param {{ mastered: number, completed: number, beaten: number }|null} input.awards
 * @param {string} language
 */
export function userStates(gladys, { snapshot, unlocks, lastUnlock, awards }, language) {
  const ids = userIds(gladys, snapshot.ulid);
  const states = [
    number(ids.feature(FEATURE.POINTS_HARDCORE), snapshot.hardcorePoints),
    number(ids.feature(FEATURE.POINTS_SOFTCORE), snapshot.softcorePoints),
    number(ids.feature(FEATURE.RETROPOINTS), snapshot.retroPoints),
    number(ids.feature(FEATURE.IN_GAME), snapshot.playing ? 1 : 0),
    textState(
      ids.feature(FEATURE.GAME),
      snapshot.playing ? gameLabel(snapshot.game) : pick(TEXT.noGame, language),
    ),
    textState(
      ids.feature(FEATURE.RICH_PRESENCE),
      snapshot.playing && snapshot.richPresence
        ? snapshot.richPresence
        : pick(TEXT.notPlaying, language),
    ),
    textState(
      ids.feature(FEATURE.LAST_ACHIEVEMENT),
      lastUnlock ? unlockLabel(lastUnlock) : pick(TEXT.unknown, language),
    ),
    number(ids.feature(FEATURE.ACHIEVEMENTS_24H), unlocks.length),
  ];
  // An unranked user (too few points, or untracked) publishes no rank.
  if (snapshot.rank !== null) {
    states.push(number(ids.feature(FEATURE.RANK), snapshot.rank));
  }
  if (awards) {
    states.push(
      number(ids.feature(FEATURE.MASTERED_GAMES), awards.mastered),
      number(ids.feature(FEATURE.COMPLETED_GAMES), awards.completed),
      number(ids.feature(FEATURE.BEATEN_GAMES), awards.beaten),
    );
  }
  return states;
}

/** "Super Mario Bros. (NES/Famicom)" */
export function gameLabel(game) {
  if (!game) {
    return '';
  }
  return game.console ? `${game.title} (${game.console})` : game.title;
}

function textState(id, value) {
  // A text state is never empty: Gladys ignores it.
  return { device_feature_external_id: id, text: String(value).slice(0, 255) || '-' };
}

function number(id, value) {
  return { device_feature_external_id: id, state: value };
}
