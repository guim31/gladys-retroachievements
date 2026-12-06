// -----------------------------------------------------------------------------
// The integration end to end, against the SDK's fake Gladys and the fake
// RetroAchievements API: start, devices, refresh, scene events, actions,
// failures (wrong key, 429, site down, unknown user) and restarts.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as tickAsync } from 'node:timers/promises';
import { createWorld } from './helpers/world.js';
import { P1, P2, createFakeRa } from './helpers/fakeRa.js';
import { AWARDS_PERIOD_MS, NOT_FOUND_RETRY_MS, RATE_LIMIT_PAUSE_MS } from '../src/app.js';

test('start: one device per followed user, refreshed by the container', async () => {
  const world = await createWorld();
  try {
    assert.deepEqual(world.gladys.fake.connectionStatus, { connected: true });
    const devices = world.gladys.fake.discoveredDevices;
    assert.deepEqual(
      devices.map((device) => device.name),
      ['RetroAchievements PlayerOne', 'RetroAchievements PlayerTwo'],
    );
    assert.equal(devices[0].external_id, world.device(P1));
    for (const device of devices) {
      assert.equal(device.should_poll, false);
      assert.equal(device.poll_frequency, undefined);
    }
  } finally {
    await world.cleanup();
  }
});

test('adding a device publishes all its states at once', async () => {
  const world = await createWorld();
  try {
    assert.equal(world.gladys.fake.states.length, 0, 'nothing before the device exists');
    await world.add(P1);
    const last = (key) => world.gladys.fake.lastState(world.feature(P1, key));
    assert.equal(last('points_hardcore'), 8317);
    assert.equal(last('points_softcore'), 120);
    assert.equal(last('retropoints'), 26760);
    assert.equal(last('rank'), 4616);
    assert.equal(last('in_game'), 1);
    assert.equal(last('game'), 'Crazy Kong (Arcade)');
    assert.equal(last('rich_presence'), 'L=08-1 | 1 lives | 189300 points');
    assert.equal(last('last_achievement'), 'Prodigy of the Arcade (Crazy Kong)');
    assert.equal(last('achievements_24h'), 2);
    assert.equal(last('mastered_games'), 5);
    assert.equal(last('completed_games'), 1);
    assert.equal(last('beaten_games'), 31);

    await world.add(P2);
    const two = (key) => world.gladys.fake.lastState(world.feature(P2, key));
    assert.equal(two('in_game'), 0);
    assert.equal(two('game'), 'None');
    assert.equal(two('rich_presence'), 'Not playing');
    assert.equal(two('rank'), undefined, 'an unranked user publishes no rank');
    assert.equal(two('last_achievement'), 'Beginner I (Pokemon Pinball mini)');
  } finally {
    await world.cleanup();
  }
});

test('the first refresh fires nothing, a new unlock fires "achievement_unlocked" once', async () => {
  const world = await createWorld();
  try {
    await world.add(P1);
    await world.tick();
    assert.deepEqual(world.gladys.fake.sceneEvents, []);

    world.ra.unlock(P1, { id: 7, title: 'Barrel Breaker', points: 10, at: world.clock.now });
    world.ra.unlock(P1, {
      id: 8,
      title: 'Softie',
      points: 5,
      hardcore: false,
      at: world.clock.now + 1000,
    });
    await world.tick();
    const events = world.gladys.fake.sceneEvents;
    assert.equal(events.length, 2);
    assert.deepEqual(events[0], {
      key: 'achievement_unlocked',
      data: {
        user: world.device(P1),
        user_name: 'PlayerOne',
        mode: 'hardcore',
        achievement: 'Barrel Breaker',
        description: 'Description of Barrel Breaker',
        points: 10,
        game: 'Crazy Kong',
        console: 'Arcade',
        badge_url: 'https://media.retroachievements.org/Badge/400007.png',
      },
    });
    assert.equal(events[1].data.mode, 'softcore');
    assert.equal(world.gladys.fake.lastState(world.feature(P1, 'achievements_24h')), 4);
    assert.equal(
      world.gladys.fake.lastState(world.feature(P1, 'last_achievement')),
      'Softie (Crazy Kong)',
    );
    await world.tick();
    assert.equal(world.gladys.fake.sceneEvents.length, 2, 'never twice');
  } finally {
    await world.cleanup();
  }
});

