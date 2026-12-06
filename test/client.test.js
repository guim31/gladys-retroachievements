// -----------------------------------------------------------------------------
// The RetroAchievements client against the fake API: the documented answers,
// the error statuses of the server code, and the key kept out of every message.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRaClient, RaApiError } from '../src/ra/client.js';
import { API_KEY, BADGE_PNG, P1, createFakeRa } from './helpers/fakeRa.js';

function setup(apiKey = API_KEY) {
  const ra = createFakeRa();
  return { ra, client: createRaClient({ apiKey, fetch: ra.fetch }) };
}

test('reads the four endpoints with the key in `y` and the user in `u`', async () => {
  const { ra, client } = setup();
  const profile = await client.getUserProfile('playerone');
  assert.equal(profile.ULID, P1);
  const summary = await client.getUserSummary(P1);
  assert.equal(summary.Rank, 4616);
  const recent = await client.getUserRecentAchievements(P1, 1440);
  assert.equal(recent.length, 2);
  const awards = await client.getUserAwards(P1);
  assert.equal(awards.MasteryAwardsCount, 5);

  const [first, second, third] = ra.requests;
  assert.equal(first.pathname, '/API/API_GetUserProfile.php');
  assert.equal(first.searchParams.get('y'), API_KEY);
  assert.equal(first.searchParams.get('u'), 'playerone');
  assert.equal(second.searchParams.get('g'), '1');
  assert.equal(second.searchParams.get('a'), '3');
  assert.equal(third.searchParams.get('m'), '1440');
});

test('a refused key is an "auth" error, without the key in the message', async () => {
  const { client } = setup('WRONGKEY0123');
  await assert.rejects(client.getUserSummary(P1), (err) => {
    assert.ok(err instanceof RaApiError);
    assert.equal(err.kind, 'auth');
    assert.equal(err.status, 401);
    assert.ok(!err.message.includes('WRONGKEY0123'));
    return true;
  });
});

test('429 is "rate_limit", 404 and 422 are "not_found", 5xx is "http"', async () => {
  const { ra, client } = setup();
  ra.failure = { status: 429 };
  await assert.rejects(client.getUserSummary(P1), { kind: 'rate_limit', status: 429 });
  ra.failure = { status: 503 };
  await assert.rejects(client.getUserSummary(P1), { kind: 'http', status: 503 });
  ra.failure = null;
  await assert.rejects(client.getUserProfile('Nobody'), { kind: 'not_found', status: 404 });
  await assert.rejects(client.getUserSummary('Nobody'), { kind: 'not_found', status: 404 });
  await assert.rejects(client.getUserProfile('bad name!'), { kind: 'not_found', status: 422 });
  // The recent unlocks of an unknown user are an empty list (RAWeb).
  assert.deepEqual(await client.getUserRecentAchievements('Nobody', 60), []);
});

test('a network failure is "network" and never carries the key', async () => {
  const fetch = async (url) => {
    throw Object.assign(new TypeError(`fetch failed for ${url}`), { cause: undefined });
  };
  const client = createRaClient({ apiKey: API_KEY, fetch });
  await assert.rejects(client.getUserProfile('PlayerOne'), (err) => {
    assert.equal(err.kind, 'network');
    assert.ok(!err.message.includes(API_KEY), err.message);
    return true;
  });
});

test('an answer that is not JSON, or not the expected shape, is "bad_response"', async () => {
  const client = createRaClient({
    apiKey: API_KEY,
    fetch: async () => new Response('<html>maintenance</html>', { status: 200 }),
  });
  await assert.rejects(client.getUserSummary(P1), { kind: 'bad_response' });
  const shapeless = createRaClient({ apiKey: API_KEY, fetch: async () => Response.json({}) });
  await assert.rejects(shapeless.getUserProfile(P1), { kind: 'bad_response' });
  await assert.rejects(shapeless.getUserRecentAchievements(P1, 60), { kind: 'bad_response' });
  await assert.rejects(shapeless.getUserAwards(P1), { kind: 'bad_response' });
});

test('a badge is fetched from the media host, as base64, and only a badge', async () => {
  const { ra, client } = setup();
  assert.equal(await client.getBadge('325551'), BADGE_PNG.toString('base64'));
  const url = ra.requests.at(-1);
  assert.equal(url.href, 'https://media.retroachievements.org/Badge/325551.png');
  await assert.rejects(client.getBadge('../API/x'), { kind: 'bad_response' });
});
