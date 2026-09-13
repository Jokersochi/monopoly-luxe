/** Migrated classic card rules from Jokersochi/monopolylux for consolidation. */
export const CHANCE_CARDS = [
  { id: "c1", effect: { type: "moveTo", cellIndex: 0 } },
  { id: "c2", effect: { type: "moveTo", cellIndex: 1 } },
  { id: "c3", effect: { type: "money", amount: 50 } },
  { id: "c4", effect: { type: "getOutOfJailFree" } },
  { id: "c5", effect: { type: "moveSteps", steps: -3 } },
  { id: "c6", effect: { type: "goToJail" } },
  { id: "c7", effect: { type: "repairs", perHouse: 40, perHotel: 115 } },
  { id: "c8", effect: { type: "money", amount: -15 } },
  { id: "c9", effect: { type: "moveTo", cellIndex: 35 } },
  { id: "c10", effect: { type: "moneyFromEach", amount: 10 } },
];

export const CHEST_CARDS = [
  { id: "cc1", effect: { type: "moveTo", cellIndex: 0 } },
  { id: "cc2", effect: { type: "money", amount: 200 } },
  { id: "cc3", effect: { type: "money", amount: -50 } },
  { id: "cc4", effect: { type: "getOutOfJailFree" } },
  { id: "cc5", effect: { type: "goToJail" } },
  { id: "cc6", effect: { type: "moneyFromEach", amount: 50 } },
  { id: "cc7", effect: { type: "money", amount: -100 } },
  { id: "cc8", effect: { type: "money", amount: 20 } },
];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function applyCardEffect(state, effect, playerId) {
  const st = JSON.parse(JSON.stringify(state));
  const idx = st.players.findIndex((p) => p.id === playerId);
  const p = st.players[idx];
  if (!p || p.bankrupt) return st;

  if (effect.type === "money") {
    st.players[idx] = { ...p, money: p.money + effect.amount };
    return st;
  }

  if (effect.type === "moneyFromEach") {
    let received = 0;
    st.players = st.players.map((pl, i) => {
      if (i === idx || pl.bankrupt) return pl;
      const amt = Math.min(effect.amount, pl.money);
      received += amt;
      return { ...pl, money: pl.money - amt };
    });
    st.players[idx] = { ...p, money: p.money + received };
    return st;
  }

  if (effect.type === "moveTo") {
    const oldPos = p.position;
    const newPos = effect.cellIndex;
    let money = p.money;
    if (newPos < oldPos) money += 200;
    st.players[idx] = { ...p, position: newPos, money };
    return st;
  }

  if (effect.type === "moveSteps") {
    const newPos = (p.position + effect.steps + 36) % 36;
    let money = p.money;
    if (p.position + effect.steps < 0) money += 200;
    st.players[idx] = { ...p, position: newPos, money };
    return st;
  }

  if (effect.type === "goToJail") {
    st.players[idx] = { ...p, position: 10, inJail: true, jailTurns: 0 };
    return st;
  }

  if (effect.type === "getOutOfJailFree") {
    st.players[idx] = { ...p, getOutOfJailFreeCards: p.getOutOfJailFreeCards + 1 };
    return st;
  }

  if (effect.type === "repairs") {
    let total = 0;
    for (const cellState of Object.values(st.boardState)) {
      if (cellState.ownerId !== playerId) continue;
      if (cellState.buildingLevel >= 4) total += effect.perHotel;
      else total += cellState.buildingLevel * effect.perHouse;
    }
    st.players[idx] = { ...p, money: p.money - total };
    return st;
  }

  return st;
}

export function drawAndApplyChance(state) {
  const st = JSON.parse(JSON.stringify(state));
  if (st.pendingAction?.type !== "chance") return st;
  const idx = st.currentPlayerIndex % st.players.length;
  const playerId = st.players[idx]?.id;
  if (!playerId) return st;
  const next = applyCardEffect(st, pickRandom(CHANCE_CARDS).effect, playerId);
  next.pendingAction = null;
  return next;
}

export function drawAndApplyChest(state) {
  const st = JSON.parse(JSON.stringify(state));
  if (st.pendingAction?.type !== "chest") return st;
  const idx = st.currentPlayerIndex % st.players.length;
  const playerId = st.players[idx]?.id;
  if (!playerId) return st;
  const next = applyCardEffect(st, pickRandom(CHEST_CARDS).effect, playerId);
  next.pendingAction = null;
  return next;
}
