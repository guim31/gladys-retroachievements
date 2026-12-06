// -----------------------------------------------------------------------------
// A fake RetroAchievements Web API, as an injected `fetch`: answers from the
// fixtures of test/fixtures/ra (documented answer shapes), with the status
// codes of the server code (401 on a wrong key, 404 on an unknown user for the
// profile and the summary, 200 [] for the recent unlocks, 422 on a malformed
// name), records every request, and lets a test change what the site says (a
// new unlock, a new award, a 429, the site down). No network is ever touched.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';

export const API_KEY = 'AbCdEf0123456789AbCdEf0123456789';
export const P1 = '01J0000000000000000000PONE';
export const P2 = '01J0000000000000000000PTWO';
/** The smallest valid PNG (1 x 1), served as every badge. */
export const BADGE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

export function fixture(name) {
  return JSON.parse(readFileSync(new URL(`../fixtures/ra/${name}.json`, import.meta.url), 'utf8'));
}

/** "YYYY-MM-DD HH:MM:SS" in UTC, as the API writes its dates. */
export function raDate(ms) {
  return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

export function createFakeRa() {
  const profileTwo = { ...fixture('profile-playerone') };
  Object.assign(profileTwo, {
    User: 'PlayerTwo',
    ULID: P2,
    TotalPoints: 0,
    TotalSoftcorePoints: 35,
  });
  const ra = {
    users: new Map([
      [
        P1,
        {
          profile: fixture('profile-playerone'),
          summary: fixture('summary-playerone'),
          recent: fixture('recent-playerone'),
          awards: fixture('awards-playerone'),
        },
      ],
      [
        P2,
        {
          profile: profileTwo,
          summary: fixture('summary-playertwo'),
          recent: [],
          awards: fixture('awards-playertwo'),
        },
      ],
    ]),
    /** null, or a forced answer: { status } or { error } (network failure). */
    failure: null,
    /** null, or (url) => a forced answer for some requests only, or null. */
    failWhen: null,
    requests: [],

    find(identifier) {
      const id = String(identifier);
      if (ra.users.has(id)) return ra.users.get(id);
      return [...ra.users.values()].find((u) => u.profile.User.toLowerCase() === id.toLowerCase());
    },

    /** A new unlock, at the top of the recent list (newest first). */
    unlock(
      ulid,
      { id, title = `Achievement ${id}`, points = 5, hardcore = true, at, game = 'Crazy Kong' },
    ) {
      const user = ra.users.get(ulid);
      user.recent.unshift({
        Date: raDate(at),
        HardcoreMode: hardcore ? 1 : 0,
        AchievementID: id,
        Title: title,
        Description: `Description of ${title}`,
        BadgeName: String(400000 + id),
        Points: points,
        TrueRatio: points * 2,
        Type: null,
        Author: 'SomeAuthor',
        AuthorULID: '01J0000000000000000000AUTH',
        GameTitle: game,
        GameIcon: '/Images/068578.png',
        GameID: 15758,
        ConsoleName: 'Arcade',
        BadgeURL: `/Badge/${400000 + id}.png`,
        GameURL: '/game/15758',
      });
      user.summary.TotalPoints += hardcore ? points : 0;
      user.profile.TotalPoints = user.summary.TotalPoints;
    },

    /** A new mastery (hardcore) or completion, visible on the profile. */
    award(ulid, { kind = 'mastered', gameId = 15758, title = 'Crazy Kong', at }) {
      const user = ra.users.get(ulid);
      const beaten = kind.startsWith('beaten');
      const hardcore = kind === 'mastered' || kind === 'beaten_hardcore';
      const counter = {
        mastered: 'MasteryAwardsCount',
        completed: 'CompletionAwardsCount',
        beaten_hardcore: 'BeatenHardcoreAwardsCount',
        beaten_softcore: 'BeatenSoftcoreAwardsCount',
      }[kind];
      user.awards[counter] += 1;
      user.awards.TotalAwardsCount += 1;
      user.awards.VisibleUserAwards.push({
        AwardedAt: new Date(at).toISOString().replace('.000Z', '+00:00'),
        AwardType: beaten ? 'Game Beaten' : 'Mastery/Completion',
        AwardData: gameId,
        AwardDataExtra: hardcore ? 1 : 0,
        DisplayOrder: 0,
        Title: title,
        ConsoleName: 'Arcade',
        Flags: null,
        ImageIcon: '/Images/068578.png',
      });
    },

    /** The rich presence of a user, updated at `at`. */
    presence(ulid, message, at) {
      const user = ra.users.get(ulid);
      user.summary.RichPresenceMsg = message;
      user.summary.RichPresenceMsgDate = raDate(at);
    },

    calls(endpoint) {
      return ra.requests.filter((url) => url.pathname.includes(endpoint));
    },

    async fetch(input) {
      const url = new URL(input);
      ra.requests.push(url);
      const failure = ra.failure ?? ra.failWhen?.(url);
      if (failure?.error) {
        throw Object.assign(new TypeError('fetch failed'), { cause: { code: failure.error } });
      }
      if (failure?.status) {
        return new Response('<html><body>Too Many Requests</body></html>', {
          status: failure.status,
          headers: { 'content-type': 'text/html' },
        });
      }
      if (url.hostname === 'media.retroachievements.org') {
        return /^\/Badge\/\d+\.png$/.test(url.pathname)
          ? new Response(BADGE_PNG, { headers: { 'content-type': 'image/png' } })
          : new Response('Not Found', { status: 404 });
      }
      if (url.hostname !== 'retroachievements.org' || !url.pathname.startsWith('/API/')) {
        return new Response('Not Found', { status: 404 });
      }
      if (url.searchParams.get('y') !== API_KEY) {
        return Response.json(fixture('unauthenticated'), { status: 401 });
      }
      const u = url.searchParams.get('u') ?? '';
      if (!/^[A-Za-z0-9_]{2,26}$/.test(u)) {
        return Response.json({ message: 'The u field is invalid.' }, { status: 422 });
      }
      const user = ra.find(u);
      const endpoint = url.pathname.slice('/API/'.length).replace(/\.php$/, '');
      switch (endpoint) {
        case 'API_GetUserProfile':
          return user ? Response.json(user.profile) : Response.json([], { status: 404 });
        case 'API_GetUserSummary':
          return user
            ? Response.json(user.summary)
            : Response.json({ ID: null, User: u }, { status: 404 });
        case 'API_GetUserRecentAchievements':
          return Response.json(user ? user.recent : []);
        case 'API_GetUserAwards':
          return Response.json(user ? user.awards : fixture('awards-playertwo'));
        default:
          return new Response('Not Found', { status: 404 });
      }
    },
  };
  ra.fetch = ra.fetch.bind(ra);
  return ra;
}
