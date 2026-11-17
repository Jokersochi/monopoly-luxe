# Legacy Monopoly consolidation decision — 2026-11-18

## Verified baseline

Canonical source: `Jokersochi/monopoly-luxe`, `main` at `b681542c41e3ade54ac97f810b15d6d12c085295`.

The product now has a **server-authoritative Supabase Edge Function** (`supabase/functions/game-room/index.ts`) using the shared `gameEngine.ts`, `actions.ts`, `boardData.ts` and `types.ts`, with PostgreSQL room persistence. The browser sends validated intents rather than authoritatively mutating shared online state. The canonical board uses 42 spaces on a 13x10 rectangular perimeter; its indexing is tied to UI positioning, jail, cards, property groups and save/room state.

Previous consolidation draft PR #3 (`cleanup/server-consolidation`) carries a **different 36-space** classic engine extracted from `monopolylux`. It is not a replacement for the current canonical engine, and the branch has diverged from `main`. Do not merge or directly wire its 36-space rules into production.

Other legacy source: `Jokersochi/russian-monopoly-local`, containing a **40-space** Russian-themed board/economy, cards, RU/EN/DE/ES localization, optional micro-events, mortgages, rounds, local saves and UI prototypes.

## Feature-by-feature decision

| Capability | Present in canonical main | Disposition |
| --- | --- | --- |
| Authenticated online rooms, reconnect, intent authorization, room versioning | Yes (Supabase Edge/Postgres) | Keep canonical; do not port the old Socket.IO server |
| Auctions, purchases, rent, utilities, railroads, doubles, jail, trades, buildings, bankruptcy | Yes (shared canonical engine and regression tests) | Keep and harden current engine; do not add a second state-machine |
| 36-cell classic board from `monopolylux` | No; canonical board is 42 cells | Reject as production replacement; retain history as reference |
| 40-cell Russia map, ruble-denominated prices and local categories | No; canonical uses 42 corporate spaces | Treat as **separate optional ruleset/product decision**; never silently change active room schema |
| Mortgage/unmortgage and mortgaged-rent behavior | No canonical mortgage field/intent | Candidate P1: design server-validated state, prices, trades, bankruptcy and tests before any UI |
| RU/EN/DE/ES localization corpus | Not established as a canonical dynamic language system | Candidate P1: migrate a typed message catalog with fallback and verify original translations |
| Russia Chance/Trial cards and micro-events | Canonical has its own Chance/Treasury deck, no full Russia event engine | Candidate P1/P2: only as opt-in ruleset with server-chosen outcomes and deterministic tests |
| Configurable starting money, rounds, local save slots | Not in canonical online room schema | Candidate P2: separately model room settings; do not adopt localStorage as authority |
| Legacy mobile/property/trading UI | Canonical UI already includes multiplayer and trading | Reuse only demonstrably better interactions after visual/accessibility review |

## Safe next implementation slice

1. Keep existing 42-space live rules unchanged and make their structural invariants executable. See `src/lib/boardIntegrity.test.ts`.
2. Introduce a **ruleset identifier and versioned room schema** only if product scope requires multiple boards. A 40-space Russia ruleset must not be loaded into a 42-space room.
3. If mortgage becomes the first requested new rule, add it to canonical `BoardCell`, validated server intents, rent calculation, room serialization, bot actions and UI together; verify ownership, unmortgage pricing, nonpayment, trades and bankruptcy with tests.
4. Treat localization as content/config rather than a second game engine.
5. Require a green `Quality Gate` (lint, Vitest, build, high-severity production audit) and two-session hosted smoke test before release. GitHub CI does **not** prove hosted Supabase availability.

## Archive and deletion gate

- Do not archive `russian-monopoly-local` while the 40-cell economy/locales/micro-events are undecided or unpreserved.
- Do not archive `monopolylux` until any unique non-engine UI/assets are explicitly accepted or rejected and existing deployment references are checked.
- Closing an obsolete draft PR does **not** delete the historical source branch or old repositories.
- No repository deletion/rename has been performed here.
- Preserve secret-rotation and history-scanning requirements from the account security audit.
