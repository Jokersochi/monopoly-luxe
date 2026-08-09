# Monopoly Luxe

Create a full-stack web application called "Monopoly Luxe": an online premium Monopoly-inspired multiplayer board game with a dark luxury UI and a 13x8 board layout. Purpose: build a playable MVP with server-authoritative game logic, room creation/joining, turn-based multiplayer, AI bot support, auctions, property purchase, rent, houses, hotels, taxes, jail, chance/treasury cards, event log, and responsive UI for desktop and mobile. Key features: 1) lobby with create room, join room, host start game, player list, ready/start state; 2) game board rendered as a 13x8 premium board with 42 logical cells arranged around the perimeter plus central branded area; 3) right-side action panel with roll dice, buy property, skip purchase, end turn, bid/pass auction, build house; 4) left-side player panel with balances, current turn, jail status, owned property count, connection state; 5) event log; 6) AI bot automatically added to rooms and able to take legal turns, buy if affordable, participate in auctions, and build houses when monopoly is complete; 7) server-authoritative socket multiplayer so clients only send intents and receive state snapshots. Data model: Player {id, name, money, position, inJail, jailTurns, bankrupt, connected, properties:number[], isBot?}, BoardCell union with property/railroad/utility/tax/special types, GameState {roomId, board, players, phase, turn, pendingAction, auction, winnerId, log, started}. Include auction state with currentBid, highestBidderId, activePlayerIds, currentPlayerId. Implement full game flow: create room, join room, start game, roll dice, move player, pass start bonus, resolve cells, pending buy decision, skip to auction, place bid, pass bid, complete auction, pay rent, tax, jail, chance/treasury random effects, build houses/hotel on full color monopoly, bankruptcy resets ownership, winner detection. Design preferences: elegant dark navy background, gold accents, glassy panels, premium board cells with differentiated colors by type, animated tokens, subtle shadows, polished buttons, responsive layout collapsing sidebars below board on small screens. Technical preferences: modern TypeScript full-stack app, React frontend, realtime backend with WebSocket or Socket.IO, state persisted in memory for MVP, clean modular architecture, testable logic layer. Add clear routing if needed, but prioritize a single playable game screen plus lobby. Generate a working MVP with good structure and a visually premium interface.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/2c4cdd8a-70b1-47e6-b34e-f317a955339d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
