import { drawAndApplyChance, drawAndApplyChest } from "./cards.js";
import {
  BOARD_CELLS,
  canBuild,
  canMortgage,
  canUnmortgage,
  computePending,
  getMortgageValue,
  getRedeemCost,
  GO_PASS_REWARD,
  GO_PASS_REWARD_FAST,
  HOUSE_COST_BY_GROUP,
  STARTING_MONEY,
  STARTING_MONEY_FAST,
} from "./constants.js";

/**
 * Migration-only copy of the deterministic classic rules from
 * Jokersochi/monopolylux. This module is intentionally disconnected from
 * the production runtime until the canonical rules/tests are reconciled.
 */
function cloneState(state) {
  return structuredClone ? structuredClone(state) : JSON.parse(JSON.stringify(state));
}

function createBoardState() {
  const state = {};
  for (let i = 0; i < BOARD_CELLS.length; i += 1) {
    state[i] = { ownerId: null, mortgaged: false, buildingLevel: 0 };
  }
  return state;
}

export function createInitialState(playerIds = ["1", "2"], settings = {}) {
  const speedMode = settings.speedMode || "classic";
  const isFast = speedMode === "fast";
  const goPassReward = settings.doubleGoSalary
    ? 400
    : isFast
      ? GO_PASS_REWARD_FAST
      : GO_PASS_REWARD;
  const startingMoney = isFast ? STARTING_MONEY_FAST : STARTING_MONEY;
  const turnTimeLimitSeconds =
    speedMode === "tournament"
      ? (settings.turnTimeLimitSeconds ?? 30)
      : (settings.turnTimeLimitSeconds ?? 0);
  const botIds = new Set(settings.botIds || []);
  const players = playerIds.map((id, index) => ({
    id,
    name: `Игрок ${index + 1}`,
    position: 0,
    money: startingMoney,
    getOutOfJailFreeCards: 0,
    inJail: false,
    jailTurns: 0,
    bankrupt: false,
    isBot: botIds.has(id),
  }));

  return {
    phase: "idle",
    players,
    currentPlayerIndex: 0,
    boardState: createBoardState(),
    lastDice: null,
    doublesCount: 0,
    pendingAction: null,
    auction: null,
    pendingTrade: null,
    gameSettings: { goPassReward, speedMode, turnTimeLimitSeconds },
  };
}

export function applyTradeOffer(
  state,
  fromPlayerId,
  toPlayerId,
  offerProperties,
  offerMoney,
  requestProperties,
  requestMoney,
) {
  const next = cloneState(state);
  next.pendingTrade = {
    fromPlayerId,
    toPlayerId,
    offerProperties: offerProperties || [],
    offerMoney: offerMoney || 0,
    requestProperties: requestProperties || [],
    requestMoney: requestMoney || 0,
  };
  return next;
}

export function applyTradeAccept(state) {
  const next = cloneState(state);
  const trade = next.pendingTrade;
  if (!trade) return next;

  const fromIndex = next.players.findIndex((player) => player.id === trade.fromPlayerId);
  const toIndex = next.players.findIndex((player) => player.id === trade.toPlayerId);
  if (fromIndex < 0 || toIndex < 0) return next;

  const from = next.players[fromIndex];
  const to = next.players[toIndex];
  const hasValidMoney =
    Number.isFinite(trade.offerMoney) &&
    Number.isFinite(trade.requestMoney) &&
    trade.offerMoney >= 0 &&
    trade.requestMoney >= 0;
  const fromOwnsOffer = trade.offerProperties.every(
    (cellIndex) => next.boardState[cellIndex]?.ownerId === trade.fromPlayerId,
  );
  const toOwnsRequest = trade.requestProperties.every(
    (cellIndex) => next.boardState[cellIndex]?.ownerId === trade.toPlayerId,
  );
  if (
    from.id === to.id ||
    from.bankrupt ||
    to.bankrupt ||
    !hasValidMoney ||
    !fromOwnsOffer ||
    !toOwnsRequest ||
    from.money < trade.offerMoney ||
    to.money < trade.requestMoney
  ) {
    next.pendingTrade = null;
    return next;
  }

  trade.offerProperties.forEach((cellIndex) => {
    if (next.boardState[cellIndex]?.ownerId === trade.fromPlayerId) {
      next.boardState[cellIndex] = {
        ...next.boardState[cellIndex],
        ownerId: trade.toPlayerId,
      };
    }
  });
  trade.requestProperties.forEach((cellIndex) => {
    if (next.boardState[cellIndex]?.ownerId === trade.toPlayerId) {
      next.boardState[cellIndex] = {
        ...next.boardState[cellIndex],
        ownerId: trade.fromPlayerId,
      };
    }
  });

  next.players[fromIndex] = {
    ...from,
    money: from.money - trade.offerMoney + trade.requestMoney,
  };
  next.players[toIndex] = {
    ...to,
    money: to.money - trade.requestMoney + trade.offerMoney,
  };
  next.pendingTrade = null;
  return next;
}

