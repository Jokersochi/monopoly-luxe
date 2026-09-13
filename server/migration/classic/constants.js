export const STARTING_MONEY = 1500;
export const STARTING_MONEY_FAST = 3000;
export const GO_PASS_REWARD = 200;
export const GO_PASS_REWARD_FAST = 400;
export const INCOME_TAX_AMOUNT = 200;
export const SUPER_TAX_AMOUNT = 100;
export const JAIL_FINE = 50;
export const STATION_RENTS = [25, 50, 100, 200];
export const UTILITY_MULT_NO = 4;
export const UTILITY_MULT_BOTH = 10;
export const MORTGAGE_GET_PERCENT = 0.5;
export const MORTGAGE_REDEEM_PERCENT = 0.1;
export const HOUSE_COST_BY_GROUP = {
  brown: 50,
  lightBlue: 50,
  pink: 100,
  orange: 100,
  red: 150,
  yellow: 150,
  green: 200,
  blue: 200,
};

const STREET_MULT = { 0: 1, 1: 5, 2: 15, 3: 45, 4: 120 };

export const BOARD_CELLS = [
  { id: 0, type: "go" },
  { id: 1, type: "street", colorGroup: "brown", cost: 60, baseRent: 2 },
  { id: 2, type: "chance" },
  { id: 3, type: "street", colorGroup: "brown", cost: 60, baseRent: 4 },
  { id: 4, type: "income_tax" },
  { id: 5, type: "station", cost: 200 },
  { id: 6, type: "street", colorGroup: "lightBlue", cost: 100, baseRent: 6 },
  { id: 7, type: "chest" },
  { id: 8, type: "street", colorGroup: "lightBlue", cost: 100, baseRent: 6 },
  { id: 9, type: "street", colorGroup: "lightBlue", cost: 120, baseRent: 8 },
  { id: 10, type: "jail" },
  { id: 11, type: "street", colorGroup: "pink", cost: 140, baseRent: 10 },
  { id: 12, type: "utility", cost: 150 },
  { id: 13, type: "street", colorGroup: "pink", cost: 140, baseRent: 10 },
  { id: 14, type: "street", colorGroup: "pink", cost: 160, baseRent: 12 },
  { id: 15, type: "station", cost: 200 },
  { id: 16, type: "street", colorGroup: "orange", cost: 180, baseRent: 14 },
  { id: 17, type: "chance" },
  { id: 18, type: "street", colorGroup: "orange", cost: 180, baseRent: 14 },
  { id: 19, type: "street", colorGroup: "orange", cost: 200, baseRent: 16 },
  { id: 20, type: "go" },
  { id: 21, type: "street", colorGroup: "red", cost: 220, baseRent: 18 },
  { id: 22, type: "chance" },
  { id: 23, type: "street", colorGroup: "red", cost: 220, baseRent: 18 },
  { id: 24, type: "street", colorGroup: "red", cost: 240, baseRent: 20 },
  { id: 25, type: "station", cost: 200 },
  { id: 26, type: "street", colorGroup: "yellow", cost: 260, baseRent: 22 },
  { id: 27, type: "street", colorGroup: "yellow", cost: 260, baseRent: 22 },
  { id: 28, type: "utility", cost: 150 },
  { id: 29, type: "street", colorGroup: "yellow", cost: 280, baseRent: 24 },
  { id: 30, type: "go_to_jail" },
  { id: 31, type: "street", colorGroup: "green", cost: 300, baseRent: 26 },
  { id: 32, type: "street", colorGroup: "green", cost: 300, baseRent: 26 },
  { id: 33, type: "chest" },
  { id: 34, type: "street", colorGroup: "green", cost: 320, baseRent: 28 },
  { id: 35, type: "station", cost: 200 },
];

function hasMonopoly(ownerId, colorGroup, boardState) {
  if (!colorGroup || colorGroup === "railroad" || colorGroup === "utility") return false;
  return BOARD_CELLS.filter((c) => c.colorGroup === colorGroup).every(
    (c) => boardState[c.id]?.ownerId === ownerId && !boardState[c.id]?.mortgaged,
  );
}

function getRent(cellIndex, boardState, ownerId, diceSum) {
  const cell = BOARD_CELLS[cellIndex];
  if (!cell) return 0;
  if (cell.type === "street") {
    const state = boardState[cellIndex];
    if (!state || state.mortgaged) return 0;
    const base = cell.baseRent ?? 0;
    const mult = STREET_MULT[state.buildingLevel] ?? 1;
    const mono = state.buildingLevel === 0 && hasMonopoly(ownerId, cell.colorGroup, boardState) ? 2 : 1;
    return base * mult * mono;
  }
  if (cell.type === "station") {
    const n = BOARD_CELLS.filter((c) => c.type === "station" && boardState[c.id]?.ownerId === ownerId).length;
    return STATION_RENTS[Math.min(n - 1, 3)] ?? 25;
  }
  if (cell.type === "utility") {
    const n = BOARD_CELLS.filter((c) => c.type === "utility" && boardState[c.id]?.ownerId === ownerId).length;
    return diceSum * (n >= 2 ? UTILITY_MULT_BOTH : UTILITY_MULT_NO);
  }
  return 0;
}

export function computePending(cellIndex, playerId, boardState, diceSum) {
  const cell = BOARD_CELLS[cellIndex];
  if (!cell) return null;
  const state = boardState[cellIndex];
  if (cell.type === "street" || cell.type === "station" || cell.type === "utility") {
    if (state?.ownerId && state.ownerId !== playerId && !state.mortgaged) {
      return { type: "rent", amount: getRent(cellIndex, boardState, state.ownerId, diceSum), toPlayerId: state.ownerId };
    }
    if (!state?.ownerId && cell.cost != null) return { type: "buy", cellIndex, cost: cell.cost };
  }
  if (cell.type === "income_tax") return { type: "tax", amount: INCOME_TAX_AMOUNT };
  if (cell.type === "super_tax") return { type: "tax", amount: SUPER_TAX_AMOUNT };
  if (cell.type === "chance") return { type: "chance" };
  if (cell.type === "chest") return { type: "chest" };
  return null;
}

export function getMortgageValue(cellIndex) {
  return Math.floor((BOARD_CELLS[cellIndex]?.cost ?? 0) * MORTGAGE_GET_PERCENT);
}

export function getRedeemCost(cellIndex) {
  const value = getMortgageValue(cellIndex);
  return value + Math.ceil(value * MORTGAGE_REDEEM_PERCENT);
}

export function canMortgage(cellIndex, ownerId, boardState) {
  const cell = BOARD_CELLS[cellIndex];
  if (!cell || !cell.cost) return false;
  const state = boardState[cellIndex];
  return state?.ownerId === ownerId && !state.mortgaged && state.buildingLevel === 0;
}

export function canUnmortgage(cellIndex, ownerId, boardState) {
  const state = boardState[cellIndex];
  return state?.ownerId === ownerId && state.mortgaged === true;
}

export function canBuild(cellIndex, ownerId, boardState) {
  const cell = BOARD_CELLS[cellIndex];
  if (!cell || cell.type !== "street") return false;
  const state = boardState[cellIndex];
  if (!state || state.ownerId !== ownerId || state.mortgaged || state.buildingLevel >= 4) return false;
  return hasMonopoly(ownerId, cell.colorGroup, boardState);
}
