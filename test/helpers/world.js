// -----------------------------------------------------------------------------
// The integration running against the SDK's fake Gladys and the fake
// RetroAchievements API, with a hand-driven clock and a temporary /data. No
// timer runs: the tests call the refresh cycles themselves.
// -----------------------------------------------------------------------------

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createApp } from '../../src/app.js';
import { API_KEY, createFakeRa } from './fakeRa.js';

/** The test clock starts here, 2.5 minutes after PlayerOne's last rich presence. */
export const T0 = Date.parse('2026-11-20T20:00:00Z');

export async function createWorld({
  config = {},
  devices = [],
  ra = createFakeRa(),
  dataDir,
  timers = false,
  connect = true,
  now = T0,
} = {}) {
  const dir = dataDir ?? (await mkdtemp(path.join(tmpdir(), 'gladys-ra-')));
  const clock = { now };
  const gladys = createFakeGladys({
    config: {
      username: 'PlayerOne',
      api_key: API_KEY,
      users: 'PlayerTwo',
      language: 'en',
      ...config,
    },
    devices,
  });
  const app = createApp({ gladys, fetch: ra.fetch, dataDir: dir, now: () => clock.now, timers });
  app.register();
  if (connect) {
    await gladys.connect();
  }
  return {
    gladys,
    ra,
    app,
    clock,
    dir,
    /** Move the clock forward and run one refresh. */
    async tick(minutes = 5) {
      clock.now += minutes * 60000;
      await app.cycle();
    },
    /** Add the discovered device of a user to Gladys, as the user would. */
    async add(ulid) {
      const device = gladys.fake.discoveredDevices.find((d) => d.external_id.endsWith(`:${ulid}`));
      await gladys.fake.deviceCreated(device);
      return device;
    },
    device(ulid) {
      return gladys.externalIds('user', ulid).device;
    },
    feature(ulid, key) {
      return gladys.externalIds('user', ulid).feature(key);
    },
    async cleanup() {
      await app.stop();
      if (!dataDir) {
        await rm(dir, { recursive: true, force: true });
      }
    },
  };
}
