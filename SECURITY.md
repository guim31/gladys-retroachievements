# Security policy

## Reporting a vulnerability

Please do **not** report a security problem in a public issue, pull request or
forum post.

Report it privately through GitHub instead: open the **Security** tab of this
repository, then **Report a vulnerability**.

No such button? Private reporting is not enabled yet: open an issue that only
asks the maintainers for a private contact, without any detail of the problem,
and send the report there.

Include, when you can:

- the version of the integration and of Gladys;
- what an attacker can do, and the steps to reproduce it;
- the log lines that help (remove tokens, passwords and addresses first).

The fix ships as a new version of the integration, and the advisory is
published once users can update.

## Supported versions

Only the latest release receives security fixes: update the integration from
Gladys before reporting a problem.

## Scope

In scope: the code of this repository and the Docker image it publishes.

What the integration handles:

- **Secrets**: the RetroAchievements Web API key lives in the Gladys
  configuration (a `secret` field, never sent back to the browser). The
  integration sends it only to `https://retroachievements.org/API/`, in the
  query string as the API requires, and never writes it to the logs or to
  `/data`: error messages are built without the request URL and scrubbed of
  the key.
- **`/data`**: `retroachievements-state.json` holds the user names already
  resolved to their ULID (the public, stable id of an account) and, per user,
  the keys of the unlocks and awards already seen. No key, no password.
- **Network**: outgoing HTTPS to `retroachievements.org` (the API) and
  `media.retroachievements.org` (the badge images of the widget) only. The
  integration opens no port and listens to nothing; it is read-only on
  RetroAchievements.

Out of scope: Gladys Assistant itself (see its
[security policy](https://github.com/GladysAssistant/Gladys/security/policy)),
and RetroAchievements and its Web API (report those to RetroAchievements).
