// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys from the `config_schema` of the manifest,
// fetched by the SDK (`gladys.getConfig()`) and pushed again on every change
// (`gladys.onConfigUpdated()`). This module provides the defaults and
// normalizes the received object, so the rest of the code never deals with
// `undefined`, strings typed with spaces or out-of-range values.
// -----------------------------------------------------------------------------

/** The languages of the Gladys interface, for the texts the container produces. */
export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/** Refresh intervals offered in the configuration, in minutes (select values are strings). */
export const REFRESH_INTERVALS = ['5', '10', '15', '30'];

/** More users than this are ignored: two requests per user and per refresh. */
export const MAX_USERS = 10;

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  username: '',
  api_key: '',
  users: '',
  refresh_interval: '5',
  language: 'fr',
};

/**
 * Merge the user config with the defaults and clean every value.
 * @param {Record<string, unknown>} [raw] config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const language = String(raw.language ?? DEFAULT_CONFIG.language);
  const interval = String(raw.refresh_interval ?? DEFAULT_CONFIG.refresh_interval);
  return {
    username: String(raw.username ?? '').trim(),
    // A key pasted from the control panel often carries a space or a line break.
    api_key: String(raw.api_key ?? '').trim(),
    users: String(raw.users ?? ''),
    refresh_interval: REFRESH_INTERVALS.includes(interval)
      ? interval
      : DEFAULT_CONFIG.refresh_interval,
    language: LANGUAGES.includes(language) ? language : DEFAULT_CONFIG.language,
  };
}

/** @param {{ refresh_interval: string }} config */
export function refreshPeriodMs(config) {
  return Number(config.refresh_interval) * 60 * 1000;
}

/** True when the integration has what it needs to call RetroAchievements. */
export function isConfigured(config) {
  return config.api_key !== '' && config.username !== '';
}

/**
 * The users to follow: the account of the key first, then the friends typed
 * in the "users" field (separated by commas, semicolons, spaces or line
 * breaks). Duplicates are removed without regard to case (RetroAchievements
 * user names are case-insensitive), at most MAX_USERS.
 * @param {{ username: string, users: string }} config
 * @returns {string[]}
 */
export function followedUsers(config) {
  const entries = [config.username, ...String(config.users ?? '').split(/[\s,;]+/)]
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
  const seen = new Set();
  const users = [];
  for (const entry of entries) {
    if (!seen.has(entry.toLowerCase())) {
      seen.add(entry.toLowerCase());
      users.push(entry);
    }
  }
  return users.slice(0, MAX_USERS);
}