test('a new mastery fires "game_award" and updates the counters', async () => {
  const world = await createWorld();
  try {
    await world.add(P1);
    world.ra.unlock(P1, { id: 9, at: world.clock.now });
    world.ra.award(P1, {
      kind: 'mastered',
      gameId: 15758,
      title: 'Crazy Kong',
      at: world.clock.now,
    });
    await world.tick();
    const award = world.gladys.fake.sceneEvents.find((event) => event.key === 'game_award');
    assert.deepEqual(award, {
      key: 'game_award',
      data: {
        user: world.device(P1),
        user_name: 'PlayerOne',
        kind: 'mastered',
        kind_label: 'Mastered',
        game: 'Crazy Kong',
        console: 'Arcade',
      },
    });
    assert.equal(world.gladys.fake.lastState(world.feature(P1, 'mastered_games')), 6);
  } finally {
    await world.cleanup();
  }
});

test('an award granted a moment after the unlock is still seen at the next refresh', async () => {
  const world = await createWorld();
  try {
    world.ra.unlock(P1, { id: 9, at: world.clock.now });
    await world.tick();
    world.ra.award(P1, { kind: 'beaten_softcore', at: world.clock.now });
    await world.tick();
    const awards = world.gladys.fake.sceneEvents.filter((event) => event.key === 'game_award');
    assert.equal(awards.length, 1);
    assert.equal(awards[0].data.kind, 'beaten_softcore');
    assert.equal(awards[0].data.kind_label, 'Beaten (softcore)');
  } finally {
    await world.cleanup();
  }
});

test('the awards are read after unlocks and every 6 hours, not at every refresh', async () => {
  const world = await createWorld();
  try {
    const before = world.ra.calls('API_GetUserAwards').length;
    for (let i = 0; i < 10; i += 1) await world.tick();
    assert.equal(world.ra.calls('API_GetUserAwards').length, before, 'nothing new: not read');
    await world.tick(AWARDS_PERIOD_MS / 60000);
    assert.equal(world.ra.calls('API_GetUserAwards').length, before + 2, 'both users after 6 h');
    // Two requests per user and per refresh otherwise.
    const summaries = world.ra.calls('API_GetUserSummary').length;
    await world.tick();
    assert.equal(world.ra.calls('API_GetUserSummary').length, summaries + 2);
  } finally {
    await world.cleanup();
  }
});

test('the rich presence and the game follow the player', async () => {
  const world = await createWorld();
  try {
    await world.add(P1);
    // Ten minutes without a rich presence update: out of game.
    await world.tick(10);
    assert.equal(world.gladys.fake.lastState(world.feature(P1, 'in_game')), 0);
    assert.equal(world.gladys.fake.lastState(world.feature(P1, 'game')), 'None');
    world.ra.presence(P1, 'Level 3, 2 lives', world.clock.now);
    await world.tick(1);
    assert.equal(world.gladys.fake.lastState(world.feature(P1, 'in_game')), 1);
    assert.equal(
      world.gladys.fake.lastState(world.feature(P1, 'rich_presence')),
      'Level 3, 2 lives',
    );
  } finally {
    await world.cleanup();
  }
});

test('a restart neither fires again what was seen nor misses an unlock made meanwhile', async () => {
  const ra = createFakeRa();
  const first = await createWorld({ ra });
  const dir = first.dir;
  ra.unlock(P1, { id: 20, at: first.clock.now });
  await first.tick();
  assert.equal(first.gladys.fake.sceneEvents.length, 1);
  await first.app.stop();

  ra.unlock(P1, { id: 21, at: first.clock.now + 60000 });
  const second = await createWorld({ ra, dataDir: dir, now: first.clock.now + 120000 });
  try {
    const events = second.gladys.fake.sceneEvents;
    assert.deepEqual(
      events.map((event) => event.data.achievement),
      ['Achievement 21'],
    );
  } finally {
    await second.cleanup();
    await first.cleanup();
  }
});

test('a wrong key: status in the Configuration screen, red action message', async () => {
  const world = await createWorld({ config: { api_key: 'WRONGKEY' } });
  try {
    const status = world.gladys.fake.connectionStatus;
    assert.equal(status.connected, false);
    assert.match(status.message.fr, /refusé la clé/);
    assert.deepEqual(Object.keys(status.message).sort(), ['de', 'en', 'es', 'fr']);
    const ack = await world.gladys.fake.action('check_users');
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /refusé la clé/);
  } finally {
    await world.cleanup();
  }
});

