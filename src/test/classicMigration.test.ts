import { describe, expect, it } from "vitest";

import {
  applyAuctionPass,
  applyPassBuy,
  applyTradeAccept,
  applyTradeOffer,
  createInitialState,
} from "../../server/migration/classic/gameState.js";

describe("classic migration rules", () => {
  it("does not award an unbid property when every player passes", () => {
    const state = createInitialState(["1", "2"]);
    state.pendingAction = { type: "buy", cellIndex: 1, cost: 60 };

    const auction = applyPassBuy(state);
    const afterFirstPass = applyAuctionPass(auction, "1");
    const resolved = applyAuctionPass(afterFirstPass, "2");

    expect(resolved.boardState[1].ownerId).toBeNull();
    expect(resolved.players.map((player: { money: number }) => player.money)).toEqual([1500, 1500]);
    expect(resolved.auction).toBeNull();
  });

  it("settles a trade only when both sides still own the offered properties", () => {
    const state = createInitialState(["1", "2"]);
    state.boardState[1].ownerId = "1";
    state.boardState[3].ownerId = "2";

    const proposed = applyTradeOffer(state, "1", "2", [1], 100, [3], 50);
    const accepted = applyTradeAccept(proposed);

    expect(accepted.boardState[1].ownerId).toBe("2");
    expect(accepted.boardState[3].ownerId).toBe("1");
    expect(accepted.players.map((player: { money: number }) => player.money)).toEqual([1450, 1550]);
    expect(accepted.pendingTrade).toBeNull();
  });

  it("rejects a stale or forged property offer without moving money", () => {
    const state = createInitialState(["1", "2"]);
    const proposed = applyTradeOffer(state, "1", "2", [1], 100, [], 0);
    const accepted = applyTradeAccept(proposed);

    expect(accepted.boardState[1].ownerId).toBeNull();
    expect(accepted.players.map((player: { money: number }) => player.money)).toEqual([1500, 1500]);
    expect(accepted.pendingTrade).toBeNull();
  });
});

