#!/usr/bin/env node
// -----------------------------------------------------------------------------
// Probe of the real RetroAchievements Web API, read-only, through the
// integration's own client (src/ra/client.js). For a machine that has the
// network:
//
//   node scripts/probe.mjs
//       A fake key: every endpoint must be refused ("auth"), and the badge of
//       a documented achievement must download — proves the URLs, the HTTP
//       handling and that the key never leaks into an error.
//
//   RA_API_KEY=... RA_USER=SomeName node scripts/probe.mjs
//       A real key: reads one user and prints only the shape of the answers
//       (ranked or not, in game or not, counts). No name, no ULID, no key.
// -----------------------------------------------------------------------------

import { createRaClient } from '../src/ra/client.js';
import { toAwards, toSnapshot, toUnlocks } from '../src/ra/model.js';

const FAKE_KEY = '0123456789abcdef0123456789abcdef';
const realKey = process.env.RA_API_KEY?.trim();
const key = realKey || FAKE_KEY;
const user = process.env.RA_USER?.trim() || 'Scott';
const client = createRaClient({ apiKey: key });

async function attempt(label, run, describe = () => 'ok') {
  try {
    console.log(`${label.padEnd(30)} ${describe(await run())}`);
  } catch (err) {
    const leak = err.message.includes(key) ? ' (KEY LEAKED IN MESSAGE!)' : '';
    console.log(`${label.padEnd(30)} ${err.kind ?? 'error'}: ${err.message}${leak}`);
  }
}

if (!realKey) {
  console.log('Fake key: every API call below must end with "auth".\n');
}
await attempt(
  'API_GetUserProfile',
  () => client.getUserProfile(user),
  (p) => `ULID ${p.ULID.length} chars`,
);
await attempt(
  'API_GetUserSummary',
  () => client.getUserSummary(user),
  (s) => {
    const snapshot = toSnapshot(s, Date.now());
    return `ranked ${snapshot.rank !== null}, in game ${snapshot.playing}, last game ${Boolean(snapshot.game)}`;
  },
);
await attempt(
  'API_GetUserRecentAchievements',
  () => client.getUserRecentAchievements(user, 1440),
  (list) => `${toUnlocks(list).length} unlock(s) in 24 h`,
);
await attempt(
  'API_GetUserAwards',
  () => client.getUserAwards(user),
  (raw) => {
    const awards = toAwards(raw);
    return `mastered ${awards.mastered}, beaten ${awards.beaten}, visible ${awards.awards.length}`;
  },
);
// The badge of the documented "Beginner I" achievement (no key needed).
await attempt(
  'badge 108302',
  () => client.getBadge('108302'),
  (b64) => `${b64.length} base64 chars`,
);