export function applyTradeReject(state) {
  const next = cloneState(state);
  next.pendingTrade = null;
  return next;
}

export function applyRollAndMove(state, d1, d2) {
  const next = cloneState(state);
  const index = next.currentPlayerIndex % next.players.length;
  const player = next.players[index];
  if (!player || player.bankrupt || player.inJail) return next;

  next.lastDice = [d1, d2];
  const oldPosition = player.position;
  const newPosition = (oldPosition + d1 + d2) % BOARD_CELLS.length;
  let money = player.money;
  const goReward = next.gameSettings?.goPassReward ?? GO_PASS_REWARD;
  if (oldPosition + d1 + d2 >= BOARD_CELLS.length) money += goReward;

  if (newPosition === 30) {
    next.players[index] = {
      ...player,
      position: 10,
      money,
      inJail: true,
      jailTurns: 0,
    };
    next.phase = "idle";
    next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
    next.doublesCount = 0;
    next.pendingAction = null;
    return next;
  }

  next.players[index] = { ...player, position: newPosition, money };
  next.pendingAction = computePending(
    newPosition,
    player.id,
    next.boardState,
    d1 + d2,
  );
  next.phase = "cellAction";
  return next;
}

export function applyBuy(state, cellIndex) {
  const next = cloneState(state);
  if (
    next.pendingAction?.type !== "buy" ||
    next.pendingAction.cellIndex !== cellIndex
  ) {
    return next;
  }

  const index = next.currentPlayerIndex % next.players.length;
  const player = next.players[index];
  if (!player || player.money < next.pendingAction.cost) return next;

  next.players[index] = {
    ...player,
    money: player.money - next.pendingAction.cost,
  };
  next.boardState[cellIndex] = {
    ...next.boardState[cellIndex],
    ownerId: player.id,
    mortgaged: false,
    buildingLevel: 0,
  };
  return finishCellAction(next);
}

export function applyPassBuy(state) {
  const next = cloneState(state);
  if (next.pendingAction?.type === "buy") {
    next.auction = {
      cellIndex: next.pendingAction.cellIndex,
      cost: next.pendingAction.cost,
      currentBid: 0,
      highestBidderId: null,
      passedPlayerIds: [],
    };
    next.pendingAction = null;
    next.phase = "auction";
    return next;
  }

  next.pendingAction = null;
  return finishCellAction(next);
}

function getActivePlayerIds(state) {
  return state.players.filter((player) => !player.bankrupt).map((player) => player.id);
}

export function applyAuctionBid(state, playerId, amount) {
  const next = cloneState(state);
  if (!Number.isSafeInteger(amount) || amount <= 0) return next;
  if (next.phase !== "auction" || !next.auction) return next;
  if (next.auction.passedPlayerIds.includes(playerId)) return next;

  const player = next.players.find((candidate) => candidate.id === playerId);
  if (!player || player.bankrupt || player.money < amount) return next;
  if (amount <= next.auction.currentBid) return next;

  next.auction = {
    ...next.auction,
    currentBid: amount,
    highestBidderId: playerId,
  };
  return next;
}