test('"Check the users": green report on success, red when nobody is found', async () => {
  const world = await createWorld({ config: { users: 'PlayerTwo, Nobody' } });
  try {
    const ack = await world.gladys.fake.action('check_users');
    assert.equal(ack.success, true);
    assert.equal(
      ack.data.message.en,
      'PlayerOne: 8,317 hardcore points · PlayerTwo: 0 hardcore points · Nobody: not found on RetroAchievements',
    );
    assert.match(ack.data.message.fr, /^PlayerOne : 8\u202f317 points hardcore/);

    await world.gladys.fake.configUpdated({
      ...world.gladys.fake.config,
      username: 'Ghost',
      users: '',
    });
    const failed = await world.gladys.fake.action('check_users');
    assert.equal(failed.success, false);
    assert.match(failed.error.fr, /Aucun des utilisateurs/);
    assert.equal(world.gladys.fake.connectionStatus.connected, false);

    await world.gladys.fake.configUpdated({ username: '', api_key: '' });
    const empty = await world.gladys.fake.action('check_users');
    assert.equal(empty.success, false);
    assert.match(empty.error.en, /Enter your RetroAchievements user name/);
  } finally {
    await world.cleanup();
  }
});

test('an unknown user is skipped, the others are followed', async () => {
  const world = await createWorld({ config: { users: 'Nobody, PlayerTwo' } });
  try {
    assert.equal(world.gladys.fake.discoveredDevices.length, 2);
    assert.deepEqual(world.gladys.fake.connectionStatus, { connected: true });
  } finally {
    await world.cleanup();
  }
});

test('HTTP 429: the integration pauses 15 minutes, says so, then resumes', async () => {
  const world = await createWorld();
  try {
    world.ra.failure = { status: 429 };
    await world.tick();
    assert.equal(world.gladys.fake.connectionStatus.connected, false);
    assert.match(world.gladys.fake.connectionStatus.message.en, /too many requests/);
    world.ra.failure = null;
    const calls = world.ra.requests.length;
    await world.tick(5);
    await world.tick(5);
    assert.equal(world.ra.requests.length, calls, 'no request during the pause');
    await world.tick(RATE_LIMIT_PAUSE_MS / 60000);
    assert.ok(world.ra.requests.length > calls);
    assert.deepEqual(world.gladys.fake.connectionStatus, { connected: true });
  } finally {
    await world.cleanup();
  }
});

test('the site down at start: last known users kept, status says so, recovery', async () => {
  const ra = createFakeRa();
  const first = await createWorld({ ra });
  await first.app.stop();
  ra.failure = { error: 'ECONNREFUSED' };
  const second = await createWorld({ ra, dataDir: first.dir });
  try {
    assert.equal(second.gladys.fake.connectionStatus.connected, false);
    assert.match(second.gladys.fake.connectionStatus.message.en, /does not answer/);
    assert.equal(second.gladys.fake.discoveredDevices.length, 2, 'known from /data');
    ra.failure = null;
    await second.tick();
    assert.deepEqual(second.gladys.fake.connectionStatus, { connected: true });
  } finally {
    await second.cleanup();
    await first.cleanup();
  }
});

test('the timer refreshes by itself, without any onPoll from Gladys', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const world = await createWorld({ timers: true });
  try {
    await world.add(P1);
    world.ra.unlock(P1, { id: 30, at: world.clock.now });
    world.clock.now += 5 * 60000;
    t.mock.timers.tick(5 * 60000);
    for (let i = 0; i < 50 && world.gladys.fake.sceneEvents.length === 0; i += 1) {
      await tickAsync();
    }
    assert.equal(world.gladys.fake.sceneEvents.length, 1);
    assert.equal(world.gladys.fake.lastState(world.feature(P1, 'achievements_24h')), 3);
  } finally {
    t.mock.timers.reset();
    await world.cleanup();
  }
});

test('scene action "Read a RetroAchievements user": outputs, or a red error', async () => {
  const world = await createWorld();
  try {
    const ack = await world.gladys.fake.sceneAction('get_user_progress', {
      user: world.device(P1),
    });
    assert.equal(ack.success, true);
    assert.deepEqual(ack.data.outputs, {
      user_name: 'PlayerOne',
      in_game: true,
      game: 'Crazy Kong (Arcade)',
      rich_presence: 'L=08-1 | 1 lives | 189300 points',
      points_hardcore: 8317,
      points_softcore: 120,
      rank: 4616,
      achievements_24h: 2,
      last_achievement: 'Prodigy of the Arcade (Crazy Kong)',
      mastered_games: 5,
    });
    const unknown = await world.gladys.fake.sceneAction('get_user_progress', {
      user: world.gladys.externalIds('user', '01J00000000000000000000XYZ').device,
    });
    assert.equal(unknown.success, false);
    assert.match(unknown.error.fr, /Utilisateur RetroAchievements inconnu/);
  } finally {
    await world.cleanup();
  }
});

