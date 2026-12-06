# RetroAchievements fixtures

Answers of the RetroAchievements Web API, with the field names, types and
shapes of the official documentation (api-docs.retroachievements.org) and
of the server code that produces them (RAWeb `public/API/*.php`, GPL-3.0, read
only, not copied). User names, ULIDs and dates are invented; game and
achievement titles come from the documentation examples.

- `profile-playerone.json`: `API_GetUserProfile.php`.
- `summary-playerone.json`: `API_GetUserSummary.php?g=1&a=3` of a user in game
  (rich presence updated 2.5 minutes before the test clock, 2026-11-20 20:00 UTC).
- `summary-playertwo.json`: an unranked user who has not played for days.
- `recent-playerone.json`: `API_GetUserRecentAchievements.php?m=1440`, newest first.
- `awards-playerone.json`, `awards-playertwo.json`: `API_GetUserAwards.php`.
- `unauthenticated.json`: the HTTP 401 body of a missing or wrong `y` key.
