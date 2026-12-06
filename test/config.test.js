// -----------------------------------------------------------------------------
// The configuration: defaults, cleaning, and the list of followed users.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  MAX_USERS,
  followedUsers,
  isConfigured,
  normalizeConfig,
  refreshPeriodMs,
} from '../src/config.js';

test('an empty configuration gets the defaults and is not configured', () => {
  const config = normalizeConfig();
  assert.deepEqual(config, DEFAULT_CONFIG);
  assert.equal(isConfigured(config), false);
  assert.equal(refreshPeriodMs(config), 5 * 60 * 1000);
});

test('values are cleaned, unknown choices fall back to the defaults', () => {
  const config = normalizeConfig({
    username: ' PlayerOne ',
    api_key: ' key\n',
    refresh_interval: '1',
    language: 'it',
  });
  assert.equal(config.username, 'PlayerOne');
  assert.equal(config.api_key, 'key');
  assert.equal(config.refresh_interval, '5');
  assert.equal(config.language, 'fr');
  assert.equal(isConfigured(config), true);
  assert.equal(refreshPeriodMs(normalizeConfig({ refresh_interval: '30' })), 30 * 60 * 1000);
});

test('the followed users: the key owner first, duplicates ignored whatever the case', () => {
  const users = followedUsers({
    username: 'PlayerOne',
    users: 'playerone, Friend;Other\nfriend  ',
  });
  assert.deepEqual(users, ['PlayerOne', 'Friend', 'Other']);
  const many = Array.from({ length: 20 }, (_, i) => `F${i}`).join(',');
  assert.equal(followedUsers({ username: 'Me', users: many }).length, MAX_USERS);
  assert.deepEqual(followedUsers({ username: '', users: '' }), []);
});
