// -----------------------------------------------------------------------------
// RetroAchievements Web API client (https://retroachievements.org/API/),
// read-only, documented on https://api-docs.retroachievements.org.
//
// Endpoints used (all take `y`, the Web API key, and `u`, a user name or ULID):
//   - API_GetUserProfile.php            user name -> ULID (stable id), points;
//   - API_GetUserSummary.php            points, rank, last game, rich presence,
//                                       latest unlocks of the last game;
//   - API_GetUserRecentAchievements.php unlocks of the last `m` minutes;
//   - API_GetUserAwards.php             mastery, completion and beaten counts.
//
// The key travels in the query string, as the API requires: an error message
// built here never contains the URL, and anything coming from the network
// layer is scrubbed of the key before it reaches a log.
//
// Answers checked in the server code (RAWeb, public/API and the `api-token`
// guard): a missing or wrong key is HTTP 401 with a JSON body; a user name
// that does not exist is 404 on the profile and the summary, 200 with an
// empty list on the recent unlocks; a malformed user name is 422.
// -----------------------------------------------------------------------------

const API_BASE = 'https://retroachievements.org/API/';
const MEDIA_BASE = 'https://media.retroachievements.org';
const DEFAULT_TIMEOUT_MS = 20000;
/** A badge is a 64 x 64 PNG of a few KB: anything larger is not one. */
const MAX_BADGE_BYTES = 300 * 1024;

export class RaApiError extends Error {
  /**
   * @param {'auth' | 'rate_limit' | 'not_found' | 'network' | 'http' | 'bad_response'} kind
   * @param {string} message
   * @param {number} [status]
   */
  constructor(kind, message, status) {
    super(message);
    this.name = 'RaApiError';
    this.kind = kind;
    this.status = status;
  }
}

/**
 * @param {object} options
 * @param {string} options.apiKey
 * @param {typeof fetch} [options.fetch] injected by the tests
 * @param {number} [options.timeoutMs]
 */
export function createRaClient({
  apiKey,
  fetch = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const scrub = (text) => (apiKey ? String(text).split(apiKey).join('***') : String(text));

  async function get(url) {
    try {
      return await fetch(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const reason = err?.name === 'TimeoutError' ? 'timeout' : (err?.cause?.code ?? err?.message);
      throw new RaApiError('network', scrub(`RetroAchievements unreachable (${reason})`));
    }
  }

  async function call(endpoint, params) {
    const url = new URL(`${endpoint}.php`, API_BASE);
    url.searchParams.set('y', apiKey);
    for (const [name, value] of Object.entries(params)) {
      url.searchParams.set(name, String(value));
    }
    const response = await get(url);
    if (response.status === 401 || response.status === 403) {
      throw new RaApiError(
        'auth',
        `RetroAchievements refused the Web API key (HTTP ${response.status})`,
        response.status,
      );
    }
    if (response.status === 429) {
      throw new RaApiError('rate_limit', 'RetroAchievements rate limit reached (HTTP 429)', 429);
    }
    if (response.status === 404 || response.status === 422) {
      throw new RaApiError(
        'not_found',
        `RetroAchievements does not know this user (HTTP ${response.status})`,
        response.status,
      );
    }
    if (!response.ok) {
      throw new RaApiError(
        'http',
        `RetroAchievements error (HTTP ${response.status})`,
        response.status,
      );
    }
    try {
      return await response.json();
    } catch {
      throw new RaApiError('bad_response', 'RetroAchievements answered something that is not JSON');
    }
  }

  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

  return {
    /**
     * @param {string} user name or ULID
     * @returns {Promise<object>} `{ User, ULID, TotalPoints, ... }`
     */
    async getUserProfile(user) {
      const body = await call('API_GetUserProfile', { u: user });
      if (!isObject(body) || typeof body.ULID !== 'string') {
        throw new RaApiError('bad_response', 'Profile answer without ULID');
      }
      return body;
    },

    /**
     * The summary with the last game (g=1) and its latest unlocks (a=3).
     * @param {string} user name or ULID
     */
    async getUserSummary(user) {
      const body = await call('API_GetUserSummary', { u: user, g: 1, a: 3 });
      if (!isObject(body) || typeof body.ULID !== 'string') {
        throw new RaApiError('bad_response', 'Summary answer without ULID');
      }
      return body;
    },

    /**
     * Unlocks of the last `minutes`, newest first.
     * @param {string} user name or ULID
     * @param {number} minutes
     * @returns {Promise<object[]>}
     */
    async getUserRecentAchievements(user, minutes) {
      const body = await call('API_GetUserRecentAchievements', { u: user, m: minutes });
      if (!Array.isArray(body)) {
        throw new RaApiError('bad_response', 'Recent achievements answer is not a list');
      }
      return body;
    },

    /**
     * @param {string} user name or ULID
     * @returns {Promise<object>} counts and visible awards
     */
    async getUserAwards(user) {
      const body = await call('API_GetUserAwards', { u: user });
      if (!isObject(body) || !Array.isArray(body.VisibleUserAwards)) {
        throw new RaApiError('bad_response', 'Awards answer without VisibleUserAwards');
      }
      return body;
    },

    /**
     * The PNG of an achievement badge, base64, for the dashboard widget.
     * @param {string} badgeName digits, as given by the API
     */
    async getBadge(badgeName) {
      if (!/^\d{1,10}(_lock)?$/.test(String(badgeName))) {
        throw new RaApiError('bad_response', `Not a badge name: ${badgeName}`);
      }
      const response = await get(new URL(`/Badge/${badgeName}.png`, MEDIA_BASE));
      if (!response.ok) {
        throw new RaApiError('http', `Badge not served (HTTP ${response.status})`, response.status);
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length === 0 || bytes.length > MAX_BADGE_BYTES) {
        throw new RaApiError('bad_response', `Badge of ${bytes.length} bytes`);
      }
      return bytes.toString('base64');
    },
  };
}
