// -----------------------------------------------------------------------------
// What is new since the last refresh, with a hand-written clock.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AWARD_FRESH_MS,
  MAX_UNLOCK_EVENTS,
  STALE_MS,
  UNLOCK_MEMORY_MS,
  observeAwards,
  observeUnlocks,
} from '../src/tracker.js';

const T = Date.parse('2026-11-20T20:00:00Z');
const unlock = (id, at = T) => ({ key: `${id}:h`, id, at });
const award = (gameId, at = T) => ({ key: `mastered:${gameId}`, kind: 'mastered', gameId, at });

test('the first look records the situation without events', () => {
  const { track, fresh } = observeUnlocks(undefined, [unlock(2), unlock(1)], T);
  assert.deepEqual(fresh, []);
  assert.deepEqual(Object.keys(track.unlocks), ['2:h', '1:h']);
  assert.equal(track.checkedAt, T);
});

test('a new unlock is fresh once, the older ones never again', () => {
  const first = observeUnlocks(undefined, [unlock(1)], T);
  const second = observeUnlocks(first.track, [unlock(3), unlock(2), unlock(1)], T + 300000);
  assert.deepEqual(
    second.fresh.map((u) => u.id),
    [2, 3],
    'oldest first',
  );
  const third = observeUnlocks(second.track, [unlock(3), unlock(2), unlock(1)], T + 600000);
  assert.deepEqual(third.fresh, []);
  // An entry briefly missing from an answer is still known when it comes back.
  const fourth = observeUnlocks(third.track, [unlock(3)], T + 900000);
  const fifth = observeUnlocks(fourth.track, [unlock(3), unlock(2), unlock(1)], T + 1200000);
  assert.deepEqual(fifth.fresh, []);
});

test('a key not seen for more than the memory is dropped', () => {
  let track = observeUnlocks(undefined, [unlock(1)], T).track;
  // Refreshed every 5 minutes with an empty window, past the memory.
  for (let at = T + 300000; at <= T + UNLOCK_MEMORY_MS + 300000; at += 300000) {
    track = observeUnlocks(track, [], at).track;
  }
  assert.deepEqual(track.unlocks, {});
});

test('a softcore unlock replayed in hardcore is a new unlock', () => {
  const first = observeUnlocks(undefined, [{ key: '7:s', id: 7, at: T }], T);
  const second = observeUnlocks(first.track, [{ key: '7:h', id: 7, at: T + 1 }], T + 300000);
  assert.equal(second.fresh.length, 1);
});

test('after a long stop, the record is rebuilt silently', () => {
  const first = observeUnlocks(undefined, [unlock(1)], T);
  const later = observeUnlocks(first.track, [unlock(2), unlock(1)], T + STALE_MS + 1);
  assert.deepEqual(later.fresh, []);
  assert.equal(later.baseline, true);
  assert.deepEqual(Object.keys(later.track.unlocks), ['2:h', '1:h']);
  // The awards of that refresh are recorded silently too.
  const awards = observeAwards({ awards: [] }, [award(5, T + STALE_MS)], T + STALE_MS + 1, {
    baseline: later.baseline,
  });
  assert.deepEqual(awards.fresh, []);
});

test('a burst is capped, the newest kept', () => {
  const first = observeUnlocks(undefined, [], T);
  const burst = Array.from({ length: 15 }, (_, i) => unlock(100 - i));
  const result = observeUnlocks(first.track, burst, T + 300000);
  assert.equal(result.fresh.length, MAX_UNLOCK_EVENTS);
  assert.equal(result.skipped, 5);
  assert.equal(result.fresh.at(-1).id, 100);
});

test('awards: baseline, then only the new and recent ones', () => {
  const first = observeAwards(undefined, [award(1, T - 1e10)], T);
  assert.deepEqual(first.fresh, []);
  const second = observeAwards(
    first.track,
    [award(1, T - 1e10), award(2, T + 1000), award(3, T - AWARD_FRESH_MS - 1)],
    T + 2000,
  );
  assert.deepEqual(
    second.fresh.map((a) => a.gameId),
    [2],
  );
  const third = observeAwards(second.track, [award(1), award(2), award(3)], T + 4000);
  assert.deepEqual(third.fresh, []);
});

test('a corrupted record is treated as a first look', () => {
  const { fresh, track } = observeUnlocks({ unlocks: 'x', checkedAt: 'y' }, [unlock(1)], T);
  assert.deepEqual(fresh, []);
  assert.deepEqual(Object.keys(track.unlocks), ['1:h']);
});
