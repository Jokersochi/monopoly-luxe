# Mortgage rules — isolated candidate for Monopoly Luxe

Status: **proposed, not deployed**. Canonical board remains 42 spaces and uses the existing Supabase Edge/Postgres engine.

## Economics
- Only the current non-bankrupt player can mortgage or redeem during the **end-turn** phase.
- Mortgage proceeds: `floor(asset.purchasePrice / 2)`.
- Redemption payment: `ceil(mortgageProceeds × 1.10)`.
- A mortgaged asset stays owned by its player but produces **zero rent**, including railroad and utility rent.
- An asset may be mortgaged once until redeemed. An invalid/duplicate action is rejected without changing game state.
- A property cannot be mortgaged if any property in its color group has buildings.
- If one property of a color group is mortgaged, no new houses/hotels may be built on that group until all mortgages are redeemed.
- Mortgaged assets cannot be traded in this first version (avoids ambiguous interest/payment responsibility). The server revalidates ownership and mortgages when accepting any existing trade.
- Bankruptcy clears the owner's mortgage and buildings, and returns the property to the bank.

## Security and compatibility
- `mortgaged?: boolean` is optional in the persisted `BoardCell` shape so existing rooms created before this feature still load and implicitly treat missing values as unencumbered.
- Each intent is validated by the Edge Function Zod schema, the existing actor/session authorization, and the game engine's turn/phase/ownership checks.
- No client may set the mortgage flag, price or balance directly.
- Do not expand the 42-cell board, alter the lobby or change current room persistence semantics.
- The current game settles rent and bankruptcy immediately; this version does not introduce a separate debt-negotiation phase. Mortgage can be selected only at `end-turn` rather than during an outstanding rent obligation.
- Mortgage/redemption buttons are visible only for valid currently owned assets at end of turn; no privileged credentials or changes to deployment are introduced.

## Test/release gate
- New `src/lib/mortgage.test.ts` covers loan proceeds, redemption interest, unauthorized actions, other phases, already mortgaged assets, railroad/utility behavior, group buildings, zero rent, trading, bankruptcy, and old room snapshots.
- Existing canonical game-engine tests must remain green.
- Require green lint, Vitest, Vite build and high-severity production dependency audit before merge.
- Hosted Supabase Edge deployment and a two-session online smoke test are still required before claiming production availability; CI does not prove the hosted service is live.

Related: consolidation issue #1. This implements only mortgage from the Russian legacy game's unique rules; 40-space Russia map, ruble currency, locales and micro-events remain independently undecided.