export function applyAuctionPass(state, playerId) {
  const next = cloneState(state);
  if (next.phase !== "auction" || !next.auction) return next;
  if (!getActivePlayerIds(next).includes(playerId)) return next;
  if (next.auction.passedPlayerIds.includes(playerId)) return next;

  next.auction = {
    ...next.auction,
    passedPlayerIds: [...next.auction.passedPlayerIds, playerId],
  };

  const activeIds = getActivePlayerIds(next);
  const remaining = activeIds.filter(
    (id) => !next.auction.passedPlayerIds.includes(id),
  );

  if (remaining.length === 0) {
    const winnerId = next.auction.highestBidderId;
    if (winnerId) {
      const index = next.players.findIndex((player) => player.id === winnerId);
      const cellIndex = next.auction.cellIndex;
      if (index >= 0 && next.players[index].money >= next.auction.currentBid) {
        next.players[index] = {
          ...next.players[index],
          money: next.players[index].money - next.auction.currentBid,
        };
        next.boardState[cellIndex] = {
          ...next.boardState[cellIndex],
          ownerId: winnerId,
          mortgaged: false,
          buildingLevel: 0,
        };
      }
    }
    next.auction = null;
    return finishCellAction(next);
  }

  if (remaining.length === 1 && remaining[0] === next.auction.highestBidderId) {
    const winnerId = next.auction.highestBidderId;
    const index = next.players.findIndex((player) => player.id === winnerId);
    const cellIndex = next.auction.cellIndex;

    // Passing is not a purchase. Award an auction only after a real bid.
    if (
      winnerId &&
      next.auction.currentBid > 0 &&
      index >= 0 &&
      next.players[index].money >= next.auction.currentBid
    ) {
      next.players[index] = {
        ...next.players[index],
        money: next.players[index].money - next.auction.currentBid,
      };
      next.boardState[cellIndex] = {
        ...next.boardState[cellIndex],
        ownerId: winnerId,
        mortgaged: false,
        buildingLevel: 0,
      };
    }
    next.auction = null;
    return finishCellAction(next);
  }

  return next;
}

export function applyPayRent(state) {
  const next = cloneState(state);
  if (next.pendingAction?.type !== "rent") return next;

  const index = next.currentPlayerIndex % next.players.length;
  const from = next.players[index];
  const toIndex = next.players.findIndex(
    (player) => player.id === next.pendingAction.toPlayerId,
  );
  if (!from || toIndex < 0 || from.money < next.pendingAction.amount) return next;

  next.players[index] = {
    ...from,
    money: from.money - next.pendingAction.amount,
  };
  next.players[toIndex] = {
    ...next.players[toIndex],
    money: next.players[toIndex].money + next.pendingAction.amount,
  };
  next.pendingAction = null;
  return finishCellAction(next);
}

export function applyPayTax(state) {
  const next = cloneState(state);
  if (next.pendingAction?.type !== "tax") return next;

  const index = next.currentPlayerIndex % next.players.length;
  const player = next.players[index];
  if (!player || player.money < next.pendingAction.amount) return next;

  next.players[index] = {
    ...player,
    money: player.money - next.pendingAction.amount,
  };
  next.pendingAction = null;
  return finishCellAction(next);
}

export function applyResolveChanceOrChest(state) {
  if (state.pendingAction?.type === "chance") {
    return finishCellAction(drawAndApplyChance(state));
  }
  if (state.pendingAction?.type === "chest") {
    return finishCellAction(drawAndApplyChest(state));
  }

  const next = cloneState(state);
  next.pendingAction = null;
  return finishCellAction(next);
}

