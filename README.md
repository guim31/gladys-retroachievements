# RetroAchievements for Gladys Assistant

A [Gladys Assistant](https://gladysassistant.com) external integration that follows the **retro game achievements**
of chosen [RetroAchievements](https://retroachievements.org) users (yours, your friends', your children's) through
the official **RetroAchievements Web API**:

- **one device per user**: hardcore and softcore points, RetroPoints, site rank, in game, current game and its rich
  presence, last achievement, achievements of the last 24 hours, mastered, completed and beaten games;
- **scene triggers**: _achievement unlocked_ (hardcore or softcore filter) and _game mastered or beaten_ (filter on
  the kind of award);
- **a scene action**, _Read a RetroAchievements user_, to use the points, the current game or the last achievement
  in a scene;
- **a dashboard widget**: the latest unlocks with their **badges**, the key figures and the current game.

Read-only: nothing is ever changed on RetroAchievements. **Not affiliated with RetroAchievements.org.**

> **Developed without a RetroAchievements account at hand: feedback welcome.** The code is tested against a fake
> server faithful to the API documentation and to the server code (RAWeb); against the live service, only the
> refused key (HTTP 401) and the badge download have been checked.

## Requirements

- Gladys Assistant **5.1.0** or later.
- A free RetroAchievements account and its **Web API key** (retroachievements.org, settings, "Keys" section).
- The user names to follow: any profile can be followed with your key.

## Installation

In Gladys: **Integrations → Install from GitHub**, paste `https://github.com/guim31/gladys-retroachievements`, then
fill in your user name and the Web API key (and the friends to follow) in the **Configuration** tab, and add the
users from the **Discovery** tab. The **Check the users** button checks the key and finds every user entered.

The full user documentation is in [English](docs/en.md), [French](docs/fr.md), [German](docs/de.md) and
[Spanish](docs/es.md).

## How it works

- The container refreshes by itself on a timer (5 to 30 minutes, 5 by default), outside the core's poll list:
  the devices are published with `should_poll: false`.
- Per user and per refresh: `API_GetUserSummary` (points, rank, last game, rich presence) and
  `API_GetUserRecentAchievements` (unlocks of the last 24 hours). `API_GetUserAwards` (mastered, completed, beaten)
  is read at start, after new unlocks and every 6 hours; `API_GetUserProfile` turns the user names into the ULID,
  the stable id of an account, at start. About 1,200 calls a day for two users. A 429 pauses the refreshes for 15
  minutes.
- "In game" means a rich presence updated in the last 10 minutes (the summary's `Status` field is always
  "Offline" in the server code, so it is not used).
- New unlocks and awards are found by comparing with what was seen before, kept in
  `/data/retroachievements-state.json` with the resolved user names: a restart fires nothing twice and misses
  nothing. The key is never written there, nor in the logs.
- Only changed states are sent to Gladys, with a heartbeat every 6 hours.

## Limits

- "In game" depends on the rich presence: a game without it, or an offline session, may not show.
- Unlocks are seen at the next refresh; more than 10 at once for one user only fire the 10 newest.
- An award hidden on the profile is counted but fires no trigger.
- 10 users at most.

## Development

```bash
npm install
npm test                 # node --test, against the SDK's fake Gladys and a fake RetroAchievements API
npm run lint
npm run format:check
node scripts/probe.mjs   # read-only probe of the real API (needs the network)
```

`scripts/probe.mjs` runs the integration's own client against retroachievements.org: with no environment, a fake
key that every endpoint must refuse; with `RA_API_KEY` and `RA_USER`, a real read that prints only the shape of
the answers (no name, no ULID, no key).

Project rules for contributors and coding assistants: [CLAUDE.md](CLAUDE.md). Releases are made with the
**Release** workflow (Actions → Release), which bumps the versions and builds the image.

## Credits

- [RetroAchievements](https://retroachievements.org) and its
  [API documentation](https://api-docs.retroachievements.org); the answer shapes of the test fixtures follow its
  examples. The status codes were checked in the server code,
  [RAWeb](https://github.com/RetroAchievements/RAWeb) (read only, nothing copied).
- The official JavaScript client [`@retroachievements/api`](https://github.com/RetroAchievements/api-js) (MIT),
  read for the answer shapes; it is not a dependency.
- [Gladys Assistant](https://github.com/GladysAssistant/Gladys) and its
  [integration SDK](https://github.com/GladysAssistant/integration-sdk-js), by Pierre-Gilles Leymarie and the
  contributors.
- The RetroAchievements logos of the cover come from the RAWeb repository (`public/assets/images`) and belong
  to RetroAchievements.org.

## License

[Apache-2.0](LICENSE).
