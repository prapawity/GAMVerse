# Contributing to GAMVerse

Thanks for helping. By contributing you agree that your work is licensed under the project's [AGPL-3.0 license](../LICENSE) and that you follow the [code of conduct](CODE_OF_CONDUCT.md). The full rulebook for contributors and coding agents is [AGENTS.md](../AGENTS.md): read it before changing code. This page is the short version.

## Set up

```sh
docker compose up -d          # Postgres, LiveKit, API, realtime, Vite and Caddy
```

Open https://localhost:5173 (trust the local development certificate when asked). See [README.md](../README.md#run-locally) for custom hostnames and the maintainer portal.

## Make a change

1. Branch from `main`. Keep one change per pull request; multi-phase work gets a short plan under **Open work** in `PROJECT_DOCS.md` first.
2. Put code where AGENTS.md says it belongs. Rules shared by client and server live once in `packages/shared`; do not grow the large "god-files".
3. The server owns movement, collision and permissions. Never trust client coordinates or client-supplied roles.
4. Schema changes go in a new numbered migration. Never edit an applied migration.
5. Update `README.md` for setup or public behaviour changes and `PROJECT_DOCS.md` for architecture decisions.

## Check it

```sh
pnpm build                                  # required for any TypeScript change
pnpm test                                   # shared and client tests
pnpm --filter @gammyverse/server test       # server tests
```

New `*.test.ts` files only run once they are added to the package's `test` script. Behaviour changes need a test that fails without the change, or a stated browser check. Multiplayer changes are checked with two browser sessions on the Compose stack.

## Ask first

Talk to the owner before changing production deploy files (`compose.production.yaml`, `Caddyfile`), secrets or `.env*` files, deleting data or volumes, editing applied migrations, adding a source-code license, or adding third-party asset packs. Never commit `.env`, certificates, `.loadtest/` output or dependency backups.

## Report problems

Use the issue templates for bugs and ideas. Report security problems privately as described in [SECURITY.md](SECURITY.md).