function finishCellAction(state) {
  const isDouble = state.lastDice && state.lastDice[0] === state.lastDice[1];
  const newDoubles = isDouble ? state.doublesCount + 1 : 0;

  if (newDoubles >= 3) {
    const index = state.currentPlayerIndex % state.players.length;
    state.players[index] = {
      ...state.players[index],
      position: 10,
      inJail: true,
      jailTurns: 0,
    };
    state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
    state.doublesCount = 0;
    state.pendingAction = null;
    state.phase = "idle";
    return state;
  }

  if (isDouble) {
    state.phase = "idle";
    state.doublesCount = newDoubles;
    state.pendingAction = null;
    return state;
  }

  state.phase = "idle";
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  state.doublesCount = 0;
  state.pendingAction = null;
  return state;
}

export function applyPayJailFine(state) {
  const next = cloneState(state);
  const index = next.currentPlayerIndex % next.players.length;
  const player = next.players[index];
  if (!player || !player.inJail || player.money < 50) return next;

  next.players[index] = {
    ...player,
    money: player.money - 50,
    inJail: false,
    jailTurns: 0,
  };
  next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
  next.phase = "idle";
  return next;
}

export function applyUseJailCard(state) {
  const next = cloneState(state);
  const index = next.currentPlayerIndex % next.players.length;
  const player = next.players[index];
  if (!player || !player.inJail || player.getOutOfJailFreeCards < 1) return next;

  next.players[index] = {
    ...player,
    getOutOfJailFreeCards: player.getOutOfJailFreeCards - 1,
    inJail: false,
    jailTurns: 0,
  };
  next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
  next.phase = "idle";
  return next;
}

export function applyRollFromJail(state, d1, d2) {
  const next = cloneState(state);
  const index = next.currentPlayerIndex % next.players.length;
  const player = next.players[index];
  if (!player || !player.inJail) return next;

  next.lastDice = [d1, d2];
  if (d1 === d2) {
    next.players[index] = { ...player, inJail: false, jailTurns: 0 };
    return applyRollAndMove(next, d1, d2);
  }

  next.players[index] = { ...player, jailTurns: player.jailTurns + 1 };
  next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
  next.phase = "idle";
  return next;
}

export function applyMortgage(state, cellIndex) {
  const next = cloneState(state);
  const index = next.currentPlayerIndex % next.players.length;
  const player = next.players[index];
  if (!player || player.bankrupt) return next;
  if (!canMortgage(cellIndex, player.id, next.boardState)) return next;

  const value = getMortgageValue(cellIndex);
  if (value <= 0) return next;

  next.players[index] = { ...player, money: player.money + value };
  next.boardState[cellIndex] = {
    ...next.boardState[cellIndex],
    mortgaged: true,
  };
  return next;
}

export function applyRedeem(state, cellIndex) {
  const next = cloneState(state);
  const index = next.currentPlayerIndex % next.players.length;
  const player = next.players[index];
  if (!player || player.bankrupt) return next;
  if (!canUnmortgage(cellIndex, player.id, next.boardState)) return next;

  const cost = getRedeemCost(cellIndex);
  if (player.money < cost) return next;

  next.players[index] = { ...player, money: player.money - cost };
  next.boardState[cellIndex] = {
    ...next.boardState[cellIndex],
    mortgaged: false,
  };
  return next;
}

export function applyBuild(state, cellIndex) {
  const next = cloneState(state);
  const index = next.currentPlayerIndex % next.players.length;
  const player = next.players[index];
  if (!player || player.bankrupt) return next;

  const cell = BOARD_CELLS[cellIndex];
  if (!cell || cell.type !== "street" || !cell.colorGroup) return next;
  const cost = HOUSE_COST_BY_GROUP[cell.colorGroup];
  if (cost == null) return next;
  if (!canBuild(cellIndex, player.id, next.boardState)) return next;

  const level = (next.boardState[cellIndex]?.buildingLevel ?? 0) + 1;
  if (level > 4 || player.money < cost) return next;

  next.players[index] = { ...player, money: player.money - cost };
  next.boardState[cellIndex] = {
    ...next.boardState[cellIndex],
    buildingLevel: level,
  };
  return next;
}

