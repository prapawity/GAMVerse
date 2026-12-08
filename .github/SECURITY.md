# Security policy

## Supported versions

Only the latest release and `main` receive security fixes. GAMVerse is an active prototype; the production Compose profile has not been validated as a public deployment.

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Report it privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. If that option is not available to you, contact the repository owner, [prapawity](https://github.com/prapawity), directly on GitHub.

Include:

- what is affected (account and session handling, office or role permissions, media grants, the maintainer portal, the realtime room, the production profile, …),
- steps to reproduce, or a proof of concept against your own local stack,
- the impact you expect, and any fix you suggest.

Test only against a stack you run yourself (`docker compose up -d`). Do not test against someone else's deployment, and do not access, change or delete other people's data.

## What to expect

- We aim to acknowledge a report within 7 days.
- We will tell you whether we accept the issue and keep you informed while a fix is prepared.
- We credit reporters in the release notes unless you ask us not to.

## Scope notes

These are known, documented limits rather than vulnerabilities (see `PROJECT_DOCS.md`):

- Self-hosted LiveKit cannot revoke an already issued token; an old token can reach an abandoned media room until it expires, but does not authorize the new room.
- Runtime diagnostics and system health are lightweight, process-local monitoring.