test('widget badges are served from the media host and cached', async () => {
  const world = await createWorld();
  try {
    const content = (await world.gladys.fake.widgetGet('achievements', { language: 'en' })).data
      .content;
    const grid = content.components.find((component) => component.type === 'card-list');
    assert.equal(grid.items[0].image, 'badge-325551');
    const image = await world.app.handlers.widgetGetImage('badge-325551');
    assert.ok(Buffer.from(image, 'base64').subarray(1, 4).toString() === 'PNG');
    const calls = world.ra.requests.length;
    await world.app.handlers.widgetGetImage('badge-325551');
    assert.equal(world.ra.requests.length, calls, 'cached');
    await assert.rejects(world.app.handlers.widgetGetImage('cover'));
  } finally {
    await world.cleanup();
  }
});

test('one user failing does not hold the others, nor the awards the unlocks', async () => {
  const world = await createWorld();
  try {
    await world.add(P1);
    await world.add(P2);
    await world.tick();
    // PlayerOne's summary breaks; PlayerTwo, read after, still refreshes.
    world.ra.failWhen = (url) =>
      url.pathname.includes('API_GetUserSummary') && url.searchParams.get('u') === P1
        ? { status: 500 }
        : null;
    world.ra.unlock(P2, { id: 50, at: world.clock.now });
    await world.tick();
    assert.equal(world.gladys.fake.sceneEvents.length, 1);
    assert.equal(world.gladys.fake.sceneEvents[0].data.user_name, 'PlayerTwo');
    assert.deepEqual(world.gladys.fake.connectionStatus, { connected: true });

    // The awards answer breaks: the unlock is still announced, the award later.
    world.ra.failWhen = (url) =>
      url.pathname.includes('API_GetUserAwards') ? { error: 'ECONNRESET' } : null;
    world.ra.unlock(P1, { id: 51, at: world.clock.now });
    world.ra.award(P1, { gameId: 999, title: 'Other Game', at: world.clock.now });
    await world.tick();
    const keys = () => world.gladys.fake.sceneEvents.map((event) => event.key);
    assert.deepEqual(keys(), ['achievement_unlocked', 'achievement_unlocked']);
    world.ra.failWhen = null;
    await world.tick();
    assert.deepEqual(keys().slice(2), ['game_award']);
  } finally {
    await world.cleanup();
  }
});

test('an unknown name is looked up again hourly, not at every refresh', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const world = await createWorld({ timers: true, config: { users: 'Nobody, PlayerTwo' } });
  try {
    const profiles = () => world.ra.calls('API_GetUserProfile').length;
    const summaries = () => world.ra.calls('API_GetUserSummary').length;
    // Move the clock and the timer 5 minutes at a time until `done`, letting
    // each refresh (and its file write) end before the next tick.
    const runUntil = async (done) => {
      for (let i = 0; i < 2000 && !done(); i += 1) {
        if (i % 100 === 0) {
          world.clock.now += 5 * 60000;
          t.mock.timers.tick(5 * 60000);
        }
        await new Promise((resolve) => setImmediate(resolve));
      }
    };
    const atStart = profiles();
    const before = summaries();
    // Three refreshes (two summaries each) inside the hour.
    await runUntil(() => summaries() >= before + 6);
    assert.ok(summaries() >= before + 6, 'the timer refreshes');
    assert.equal(profiles(), atStart, 'no lookup at each refresh');
    world.clock.now += NOT_FOUND_RETRY_MS;
    await runUntil(() => profiles() > atStart);
    assert.ok(profiles() > atStart, 'looked up again after an hour');
  } finally {
    t.mock.timers.reset();
    await world.cleanup();
  }
});

test('"Check the users" during a 429 pause asks nothing and says so in red', async () => {
  const world = await createWorld();
  try {
    world.ra.failure = { status: 429 };
    await world.tick();
    world.ra.failure = null;
    const calls = world.ra.requests.length;
    const ack = await world.gladys.fake.action('check_users');
    assert.equal(ack.success, false);
    assert.equal(world.ra.requests.length, calls);
  } finally {
    await world.cleanup();
  }
});
