# GAMVerse agent rules

This is the single rulebook for coding agents (Claude, Codex) and contributors. `CLAUDE.md` only imports this file. Product and architecture background: `README.md` and the **Current implementation** section of `PROJECT_DOCS.md`. The archived sections of `PROJECT_DOCS.md` may describe superseded behaviour, so check the code before relying on them.

## Commands

| Task | Command |
| --- | --- |
| Full local stack (Postgres, LiveKit, API, realtime, Vite, Caddy) | `docker compose up -d` → https://localhost:5173 |
| App processes only (no DB, LiveKit or proxy) | `pnpm dev` |
| Type check + production bundles (all packages) | `pnpm build` |
| Shared tests | `pnpm test` (runs `packages/shared/src/index.test.ts` only) |
| Server tests | `pnpm --filter @gammyverse/server test` (runs `src/auth.test.ts` only) |
| Rust movement rules | `cd rust && cargo test` |
| Write the answers that the Rust rules are tested against | `pnpm --filter @gammyverse/shared rules:corpus` |

- The tooling is pinned to pnpm 11.25.0 (`packageManager`). If `pnpm` is not on PATH, use `corepack pnpm`. Dependencies are normally installed inside the dev container.
- Each package's test script names its test files explicitly. **A new `*.test.ts` file does not run until you add it to that package's `test` script.**
- All shared, client and server tests pass; treat any failure as new.

## Where code goes

| Concern | Owner |
| --- | --- |
| Accounts, sessions, custom avatars | `packages/server/src/auth/` |
| Office membership, map and prop persistence, invites | `packages/server/src/offices/repository.ts` |
| Movement, auto travel, seating, vehicles, zones, presence | `packages/server/src/offices/OfficeRoom.ts` |
| HTTP API and realtime process setup | `packages/server/src/entrypoints/` |
| LiveKit token grants | `packages/server/src/media/service.ts` |
| Shared geometry, collision, movement math, prop catalog, map generator | `packages/shared/src/` |
| React routes, office controls, editor, media UI | `packages/client/src/ui/` |
| 3D/2D world rendering and camera | `packages/client/src/world/` |
| Frontend asset paths and loaders | `packages/client/src/assets/` |
| Database schema | `packages/server/migrations/` + registration in `packages/server/src/infra/db.ts` |

### Structure rules for new code

- **Do not grow the god-files.** `client/src/world/WorldCanvas.tsx`, `client/src/ui/OfficeApp.tsx`, `server/src/offices/OfficeRoom.ts` and `shared/src/roomLayout.ts` are already very large. Put new logic in a new focused module next to them (for example `client/src/world/camera/`) and import it. When you change a block inside a god-file, extract it if the change allows.
- **Pure logic belongs in `packages/shared` or a standalone module, not in a React component or a render loop.** Math, validation, state transitions and geometry must be functions you can test without Three.js scenes, React or Colyseus.
- **If both client and server use a rule, it lives once in `packages/shared`.** Never copy collision, movement or catalog logic into one side.
- **`rust/office-rules` repeats movement rules of `shared` for the planned Rust server; TypeScript is the reference.** Change the rule in `shared`, run `rules:corpus`, then change Rust until its tests pass.
- **Dependencies point one way:** `client` and `server` → `shared`. `shared` imports neither. Inside the client, `ui/` may render `world/`, but `world/` must not import `ui/`. Pass state down as props/refs (the existing `cameraYawRef` pattern) instead of upward callbacks that reach into the owner.
- **Name tunables as constants with units** (for example `FPP_FOV_DEG`, `POLL_INTERVAL_MS`) at the top of the module, or in `CAMERA`/`WORLD` in shared when both sides use them.
- **Tests sit next to the module** (`foo.ts` + `foo.test.ts`) and are registered in the package `test` script.

## Contracts to keep

- The browser sends movement intent. The Colyseus room owns positions, collision, facing, room/voice membership and the results broadcast to other clients. Never trust client coordinates.
- Check office membership and role on the server for every persistent or media action. A route, room name or client value is not authorization.
- Map geometry and office props have separate versioned persistence paths. A stale map draft must not erase newer props.
- Every message payload is validated in `shared` (for example `isValidMovementInput`) before the server uses it. Extend the validator in the same change that adds a field.
- Schema changes go in a new numbered SQL migration plus its `initializeDatabase()` entry. Never edit an applied migration.
- Adding a character preset also needs a new migration that rebuilds the `app_users_character_id_allowed` constraint from the full shared preset list (see migrations `037`–`040`); otherwise choosing it fails with HTTP 500. A server test keeps the newest constraint migration in step with `KENNEY_CHARACTER_IDS`.
- Transporter types live once in `packages/shared/src/transporters.ts`; the catalog, collision widths and id list derive from it.
- Load runtime models from `packages/client/public/assets` through the asset helpers. Props are voxel models defined in code in `packages/shared/src/voxelProps/`. Keep every third-party license notice with its assets.
- Keep the API/realtime process split and the private internal-service token boundary.

## Plans and docs

- Multi-phase work gets a short plan under **Open work** in `PROJECT_DOCS.md` before coding, and the plan is removed once done. Each phase is one PR and leaves the game playable.
- Update `README.md` for setup or public behaviour changes, and the current section of `PROJECT_DOCS.md` for durable architecture decisions. `PROJECT_DOCS.md` is the only project document; do not add other Markdown docs (images for the README live in `docs/media`). The GitHub community files in `.github/` (`CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, the pull request and issue templates) are the exception; keep them short and pointing back here.

## Verifying work

- `pnpm build` must pass for any TypeScript change.
- Behaviour changes need a test that fails when the change is reverted, or a stated browser check.
- A new or changed screen is designed and checked by `gamverse-ux`; `scripts/ui-review/measureScreen.mjs` measures letters, colour pairs and press targets in the running page.
- Multiplayer behaviour (movement, facing, presence, voice zones) is verified with two browser sessions on the Compose stack. Say which checks were run and which were not.

## Agents

Project agents live in `.claude/agents/` (Claude) and `.codex/agents/` (Codex). Each one points back to this file for the rules. Delegate to the agent that owns the area; generic Claude agent types are blocked by the hook in `.claude/settings.json`.

| Area | Claude | Codex |
| --- | --- | --- |
| Client UI, world, camera, 2D map, voice sessions | `gamverse-client-dev` (sonnet) | `gamverse-client` |
| Server, shared rules, media grants, migrations | `gamverse-server-dev` (sonnet) | `gamverse-server` |
| UX/UI of every screen and tool: design before building, review in the browser, check after | `gamverse-ux` (opus) | `gamverse-ux` |
| Review | `gamverse-reviewer` (opus) for Codex diffs | `gamverse-reviewer` for plans and Claude diffs |
| Build/test runs and counts | `gamverse-verifier` (haiku) | — |

Codex implements by default; the Claude dev agents are for when Codex is unavailable or the work needs the live Compose stack. The implementer never reviews its own work.

## Ask the owner first

Production deploys and `compose.production.yaml`/`Caddyfile` changes, secrets and `.env*` files, data deletion or volume removal, applied migrations, adding a source-code license, and new third-party asset packs.

`.env`, local certificates, `.loadtest/` output and dependency backups are private or generated. Never commit them.
