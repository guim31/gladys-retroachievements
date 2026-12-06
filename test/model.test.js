// -----------------------------------------------------------------------------
// From the documented answers to the plain objects of the integration.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYING_WINDOW_MS,
  parseRaDate,
  toAwards,
  toSnapshot,
  toUnlocks,
} from '../src/ra/model.js';
import { P1, P2, fixture } from './helpers/fakeRa.js';
import { T0 } from './helpers/world.js';

test('the API dates are read as UTC, ISO dates with their offset', () => {
  assert.equal(parseRaDate('2026-11-20 19:57:30'), Date.parse('2026-11-20T19:57:30Z'));
  assert.equal(parseRaDate('2022-08-26T19:34:43+00:00'), Date.parse('2022-08-26T19:34:43Z'));
  assert.equal(parseRaDate(null), null);
  assert.equal(parseRaDate('soon'), null);
});

test('a summary whose rich presence is fresh is a player in game', () => {
  const snapshot = toSnapshot(fixture('summary-playerone'), T0);
  assert.equal(snapshot.ulid, P1);
  assert.equal(snapshot.user, 'PlayerOne');
  assert.equal(snapshot.hardcorePoints, 8317);
  assert.equal(snapshot.softcorePoints, 120);
  assert.equal(snapshot.retroPoints, 26760);
  assert.equal(snapshot.rank, 4616);
  assert.equal(snapshot.playing, true);
  assert.deepEqual(snapshot.game, {
    id: 15758,
    title: 'Crazy Kong',
    console: 'Arcade',
    achieved: 41,
    possible: 43,
  });
  assert.equal(snapshot.richPresence, 'L=08-1 | 1 lives | 189300 points');
  assert.equal(snapshot.latestUnlock.title, 'Prodigy of the Arcade');
  assert.equal(snapshot.latestUnlock.hardcore, true);
  // Ten minutes without a rich presence update: no longer in game.
  assert.equal(toSnapshot(fixture('summary-playerone'), T0 + PLAYING_WINDOW_MS).playing, false);
});

test('an unranked user who has not played for days', () => {
  const snapshot = toSnapshot(fixture('summary-playertwo'), T0);
  assert.equal(snapshot.ulid, P2);
  assert.equal(snapshot.rank, null);
  assert.equal(snapshot.playing, false);
  assert.equal(snapshot.latestUnlock.hardcore, false);
  assert.equal(snapshot.latestUnlock.game, 'Pokemon Pinball mini');
});

test('a summary without games (g=0) has no last game and is never in game', () => {
  const summary = { ...fixture('summary-playerone'), RecentAchievements: {}, Awarded: {} };
  delete summary.LastGame;
  const snapshot = toSnapshot(summary, T0);
  assert.equal(snapshot.game, null);
  assert.equal(snapshot.playing, false);
  assert.equal(snapshot.latestUnlock, null);
});

test('the recent unlocks, newest first, one key per achievement and mode', () => {
  const list = fixture('recent-playerone');
  const unlocks = toUnlocks([...list].reverse());
  assert.deepEqual(
    unlocks.map((unlock) => unlock.key),
    ['293505:h', '293526:h'],
  );
  assert.equal(unlocks[0].points, 25);
  assert.equal(unlocks[0].badge, '325551');
  assert.equal(unlocks[0].console, 'Arcade');
  assert.equal(unlocks[0].at, Date.parse('2026-11-20T19:40:12Z'));
});

test('the awards: counts of the API, game awards only, kind by mode', () => {
  const awards = toAwards(fixture('awards-playerone'));
  assert.equal(awards.mastered, 5);
  assert.equal(awards.completed, 1);
  assert.equal(awards.beaten, 31);
  assert.deepEqual(
    awards.awards.map((award) => award.key),
    ['mastered:802', 'beaten_hardcore:15758'],
  );
});
