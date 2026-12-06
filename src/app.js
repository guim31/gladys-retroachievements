// -----------------------------------------------------------------------------
// The integration: wires the RetroAchievements client, the devices, the
// unlock tracker, the widget and the scene declarations to a Gladys client
// (the real one in index.js, the SDK's fake Gladys in the tests).
//
// Refresh: every 5 minutes or more (the configuration), outside the core's
// poll list, so the container refreshes by itself on a timer. Per user and
// per refresh: one summary (points, rank, last game, rich presence) and the
// unlocks of the last 24 hours. The awards (mastered, completed, beaten
// games), which only move when something is unlocked, are read at start,
// after new unlocks, and every 6 hours.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { followedUsers, isConfigured, normalizeConfig, refreshPeriodMs } from './config.js';
import { buildDevice, gameLabel, ulidOf, unlockLabel, userIds, userStates } from './devices.js';
import { ActionFailure, AWARD_LABELS, MESSAGES, REPORT, TEXT, pick } from './i18n.js';
import { createIssueLog } from './issues.js';
import { createRaClient, RaApiError } from './ra/client.js';
import { badgeUrl, toAwards, toSnapshot, toUnlocks } from './ra/model.js';
import { createStore } from './store.js';
import { UNLOCK_WINDOW_MINUTES, observeAwards, observeUnlocks } from './tracker.js';
import { BADGE_KEY, WIDGET, buildAchievementsContent } from './widgets.js';

/** Scene trigger keys fired by the integration (declared in the manifest). */
export const SCENE_TRIGGER_KEYS = ['achievement_unlocked', 'game_award'];

/** Manifest action keys handled here. */
export const ACTION_KEYS = ['check_users'];

/** Scene action keys handled here. */
export const SCENE_ACTION_KEYS = ['get_user_progress'];

/** The awards are read at least this often. */
export const AWARDS_PERIOD_MS = 6 * 60 * 60 * 1000;

/** An unchanged state is sent again this often, so Gladys keeps it recent. */
export const HEARTBEAT_MS = 6 * 60 * 60 * 1000;

/** After a 429, RetroAchievements is left alone this long. */
export const RATE_LIMIT_PAUSE_MS = 15 * 60 * 1000;

const ULID = /^[0-9A-Z]{26}$/i;

/** A user name RetroAchievements does not know is looked up again this often. */
export const NOT_FOUND_RETRY_MS = 60 * 60 * 1000;
const MAX_BADGES = 100;

/**
 * @param {object} options
 * @param {object} options.gladys GladysIntegration or the SDK's fake Gladys
 * @param {typeof fetch} [options.fetch]
 * @param {string} [options.dataDir]
 * @param {() => number} [options.now]
 * @param {boolean} [options.timers] run the refresh timer (the tests drive cycles by hand)
 */
