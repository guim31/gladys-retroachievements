# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-06

### Added

- One Gladys device per followed RetroAchievements user (your account and up to
  9 friends): hardcore and softcore points, RetroPoints, site rank, in game,
  current game, rich presence, last achievement, achievements of the last 24
  hours, mastered, completed and beaten games.
- Scene triggers: achievement unlocked (filter hardcore or softcore), game
  mastered or beaten (filter on the kind of award); nothing fired twice across
  restarts.
- Scene action "Read a RetroAchievements user": points, rank, current game,
  rich presence and last achievement for the next steps of a scene.
- "RetroAchievements" dashboard widget: the latest unlocks with their badges,
  the key figures and the current game, each block can be hidden.
- "Check the users" button in the configuration: checks the Web API key and
  finds every user entered.
- Feature names, messages and documentation in English, French, German and
  Spanish.

[Unreleased]: https://github.com/guim31/gladys-retroachievements/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-retroachievements/releases/tag/v1.0.0
