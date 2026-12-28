# Architecture rules
- Keep the canonical pure game rules, board data and intent authorization in `supabase/functions/_shared`; React re-exports them so tests and server never drift.
- Only the `game-room` Edge Function may mutate persisted rooms; server-only tables deny browser access, guest capabilities are hashed at rest, and compare-and-swap versions reject concurrent and replayed actions.
- Use persistent opaque guest capabilities instead of adding account signup; this preserves reconnect without unnecessary authentication screens.
- Retain the 42-cell, 13×10 topology until a versioned board migration exists; existing corners, cards and property groups depend on those indices.
- Never silently fall back to client-authoritative multiplayer when the hosted service is unavailable; show recovery states and keep any practice mode explicitly separate.
- Use sequential adaptive polling with one bounded server-side bot step per heartbeat; scheduled autonomous play and transport upgrades require separate operational validation.
- Pin Edge Function `npm:` import versions to the exact versions declared in the root `package.json`; the build check resolves those specifiers against the project's node_modules, so an unlisted or mismatched version fails the build.