export function createApp({
  gladys,
  fetch = globalThis.fetch,
  dataDir,
  now = () => Date.now(),
  timers = true,
}) {
  const logger = createLogger({ name: 'retroachievements' });
  const issues = createIssueLog(logger);
  const store = createStore({ dir: dataDir, logger });

  let config = normalizeConfig();
  let client = null;
  let clientKey = null;
  /** The resolved users, in the order of the configuration: `{ input, ulid, name }`. */
  let users = [];
  /** Last data of each user, by ULID: `{ snapshot, unlocks, lastUnlock, awards, awardsAt, awardsDue }`. */
  const data = new Map();
  /** Badge images already fetched, by badge name. */
  const badges = new Map();
  /** 'ok' | 'not_configured' | 'auth' | 'unreachable' | 'rate_limit' | 'no_user' — what Gladys was last told. */
  let status = null;
  let down = false;
  let pausedUntil = 0;
  let inFlight = null;
  let timer = null;
  let stopped = false;
  let loaded = false;
  let starting = Promise.resolve();
  /** Some entries could not be resolved (site down, key refused): try them again. */
  let retryResolve = false;
  /** Some entries are unknown names: looked up again at most hourly. */
  let notFoundSince = 0;

  const created = () => new Set((gladys.devices ?? []).map((device) => device.external_id));

  // --- Connection status shown in the Configuration screen ------------------

  async function setStatus(next) {
    if (next === status) {
      return;
    }
    status = next;
    const message = {
      not_configured: MESSAGES.notConfigured,
      auth: MESSAGES.invalidKey,
      unreachable: MESSAGES.unreachable,
      rate_limit: MESSAGES.rateLimited,
      no_user: MESSAGES.noUserFound,
    }[next];
    await gladys.setConnectionStatus(next === 'ok', message).catch((err) => {
      logger.debug(`Connection status not sent (${err.message})`);
    });
  }

  // --- Users ----------------------------------------------------------------

  /**
   * Turn the user names of the configuration into ULIDs, falling back to the
   * last known resolution while the site does not answer (or after a rename).
   * @returns {Promise<Array<{ input: string, ulid?: string, name?: string, points?: number, problem?: 'not_found'|'unresolved', error?: Error }>>}
   */
  async function resolveEntries() {
    const results = [];
    const entries = followedUsers(config);
    for (const input of entries) {
      const cacheKey = input.toLowerCase();
      try {
        if (now() < pausedUntil) {
          // Rate limited: answer from the cache without asking the site.
          throw new RaApiError('rate_limit', 'RetroAchievements rate limit pause', 429);
        }
        const profile = await client.getUserProfile(input);
        store.data.resolved[cacheKey] = profile.ULID;
        results.push({
          input,
          ulid: profile.ULID,
          name: profile.User || input,
          points: Number(profile.TotalPoints) || 0,
        });
      } catch (err) {
        if (err.kind === 'rate_limit' && now() >= pausedUntil) {
          // A 429 here (the action, the timer) pauses the refreshes too.
          pausedUntil = now() + RATE_LIMIT_PAUSE_MS;
        }
        const cached =
          store.data.resolved[cacheKey] ?? (ULID.test(input) ? input.toUpperCase() : undefined);
        if (cached) {
          results.push({ input, ulid: cached, name: input, cached: true, error: err });
        } else {
          results.push({
            input,
            problem: err.kind === 'not_found' ? 'not_found' : 'unresolved',
            error: err,
          });
        }
        if (err.kind === 'auth' || err.kind === 'rate_limit') {
          // Every following call would be refused the same way.
          for (const rest of entries.slice(results.length)) {
            const ulid = store.data.resolved[rest.toLowerCase()];
            results.push(
              ulid
                ? { input: rest, ulid, name: rest, cached: true, error: err }
                : { input: rest, problem: 'unresolved', error: err },
            );
          }
          break;
        }
      }
    }
    return results;
  }

  async function loadUsers() {
    const results = await resolveEntries();
    const seen = new Set();
    users = [];
    for (const result of results) {
      if (result.ulid && !seen.has(result.ulid)) {
        seen.add(result.ulid);
        users.push({ input: result.input, ulid: result.ulid, name: result.name });
      } else if (result.problem === 'not_found') {
        issues.fail(
          `unknown:${result.input.toLowerCase()}`,
          `User "${result.input}" ignored: unknown to RetroAchievements`,
        );
      } else if (result.problem === 'unresolved') {
        // The cause (key refused, site down) is logged once by handleError.
        logger.debug(`User "${result.input}" not resolved for now (${result.error.message})`);
      }
    }
    for (const ulid of [...data.keys()]) {
      if (!seen.has(ulid)) {
        data.delete(ulid);
      }
    }
    retryResolve = results.some((result) => result.problem === 'unresolved' || result.cached);
    const anyNotFound = results.some((result) => result.problem === 'not_found');
    notFoundSince = anyNotFound ? notFoundSince || now() : 0;
    return results;
  }

  function nameOf(user) {
    return data.get(user.ulid)?.snapshot?.user || user.name;
  }

  // --- Devices --------------------------------------------------------------

  async function publishDevices() {
    await gladys.publishDiscoveredDevices(
      users.map((user) =>
        buildDevice(gladys, { ulid: user.ulid, name: nameOf(user) }, config.language),
      ),
    );
  }

  function statesOf(ulid) {
    const entry = data.get(ulid);
    return entry?.snapshot ? userStates(gladys, entry, config.language) : [];
  }

  // --- Refresh cycle --------------------------------------------------------

  /**
   * One refresh of every user. Errors are logged (once while they last),
   * never thrown.
   */
  function cycle() {
    if (!inFlight) {
      inFlight = runCycle().finally(() => {
        inFlight = null;
      });
    }
    return inFlight;
  }

  async function runCycle() {
    if (gladys.connected === false || !client || users.length === 0) {
      logger.debug('Refresh skipped (not connected, not configured or no user)');
      return;
    }
    if (now() < pausedUntil) {
      logger.debug('Refresh skipped (RetroAchievements rate limit pause)');
      return;
    }
    const createdSet = created();
    const states = [];
    const events = [];
    let changed = false;

    let failed = false;
    let answered = 0;
    const userFailures = [];
    for (const user of users) {
      let result;
      try {
        result = await refreshUser(user);
      } catch (err) {
        if (err instanceof RaApiError && err.kind === 'not_found') {
          answered += 1;
          issues.fail(`missing:${user.ulid}`, `User "${user.input}" unknown to RetroAchievements`);
          continue;
        }
        if (err instanceof RaApiError && (err.kind === 'auth' || err.kind === 'rate_limit')) {
          // Every following call would be refused the same way. The users
          // already read keep their states and events.
          await handleError(err);
          failed = true;
          break;
        }
        // One user failing (a bad answer, a timeout) does not hold the others.
        userFailures.push({ user, err });
        continue;
      }
      answered += 1;
      issues.ok(`user:${user.ulid}`, `User "${user.input}" refreshed again`);
      issues.ok(`missing:${user.ulid}`, `User "${user.input}" found again`);
      changed ||= result.changed;
      events.push(...result.events);
      if (createdSet.has(userIds(gladys, user.ulid).device)) {
        states.push(...statesOf(user.ulid));
      }
    }
    if (!failed && answered === 0 && userFailures.length > 0) {
      // Nobody answered: the site is down, not one user.
      await handleError(userFailures.at(-1).err);
      failed = true;
    } else {
      for (const { user, err } of userFailures) {
        issues.fail(`user:${user.ulid}`, `User "${user.input}" not refreshed (${err.message})`);
      }
    }
    if (!failed) {
      if (down || status !== 'ok') {
        issues.ok('ra', 'RetroAchievements answers again');
      }
      down = false;
      await setStatus('ok');
    }

    await publish(states);
    for (const event of events) {
      logger.debug(`Scene event ${event.key} for ${event.data.user_name}`);
      await gladys.publishSceneEvent(event.key, event.data).catch((err) => {
        issues.fail('scene-event', `Scene event not accepted by Gladys (${err.message})`);
      });
    }
    if (changed) {
      gladys.requestWidgetRefresh(WIDGET.ACHIEVEMENTS);
    }
    await store.save();
    logger.debug(`Refresh done: ${users.length} user(s), ${events.length} event(s)`);
  }

  /** Read one user; throws the API errors. */
  async function refreshUser(user) {
    const at = now();
    const summary = await client.getUserSummary(user.ulid);
    const unlocks = toUnlocks(
      await client.getUserRecentAchievements(user.ulid, UNLOCK_WINDOW_MINUTES),
    );
    const snapshot = toSnapshot(summary, at);
    const previous = data.get(user.ulid);
    const entry = previous ?? { awards: null, awardsAt: 0, awardsDue: true, lastUnlock: null };

    // Nothing is recorded before every request of this user has succeeded:
    // a failure halfway must not swallow the events.
    const observed = observeUnlocks(store.data.tracks[user.ulid], unlocks, at);
    let track = observed.track;
    if (observed.skipped > 0) {
      logger.debug(`${observed.skipped} older unlock(s) of ${snapshot.user} not announced`);
    }

    // The awards follow the unlocks; the site may grant them a moment later,
    // so they are read again at the next refresh too.
    const newUnlocks = observed.fresh.length > 0;
    const awardsDue =
      entry.awardsDue || newUnlocks || observed.baseline || at - entry.awardsAt >= AWARDS_PERIOD_MS;
    let freshAwards = [];
    let awardsRead = !awardsDue;
    if (awardsDue) {
      let awards = null;
      try {
        awards = toAwards(await client.getUserAwards(user.ulid));
      } catch (err) {
        if (err instanceof RaApiError && (err.kind === 'auth' || err.kind === 'rate_limit')) {
          throw err;
        }
        // The awards come again at the next refresh; the unlocks go on.
        logger.debug(`Awards of ${snapshot.user} not read (${err.message})`);
      }
      if (awards) {
        // After a long stop the awards are recorded silently, like the unlocks.
        const result = observeAwards(track, awards.awards, at, { baseline: observed.baseline });
        track = result.track;
        freshAwards = result.fresh;
        entry.awards = {
          mastered: awards.mastered,
          completed: awards.completed,
          beaten: awards.beaten,
        };
        entry.awardsAt = at;
        awardsRead = true;
      }
    }
    entry.awardsDue = newUnlocks || !awardsRead;
    store.data.tracks[user.ulid] = track;

    const candidates = [unlocks[0], snapshot.latestUnlock, entry.lastUnlock].filter(Boolean);
    entry.lastUnlock = candidates.sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0] ?? null;
    const changed =
      !previous?.snapshot ||
      newUnlocks ||
      freshAwards.length > 0 ||
      previous.unlocks.length !== unlocks.length ||
      previous.snapshot.playing !== snapshot.playing ||
      previous.snapshot.game?.id !== snapshot.game?.id ||
      previous.snapshot.richPresence !== snapshot.richPresence ||
      previous.snapshot.hardcorePoints !== snapshot.hardcorePoints;
    entry.snapshot = snapshot;
    entry.unlocks = unlocks;
    data.set(user.ulid, entry);

    const device = userIds(gladys, user.ulid).device;
    const events = [
      ...observed.fresh.map((unlock) => ({
        key: 'achievement_unlocked',
        data: {
          user: device,
          user_name: snapshot.user,
          mode: unlock.hardcore ? 'hardcore' : 'softcore',
          achievement: unlock.title,
          description: unlock.description,
          points: unlock.points,
          game: unlock.game,
          console: unlock.console,
          badge_url: unlock.badge ? badgeUrl(unlock.badge) : '',
        },
      })),
      ...freshAwards.map((award) => ({
        key: 'game_award',
        data: {
          user: device,
          user_name: snapshot.user,
          kind: award.kind,
          kind_label: pick(AWARD_LABELS, config.language)[award.kind],
          game: award.game,
          console: award.console,
        },
      })),
    ];
    return { changed, events };
  }

  async function publish(states) {
    if (states.length === 0) {
      return;
    }
    try {
      await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
      issues.ok('publish', 'States accepted by Gladys again');
    } catch (err) {
      issues.fail('publish', `States not accepted by Gladys (${err.message})`);
    }
  }

  async function handleError(err) {
    down = true;
    if (err instanceof RaApiError && err.kind === 'auth') {
      issues.fail('ra', `RetroAchievements: ${err.message}`);
      await setStatus('auth');
      return;
    }
    if (err instanceof RaApiError && err.kind === 'rate_limit') {
      pausedUntil = now() + RATE_LIMIT_PAUSE_MS;
      issues.fail('ra', `RetroAchievements: ${err.message}, pausing 15 minutes`);
      await setStatus('rate_limit');
      return;
    }
    issues.fail('ra', `RetroAchievements: ${err.message}`);
    await setStatus('unreachable');
  }

  // --- Timer ----------------------------------------------------------------

  function schedule() {
    clearTimeout(timer);
    timer = null;
    if (!timers || stopped) {
      return;
    }
    timer = setTimeout(async () => {
      timer = null;
      try {
        // Users not resolved at start (site down) are tried again; a name the
        // site does not know (a typo) only once an hour.
        const notFoundDue = notFoundSince !== 0 && now() - notFoundSince >= NOT_FOUND_RETRY_MS;
        if (client && (retryResolve || notFoundDue) && now() >= pausedUntil) {
          if (notFoundDue) {
            notFoundSince = now();
          }
          const results = await loadUsers();
          const refused = results.find(
            (result) => result.error?.kind === 'auth' || result.error?.kind === 'rate_limit',
          );
          if (refused) {
            await handleError(refused.error);
          }
          await publishDevices();
        }
        await cycle();
      } catch (err) {
        logger.debug(`Refresh failed (${err.message})`);
      } finally {
        schedule();
      }
    }, refreshPeriodMs(config));
    timer.unref?.();
  }

  // --- Start / restart ------------------------------------------------------

  /** (Re)start with the current config, one start at a time. */
  function start() {
    const next = starting.catch(() => {}).then(() => restart());
    starting = next;
    return next;
  }

  /** Resolve, read, publish the devices. */
  async function restart() {
    stopped = false;
    clearTimeout(timer);
    timer = null;
    // A refresh started with the previous configuration ends first, so the
    // first refresh below runs with the new one.
    await inFlight?.catch(() => {});
    if (!loaded) {
      await store.load();
      loaded = true;
    }
    if (!isConfigured(config)) {
      client = null;
      users = [];
      logger.info('Not configured yet: waiting for the user name and the Web API key');
      await setStatus('not_configured');
      await gladys.publishDiscoveredDevices([]);
      gladys.requestWidgetRefresh(WIDGET.ACHIEVEMENTS);
      return;
    }
    if (!client || clientKey !== config.api_key) {
      // A new key starts afresh; the same key keeps a running 429 pause.
      pausedUntil = 0;
    }
    client = createRaClient({ apiKey: config.api_key, fetch });
    clientKey = config.api_key;
    status = null;
    notFoundSince = 0;
    const results = await loadUsers();
    const failure = results.find((result) => result.error && result.error.kind !== 'not_found');
    if (failure && users.every((user) => results.find((r) => r.ulid === user.ulid)?.cached)) {
      // Nothing answered: say why, and still show the users known from before.
      await handleError(failure.error);
    } else if (users.length === 0) {
      await setStatus('no_user');
    }
    if (users.length > 0 && status !== 'auth' && status !== 'rate_limit') {
      await cycle();
      if (status === 'ok') {
        logger.info(`RetroAchievements reachable: ${users.length} user(s) followed`);
      }
    }
    await publishDevices();
    gladys.requestWidgetRefresh(WIDGET.ACHIEVEMENTS);
    schedule();
  }

  // --- Handlers -------------------------------------------------------------

  function userFromField(externalId) {
    const ulid = ulidOf(gladys, externalId);
    return ulid ? users.find((user) => user.ulid === ulid) : undefined;
  }

  const handlers = {
    async connected() {
      try {
        config = normalizeConfig(await gladys.getConfig());
        await start();
      } catch (err) {
        logger.error(`Post-connection initialization failed: ${err.message}`);
        status = null;
        await gladys.setConnectionStatus(false, MESSAGES.initFailed).catch(() => {});
      }
    },

    async configUpdated(newConfig) {
      logger.info('Configuration updated');
      config = normalizeConfig(newConfig);
      await start();
    },

    async scanRequest() {
      logger.info('Scan requested: publishing the RetroAchievements users');
      await publishDevices();
    },

    /**
     * A device just added (or updated) in Gladys: the SDK forgot its states,
     * everything is published again now (Gladys drops states sent before the
     * feature exists), and the widget may now name it.
     */
    async deviceCreated(device) {
      const ulid = ulidOf(gladys, device.external_id);
      if (!ulid) {
        return;
      }
      gladys.forgetPublishedStates(device.external_id);
      if (data.get(ulid)?.snapshot) {
        await publish(statesOf(ulid));
      } else {
        await cycle();
      }
      gladys.requestWidgetRefresh(WIDGET.ACHIEVEMENTS);
    },

    async deviceDeleted() {
      gladys.requestWidgetRefresh(WIDGET.ACHIEVEMENTS);
    },

    async checkUsers() {
      logger.info('Action: check the users');
      if (!isConfigured(config) || !client) {
        throw new ActionFailure(MESSAGES.notConfigured);
      }
      const results = await resolveEntries();
      await store.save();
      const live = results.filter((result) => result.ulid && !result.cached);
      if (live.length === 0) {
        const error = results.find((result) => result.error)?.error;
        if (error?.kind === 'auth') throw new ActionFailure(MESSAGES.invalidKey);
        if (error?.kind === 'rate_limit') throw new ActionFailure(MESSAGES.rateLimited);
        if (error && error.kind !== 'not_found') throw new ActionFailure(MESSAGES.unreachable);
        throw new ActionFailure(MESSAGES.noUserFound);
      }
      const message = {};
      for (const language of Object.keys(REPORT)) {
        const text = REPORT[language];
        const format = new Intl.NumberFormat(language);
        message[language] = results
          .map((result) => {
            if (result.problem === 'not_found') return text.notFound(result.input);
            if (result.cached || result.problem) return text.unresolved(result.input);
            return text.found(result.name, format.format(result.points));
          })
          .join(' · ');
      }
      return message;
    },

    /** Scene action: the last known progress of one user, for the next steps. */
    async getUserProgress(fields) {
      const user = userFromField(fields.user);
      if (!user) {
        throw new ActionFailure(MESSAGES.unknownUser);
      }
      const entry = data.get(user.ulid);
      if (!entry?.snapshot) {
        throw new ActionFailure(MESSAGES.noDataYet);
      }
      const { snapshot } = entry;
      return {
        user_name: snapshot.user,
        in_game: snapshot.playing,
        game: snapshot.playing ? gameLabel(snapshot.game) : '',
        rich_presence: snapshot.playing ? (snapshot.richPresence ?? '') : '',
        points_hardcore: snapshot.hardcorePoints,
        points_softcore: snapshot.softcorePoints,
        rank: snapshot.rank ?? 0,
        achievements_24h: entry.unlocks.length,
        last_achievement: entry.lastUnlock ? unlockLabel(entry.lastUnlock) : '',
        mastered_games: entry.awards?.mastered ?? 0,
      };
    },

    async widgetGet({ settings = {}, language } = {}) {
      const lang = ['en', 'fr', 'de', 'es'].includes(language) ? language : config.language;
      const chosen = userFromField(settings.user) ?? users[0];
      const device = chosen
        ? (gladys.devices ?? []).find((d) => d.external_id === userIds(gladys, chosen.ulid).device)
        : undefined;
      const entry = chosen ? data.get(chosen.ulid) : undefined;
      if (settings.user && !userFromField(settings.user) && isConfigured(config)) {
        return {
          ttl_seconds: 60,
          components: [{ type: 'text', variant: 'body', text: pick(TEXT.pickUser, lang) }],
        };
      }
      const formatter = new Intl.DateTimeFormat(lang, { dateStyle: 'short', timeStyle: 'short' });
      return buildAchievementsContent({
        configured: isConfigured(config),
        user: entry?.snapshot
          ? {
              // The name given in Gladys when the device is added.
              name: device?.name ?? entry.snapshot.user,
              snapshot: entry.snapshot,
              unlocks: entry.unlocks,
              awards: entry.awards,
            }
          : null,
        down,
        settings,
        language: lang,
        ttlSeconds: refreshPeriodMs(config) / 1000,
        formatDate: (ms) => formatter.format(new Date(ms)),
      });
    },

    async widgetGetImage(imageKey) {
      const badge = BADGE_KEY.exec(String(imageKey))?.[1];
      if (!badge || !client) {
        throw new Error(`Unknown image ${imageKey}`);
      }
      if (!badges.has(badge)) {
        badges.set(badge, await client.getBadge(badge));
        if (badges.size > MAX_BADGES) {
          badges.delete(badges.keys().next().value);
        }
      }
      return badges.get(badge);
    },
  };

  return {
    handlers,
    cycle,
    get config() {
      return config;
    },
    get users() {
      return users;
    },

    /** Register every handler on the Gladys client, before connect(). */
    register() {
      gladys.on('connected', handlers.connected);
      gladys.onConfigUpdated(handlers.configUpdated);
      gladys.onScanRequest(handlers.scanRequest);
      gladys.onDeviceCreated(handlers.deviceCreated);
      gladys.onDeviceUpdated(handlers.deviceCreated);
      gladys.onDeviceDeleted(handlers.deviceDeleted);
      gladys.onAction('check_users', handlers.checkUsers);
      gladys.onSceneAction('get_user_progress', handlers.getUserProgress);
      gladys.onWidgetGet(WIDGET.ACHIEVEMENTS, handlers.widgetGet);
      gladys.onWidgetGetImage(handlers.widgetGetImage);
    },

    async stop() {
      stopped = true;
      clearTimeout(timer);
      timer = null;
      await inFlight?.catch(() => {});
      await store.save();
    },
  };
}
