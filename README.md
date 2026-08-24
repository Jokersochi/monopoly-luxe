# Monopoly Luxe

Canonical repository for the premium online Monopoly-inspired multiplayer game.

## Product direction

Monopoly Luxe is the single active target for consolidation of the user's Monopoly projects. The target architecture is:

- premium React/TypeScript client;
- server-authoritative multiplayer state;
- Socket.IO/WebSocket realtime transport;
- deterministic/testable game rules;
- optional AI bots;
- room creation/join/rejoin/quick play;
- auctions, trades, jail, properties, mortgages, buildings, bankruptcy;
- optional Russia board/economy mode;
- localization;
- responsive desktop/mobile UI.

## Consolidation sources

Unique code is being evaluated and migrated from:

- `Jokersochi/monopolylux` — **high-value server-authoritative implementation** with Socket.IO rooms, reconnect, quick play, bots and server-side game actions.
- `Jokersochi/russian-monopoly-local` — **high-value Russia rules/content implementation** with board economics, cards, trading UI, mortgage/bankruptcy logic, saves, micro-events and RU/EN/DE/ES localization.
- `Jokersochi/12345` — older Monopoly Russia prototype; preserve until unique assets/mechanics are checked.
- `Jokersochi/Monopolize-` — near-empty AI Studio scaffold; likely removable after final unique-code check.

Track the migration in issue #1.

## Architecture decision

The existing UI in this repository remains the canonical visual/product shell, but server-side game architecture from `monopolylux` is preferred over client-authoritative state.

Do not copy the legacy `russian-monopoly-local` `GameContext` wholesale. Port its domain rules/data into the canonical server state machine and add regression tests first.

## Local development

```sh
npm install
npm run dev
npm test
```

## Repository rules

- LF-only line endings.
- No secrets in git.
- One canonical implementation after consolidation.
- Legacy repositories are archived only after unique-code migration and deployment checks pass.
