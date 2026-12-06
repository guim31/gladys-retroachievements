// -----------------------------------------------------------------------------
// The "RetroAchievements" widget: every content it can produce passes the
// core's vocabulary and budget checks (validateWidgetContent), in every state
// and every language, and its settings hide what they say.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { buildAchievementsContent } from '../src/widgets.js';
import { toSnapshot, toUnlocks } from '../src/ra/model.js';
import { createWorld, T0 } from './helpers/world.js';
import { P2, fixture } from './helpers/fakeRa.js';

const LANGS = ['en', 'fr', 'de', 'es'];
const formatDate = (ms) => new Date(ms).toISOString();

function content(overrides = {}) {
  const snapshot = toSnapshot(fixture('summary-playerone'), T0);
  return buildAchievementsContent({
    configured: true,
    user: {
      name: 'RetroAchievements PlayerOne',
      snapshot,
      unlocks: toUnlocks(fixture('recent-playerone')),
      awards: { mastered: 5, completed: 1, beaten: 31 },
    },
    down: false,
    settings: {},
    language: 'en',
    ttlSeconds: 300,
    formatDate,
    ...overrides,
  });
}

const types = (c) => c.components.map((component) => component.type);

test('every state of the widget passes the core checks, in every language', () => {
  const idle = toSnapshot(fixture('summary-playertwo'), T0);
  const states = [
    {},
    { down: true },
    { configured: false },
    { user: null },
    { user: null, down: true },
    { user: { name: 'Two', snapshot: idle, unlocks: [], awards: null } },
    {
      user: { name: 'Two', snapshot: { ...idle, latestUnlock: null }, unlocks: [], awards: null },
      down: true,
    },
    { settings: { show_stats: false, show_presence: false } },
  ];
  for (const language of LANGS) {
    for (const state of states) {
      const built = content({ language, ...state });
      assert.deepEqual(validateWidgetContent(built), [], JSON.stringify(state));
      assert.ok(built.components.filter((c) => c.type === 'text').length <= 2);
    }
  }
});

test('the full content: four figures, the current game, the badges', () => {
  const built = content();
  assert.deepEqual(types(built), [
    'value',
    'value',
    'value',
    'value',
    'status',
    'text',
    'card-list',
  ]);
  const grid = built.components.at(-1);
  assert.equal(grid.display, 'grid');
  assert.deepEqual(grid.items[0], {
    title: 'Prodigy of the Arcade',
    subtitle: 'Crazy Kong',
    badge: { text: '25 pts', color: 'warning' },
    description: 'Score 200,000 points\nCrazy Kong · Arcade\n2026-11-20T19:40:12.000Z',
    links: [
      { url: 'https://retroachievements.org/achievement/293505', label: 'RetroAchievements' },
    ],
    image: 'badge-325551',
  });
  assert.equal(built.components[4].items[0].value, 'Crazy Kong (Arcade)');
});

test('the settings hide the figures and the current game', () => {
  assert.deepEqual(types(content({ settings: { show_stats: false } })), [
    'status',
    'text',
    'card-list',
  ]);
  assert.deepEqual(types(content({ settings: { show_presence: false } })), [
    'value',
    'value',
    'value',
    'value',
    'card-list',
  ]);
});

test('no unlock in 24 hours: the latest known one, or a sentence', () => {
  const idle = toSnapshot(fixture('summary-playertwo'), T0);
  const withLatest = content({ user: { name: 'Two', snapshot: idle, unlocks: [], awards: null } });
  assert.equal(withLatest.components.at(-1).items[0].title, 'Beginner I');
  // Unranked, awards not read yet: those tiles are left out.
  assert.equal(withLatest.components.filter((c) => c.type === 'value').length, 2);
  const none = content({
    user: { name: 'Two', snapshot: { ...idle, latestUnlock: null }, unlocks: [], awards: null },
    language: 'fr',
  });
  assert.equal(none.components.at(-1).text, 'Aucun succès débloqué ces dernières 24 heures.');
});

test('the widget follows the chosen user and the name given in Gladys', async () => {
  const world = await createWorld();
  try {
    const device = await world.add(P2);
    await world.gladys.fake.deviceUpdated({ ...device, name: 'Léa' });
    const ack = await world.gladys.fake.widgetGet('achievements', {
      language: 'fr',
      settings: { user: world.device(P2) },
    });
    const status = ack.data.content.components.find((c) => c.type === 'status');
    assert.deepEqual([status.items[0].label, status.items[0].value], ['Léa', 'Ne joue pas']);
    const first = await world.gladys.fake.widgetGet('achievements', { language: 'en' });
    const grid = first.data.content.components.find((c) => c.type === 'card-list');
    assert.equal(grid.items[0].title, 'Prodigy of the Arcade', 'empty setting: the key owner');
  } finally {
    await world.cleanup();
  }
});
