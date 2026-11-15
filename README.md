# Monopoly Luxe

Premium browser multiplayer board game inspired by classic property-trading games.

## Status

The canonical application lives in this repository. The client is React + TypeScript + Vite. Critical game rules are shared with a Supabase Edge Function so online rooms are server-authoritative: the browser sends intents, while the server validates the actor, turn, phase, auction/trade constraints, and persists the resulting room snapshot.

The current board intentionally keeps **42 logical spaces** because the rectangular 13×10 perimeter is already integrated throughout the rules and UI. Changing to 40 is a separate rules migration, not a cosmetic edit.

## Product

- 2–6 players
- private room create/join/reconnect
- AI players
- auctions
- company purchases and rent
- color monopolies, houses and hotels
- railroads and utilities
- jail and doubles
- Chance / Treasury events
- trading
- bankruptcy and winner detection
- local practice mode
- premium dark / walnut / brushed-metal / gold UI
- responsive horizontal board with an intentional mobile board scroller

Property groups use global companies ordered broadly from lower-priced game assets toward premium groups. Game prices are fixed balancing values and are **not** live market-cap data.

## Architecture

```text
Browser
  React / Vite / TypeScript
  src/contexts/GameContext.tsx
        |
        | validated intent
        v
Supabase Edge Function
  supabase/functions/game-room/index.ts
        |
        | applyIntent()
        v
Shared canonical rules
  supabase/functions/_shared/
    gameEngine.ts
    actions.ts
    boardData.ts
    types.ts
        |
        v
PostgreSQL
  luxe_rooms
  luxe_rate_limits
```

The browser wrapper files in `src/lib/` re-export canonical shared rules where appropriate so local practice and regression tests exercise the same rules as the online service.

### Concurrency and reconnect

Online actions include a room version. The Edge Function updates a room only when the submitted version matches the stored version, preventing two conflicting actions from silently overwriting each other. Guest session tokens are stored only in the browser; the database stores SHA-256 hashes of those capabilities. A started player's identity remains available for reconnect.

## Security model

- No service-role or secret key is shipped to the browser.
- Browser configuration uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- `.env` files are ignored; `.env.example` contains placeholders only.
- Online room tables have RLS enabled and no direct `anon` / `authenticated` policies.
- Room mutations are performed by the Edge Function using server credentials.
- The rate-limit function revokes `PUBLIC`, `anon`, and `authenticated` execute access and grants execution to `service_role` only.
- Requests and player-generated strings are bounded and schema-validated in the Edge Function.
- CI runs a high-severity production dependency audit.

## Environment

Copy the template:

```bash
cp .env.example .env.local
```

Set:

```dotenv
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
```

Never put a Supabase secret key or legacy service-role key in a `VITE_*` variable.

## Local development

Requirements: Node.js 22+ and npm.

```bash
npm ci
npm run dev
```

Useful commands:

```bash
npm run lint
npm test
npm run build
npm run preview
npm audit --omit=dev --audit-level=high
```

## Tests

`src/lib/gameEngine.test.ts` covers critical rules including:

- dice bounds
- movement and GO bonus
- property purchase
- property / railroad / utility rent
- auctions
- jail and doubles
- house/hotel building constraints
- trade validation and transfer
- bankruptcy and winner detection
- Chance / Treasury resolution
- server intent authorization
- ready/start flow
- AI trade behavior

## Database migration

The server storage migration is:

```text
supabase/migrations/20261115210000_authoritative_rooms.sql
```

Before a production release, apply it to the target Supabase project and verify:

1. `luxe_rooms` and `luxe_rate_limits` exist.
2. RLS is enabled on both tables.
3. `anon` and `authenticated` cannot directly read or mutate room rows.
4. `luxe_allow_request` is executable only by the trusted server role.
5. Supabase Security Advisor has no unresolved critical findings.

## Edge Function

Deploy `supabase/functions/game-room` to the same project referenced by the frontend environment. The function requires its server-side Supabase environment variables and must never expose them to the client.

After deployment, verify create → join → ready → start → action → reconnect using two separate browser sessions.

## CI

`.github/workflows/quality.yml` is the production gate:

1. synchronize the lockfile
2. clean install
3. ESLint
4. Vitest
5. production Vite build
6. high-severity production dependency audit

A release should not be promoted while this workflow is red.

## Deployment

The preferred release path is:

1. green GitHub quality gate
2. merge the hardening branch into `main`
3. confirm the Supabase database is active and migration is applied
4. deploy the `game-room` Edge Function
5. smoke-test multiplayer and reconnect
6. publish the frontend
7. verify the public URL on desktop and mobile

## Known external release blocker

At the time of the latest hardening pass, the Lovable-managed Supabase database reported as enabled but was not queryable and the Lovable workspace had exhausted build-agent credits. The codebase can pass the local/CI quality gate independently, but **online multiplayer must not be called production-ready until the hosted database and Edge Function are live and the multiplayer smoke test passes**.

Local practice mode remains available without the hosted backend.
