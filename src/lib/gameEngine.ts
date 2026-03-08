import {
  GameState, Player, BoardCell, AuctionState, GamePhase, TradeOffer,
  isOwnable, PLAYER_COLORS, BOARD_SIZE, GO_BONUS, JAIL_POSITION, JAIL_FINE, STARTING_MONEY,
} from './types';
import { createBoard } from './boardData';

// ── Room Management ──

export function createGame(roomId: string, hostName: string, hostId: string): GameState {
  return {
    roomId,
    board: createBoard(),
    players: [{
      id: hostId, name: hostName, money: STARTING_MONEY, position: 0,
      inJail: false, jailTurns: 0, bankrupt: false, connected: true,
      isBot: false, color: PLAYER_COLORS[0],
    }],
    currentPlayerIndex: 0, phase: 'waiting', auction: null,
    trade: null, preTradePhase: null,
    winnerId: null, log: [`${hostName} created the room`],
    started: false, dice: [1, 1], doublesCount: 0,
  };
}

export function addPlayer(state: GameState, name: string, id: string, isBot: boolean): GameState {
  if (state.started || state.players.length >= 6) return state;
  const color = PLAYER_COLORS[state.players.length % PLAYER_COLORS.length];
  const player: Player = {
    id, name, money: STARTING_MONEY, position: 0,
    inJail: false, jailTurns: 0, bankrupt: false, connected: true,
    isBot, color,
  };
  return {
    ...state,
    players: [...state.players, player],
    log: [...state.log, `${name} joined the room`],
  };
}

export function startGame(state: GameState): GameState {
  if (state.started || state.players.length < 2) return state;
  return {
    ...state, started: true, phase: 'rolling',
    log: [...state.log, '🎲 Game started!', `It's ${state.players[0].name}'s turn`],
  };
}

// ── Dice & Movement ──

export function rollDice(state: GameState): GameState {
  if (state.phase !== 'rolling') return state;
  const d1 = Math.ceil(Math.random() * 6);
  const d2 = Math.ceil(Math.random() * 6);
  const isDoubles = d1 === d2;
  const total = d1 + d2;
  const pi = state.currentPlayerIndex;
  const player = state.players[pi];

  let s: GameState = { ...state, dice: [d1, d2] };

  // Jail logic
  if (player.inJail) {
    if (isDoubles) {
      const ps = clonePlayers(s);
      ps[pi] = { ...player, inJail: false, jailTurns: 0 };
      s = { ...s, players: ps, doublesCount: 0, log: [...s.log, `${player.name} rolled doubles and escaped jail!`] };
      return movePlayer(s, pi, total);
    } else {
      const ps = clonePlayers(s);
      const jt = player.jailTurns + 1;
      if (jt >= 3) {
        ps[pi] = { ...player, inJail: false, jailTurns: 0, money: player.money - JAIL_FINE };
        s = { ...s, players: ps, doublesCount: 0, log: [...s.log, `${player.name} served 3 turns, paid $${JAIL_FINE} and left jail`] };
        s = handleBankruptcy(s, pi);
        if (s.players[pi].bankrupt) return advanceTurn(s);
        return movePlayer(s, pi, total);
      } else {
        ps[pi] = { ...player, jailTurns: jt };
        return { ...s, players: ps, phase: 'end-turn', log: [...s.log, `${player.name} rolled ${d1}+${d2}, still in jail (${jt}/3)`] };
      }
    }
  }

  // Doubles tracking
  const dc = isDoubles ? state.doublesCount + 1 : 0;
  if (dc >= 3) {
    return goToJail({ ...s, doublesCount: 0, log: [...s.log, `${player.name} rolled 3 doubles in a row!`] }, pi);
  }
  s = { ...s, doublesCount: dc };
  return movePlayer(s, pi, total);
}

function movePlayer(state: GameState, pi: number, steps: number): GameState {
  const player = state.players[pi];
  const oldPos = player.position;
  const newPos = (oldPos + steps) % BOARD_SIZE;
  const passedGo = newPos < oldPos;

  const ps = clonePlayers(state);
  ps[pi] = { ...player, position: newPos, money: passedGo ? player.money + GO_BONUS : player.money };

  const log = [...state.log, `${player.name} rolled ${state.dice[0]}+${state.dice[1]} → ${state.board[newPos].name}`];
  if (passedGo && newPos !== 0) log.push(`${player.name} passed GO, collected $${GO_BONUS}`);

  return resolveCell({ ...state, players: ps, log });
}

// ── Cell Resolution ──

function resolveCell(state: GameState): GameState {
  const pi = state.currentPlayerIndex;
  const player = state.players[pi];
  const cell = state.board[player.position];

  switch (cell.type) {
    case 'property':
    case 'railroad':
    case 'utility':
      if (cell.ownerId === null) {
        if (player.money >= cell.price) {
          return { ...state, phase: 'pending-buy' };
        } else {
          return startAuction(state, player.position);
        }
      } else if (cell.ownerId !== player.id) {
        const rent = calculateRent(state, cell, player.position);
        return payRent(state, pi, cell.ownerId, rent, cell.name);
      }
      return { ...state, phase: 'end-turn' };

    case 'tax':
      return payTax(state, pi, cell.amount);

    case 'go-to-jail':
      return goToJail(state, pi);

    case 'chance':
      return drawCard(state, pi, 'chance');

    case 'treasury':
      return drawCard(state, pi, 'treasury');

    case 'go':
      return { ...state, phase: 'end-turn', log: [...state.log, `${player.name} landed on GO`] };

    default:
      return { ...state, phase: 'end-turn' };
  }
}

function calculateRent(state: GameState, cell: BoardCell, _cellIndex: number): number {
  if (cell.type === 'property') {
    if (cell.houses > 0) return cell.rent[cell.houses];
    const sameColor = state.board.filter(c => c.type === 'property' && c.color === cell.color);
    const monopoly = sameColor.every(c => c.type === 'property' && c.ownerId === cell.ownerId);
    return monopoly ? cell.rent[0] * 2 : cell.rent[0];
  }
  if (cell.type === 'railroad') {
    const count = state.board.filter(c => c.type === 'railroad' && c.ownerId === cell.ownerId).length;
    return 25 * Math.pow(2, count - 1);
  }
  if (cell.type === 'utility') {
    const count = state.board.filter(c => c.type === 'utility' && c.ownerId === cell.ownerId).length;
    const diceTotal = state.dice[0] + state.dice[1];
    return count === 1 ? diceTotal * 4 : diceTotal * 10;
  }
  return 0;
}

// ── Payments ──

function payRent(state: GameState, payerIdx: number, ownerId: string, rent: number, cellName: string): GameState {
  const ownerIdx = state.players.findIndex(p => p.id === ownerId);
  if (ownerIdx === -1 || state.players[ownerIdx].inJail) return { ...state, phase: 'end-turn' };

  const ps = clonePlayers(state);
  ps[payerIdx] = { ...ps[payerIdx], money: ps[payerIdx].money - rent };
  ps[ownerIdx] = { ...ps[ownerIdx], money: ps[ownerIdx].money + rent };

  let s: GameState = { ...state, players: ps, phase: 'end-turn', log: [...state.log, `${ps[payerIdx].name} paid $${rent} rent to ${ps[ownerIdx].name} for ${cellName}`] };
  return handleBankruptcy(s, payerIdx);
}

function payTax(state: GameState, pi: number, amount: number): GameState {
  const ps = clonePlayers(state);
  ps[pi] = { ...ps[pi], money: ps[pi].money - amount };
  let s: GameState = { ...state, players: ps, phase: 'end-turn', log: [...state.log, `${ps[pi].name} paid $${amount} in taxes`] };
  return handleBankruptcy(s, pi);
}

function goToJail(state: GameState, pi: number): GameState {
  const ps = clonePlayers(state);
  ps[pi] = { ...ps[pi], position: JAIL_POSITION, inJail: true, jailTurns: 0 };
  return { ...state, players: ps, phase: 'end-turn', doublesCount: 0, log: [...state.log, `${ps[pi].name} was sent to Jail! 🔒`] };
}

// ── Chance & Treasury Cards ──

interface CardEffect {
  text: string;
  apply: (state: GameState, pi: number) => GameState;
}

const chanceCards: CardEffect[] = [
  { text: 'Advance to GO. Collect $200.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], position: 0, money: ps[pi].money + 200 }; return { ...s, players: ps, phase: 'end-turn' }; } },
  { text: 'Go to Jail. Do not pass GO.', apply: (s, pi) => goToJail(s, pi) },
  { text: 'Bank pays you dividend of $50.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money + 50 }; return { ...s, players: ps, phase: 'end-turn' }; } },
  { text: 'Pay poor tax of $15.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money - 15 }; return handleBankruptcy({ ...s, players: ps, phase: 'end-turn' }, pi); } },
  { text: 'Your investments mature. Collect $150.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money + 150 }; return { ...s, players: ps, phase: 'end-turn' }; } },
  { text: 'Pay hospital fees of $100.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money - 100 }; return handleBankruptcy({ ...s, players: ps, phase: 'end-turn' }, pi); } },
  { text: 'Go back 3 spaces.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], position: (ps[pi].position - 3 + BOARD_SIZE) % BOARD_SIZE }; return resolveCell({ ...s, players: ps }); } },
  { text: 'You won a beauty contest! Collect $100.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money + 100 }; return { ...s, players: ps, phase: 'end-turn' }; } },
];

const treasuryCards: CardEffect[] = [
  { text: 'Bank error in your favor. Collect $200.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money + 200 }; return { ...s, players: ps, phase: 'end-turn' }; } },
  { text: 'Doctor\'s fees. Pay $50.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money - 50 }; return handleBankruptcy({ ...s, players: ps, phase: 'end-turn' }, pi); } },
  { text: 'Holiday fund matures. Collect $100.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money + 100 }; return { ...s, players: ps, phase: 'end-turn' }; } },
  { text: 'Income tax refund. Collect $20.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money + 20 }; return { ...s, players: ps, phase: 'end-turn' }; } },
  { text: 'Pay school fees of $50.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money - 50 }; return handleBankruptcy({ ...s, players: ps, phase: 'end-turn' }, pi); } },
  { text: 'You inherit $100.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money + 100 }; return { ...s, players: ps, phase: 'end-turn' }; } },
  { text: 'Go to Jail. Do not pass GO.', apply: (s, pi) => goToJail(s, pi) },
  { text: 'Life insurance matures. Collect $100.', apply: (s, pi) => { const ps = clonePlayers(s); ps[pi] = { ...ps[pi], money: ps[pi].money + 100 }; return { ...s, players: ps, phase: 'end-turn' }; } },
];

function drawCard(state: GameState, pi: number, type: 'chance' | 'treasury'): GameState {
  const cards = type === 'chance' ? chanceCards : treasuryCards;
  const card = cards[Math.floor(Math.random() * cards.length)];
  const emoji = type === 'chance' ? '🃏' : '💰';
  const s = { ...state, log: [...state.log, `${emoji} ${state.players[pi].name} drew: "${card.text}"`] };
  return card.apply(s, pi);
}

// ── Property Actions ──

export function buyProperty(state: GameState): GameState {
  if (state.phase !== 'pending-buy') return state;
  const pi = state.currentPlayerIndex;
  const player = state.players[pi];
  const ci = player.position;
  const cell = state.board[ci];
  if (!isOwnable(cell) || cell.ownerId !== null || player.money < cell.price) return state;

  const ps = clonePlayers(state);
  ps[pi] = { ...player, money: player.money - cell.price };
  const board = [...state.board];
  board[ci] = { ...cell, ownerId: player.id };

  return { ...state, players: ps, board, phase: 'end-turn', log: [...state.log, `${player.name} bought ${cell.name} for $${cell.price} 🏠`] };
}

export function skipPurchase(state: GameState): GameState {
  if (state.phase !== 'pending-buy') return state;
  const pi = state.currentPlayerIndex;
  const ci = state.players[pi].position;
  return startAuction({ ...state, log: [...state.log, `${state.players[pi].name} declined to buy ${state.board[ci].name}`] }, ci);
}

// ── Auction ──

function startAuction(state: GameState, cellIndex: number): GameState {
  const active = state.players.filter(p => !p.bankrupt).map(p => p.id);
  if (active.length === 0) return { ...state, phase: 'end-turn' };
  return {
    ...state, phase: 'auction',
    auction: { cellIndex, currentBid: 0, highestBidderId: null, activePlayerIds: active, currentBidderIndex: 0 },
    log: [...state.log, `⚡ Auction started for ${state.board[cellIndex].name}!`],
  };
}

export function placeBid(state: GameState, amount: number): GameState {
  const a = state.auction;
  if (!a || state.phase !== 'auction') return state;
  const bidderId = a.activePlayerIds[a.currentBidderIndex];
  const bidder = state.players.find(p => p.id === bidderId);
  if (!bidder || amount <= a.currentBid || amount > bidder.money) return state;

  const nextIdx = (a.currentBidderIndex + 1) % a.activePlayerIds.length;
  return {
    ...state,
    auction: { ...a, currentBid: amount, highestBidderId: bidderId, currentBidderIndex: nextIdx },
    log: [...state.log, `${bidder.name} bid $${amount}`],
  };
}

export function passBid(state: GameState): GameState {
  const a = state.auction;
  if (!a || state.phase !== 'auction') return state;
  const passerId = a.activePlayerIds[a.currentBidderIndex];
  const passer = state.players.find(p => p.id === passerId);

  const newActive = a.activePlayerIds.filter(id => id !== passerId);

  if (newActive.length <= 1) {
    return completeAuction(state, a.highestBidderId, a.currentBid, a.cellIndex, passer?.name || '');
  }

  const ni = a.currentBidderIndex >= newActive.length ? 0 : a.currentBidderIndex;
  return {
    ...state,
    auction: { ...a, activePlayerIds: newActive, currentBidderIndex: ni },
    log: [...state.log, `${passer?.name} passed`],
  };
}

function completeAuction(state: GameState, winnerId: string | null, amount: number, cellIndex: number, _passerName: string): GameState {
  if (!winnerId || amount === 0) {
    return { ...state, phase: 'end-turn', auction: null, log: [...state.log, 'No bids placed. Property remains unsold.'] };
  }
  const wi = state.players.findIndex(p => p.id === winnerId);
  const ps = clonePlayers(state);
  ps[wi] = { ...ps[wi], money: ps[wi].money - amount };
  const board = [...state.board];
  const cell = board[cellIndex];
  if (isOwnable(cell)) board[cellIndex] = { ...cell, ownerId: winnerId };

  return { ...state, players: ps, board, phase: 'end-turn', auction: null, log: [...state.log, `${ps[wi].name} won the auction for ${state.board[cellIndex].name} at $${amount}!`] };
}

// ── Building ──

export function buildHouse(state: GameState, cellIndex: number): GameState {
  const pi = state.currentPlayerIndex;
  const player = state.players[pi];
  const cell = state.board[cellIndex];
  if (cell.type !== 'property' || cell.ownerId !== player.id || cell.houses >= 5 || player.money < cell.houseCost) return state;

  const sameColor = state.board.filter(c => c.type === 'property' && c.color === cell.color) as (typeof cell)[];
  if (!sameColor.every(c => c.ownerId === player.id)) return state;

  const minH = Math.min(...sameColor.map(c => c.houses));
  if (cell.houses > minH) return state;

  const ps = clonePlayers(state);
  ps[pi] = { ...player, money: player.money - cell.houseCost };
  const board = [...state.board];
  board[cellIndex] = { ...cell, houses: cell.houses + 1 };

  const label = cell.houses + 1 === 5 ? 'hotel' : 'house';
  return { ...state, players: ps, board, log: [...state.log, `${player.name} built a ${label} on ${cell.name} 🏗️`] };
}

export function getOwnedMonopolies(state: GameState, playerId: string): number[] {
  const ownedProps = state.board.filter(c => c.type === 'property' && c.ownerId === playerId) as (BoardCell & { type: 'property'; color: string })[];
  const buildable: number[] = [];
  for (const prop of ownedProps) {
    const group = state.board.filter(c => c.type === 'property' && c.color === prop.color) as (BoardCell & { type: 'property' })[];
    if (group.every(c => c.ownerId === playerId)) {
      const minH = Math.min(...group.map(c => c.houses));
      if (prop.houses <= minH && prop.houses < 5) {
        buildable.push(prop.index);
      }
    }
  }
  return [...new Set(buildable)];
}

// ── Jail Fine ──

export function payJailFine(state: GameState): GameState {
  const pi = state.currentPlayerIndex;
  const player = state.players[pi];
  if (!player.inJail || player.money < JAIL_FINE) return state;

  const ps = clonePlayers(state);
  ps[pi] = { ...player, inJail: false, jailTurns: 0, money: player.money - JAIL_FINE };
  return { ...state, players: ps, phase: 'rolling', log: [...state.log, `${player.name} paid $${JAIL_FINE} to get out of jail`] };
}

// ── Turn Management ──

export function endTurn(state: GameState): GameState {
  if (state.doublesCount > 0) {
    return { ...state, phase: 'rolling', log: [...state.log, `${state.players[state.currentPlayerIndex].name} rolled doubles, rolling again!`] };
  }
  return advanceTurn(state);
}

function advanceTurn(state: GameState): GameState {
  const n = state.players.length;
  let next = (state.currentPlayerIndex + 1) % n;
  let tries = 0;
  while (state.players[next].bankrupt && tries < n) {
    next = (next + 1) % n;
    tries++;
  }

  const active = state.players.filter(p => !p.bankrupt);
  if (active.length <= 1) {
    return { ...state, phase: 'ended', winnerId: active[0]?.id ?? null, log: [...state.log, `🏆 ${active[0]?.name} wins the game!`] };
  }

  return { ...state, currentPlayerIndex: next, phase: 'rolling', doublesCount: 0, log: [...state.log, `It's ${state.players[next].name}'s turn`] };
}

// ── Bankruptcy ──

function handleBankruptcy(state: GameState, pi: number): GameState {
  if (state.players[pi].money >= 0) return state;

  const ps = clonePlayers(state);
  ps[pi] = { ...ps[pi], bankrupt: true, money: 0 };

  const board = state.board.map(cell => {
    if (isOwnable(cell) && cell.ownerId === ps[pi].id) {
      const cleared = { ...cell, ownerId: null };
      if (cell.type === 'property') return { ...cleared, houses: 0 };
      return cleared;
    }
    return cell;
  });

  const log = [...state.log, `💀 ${ps[pi].name} went bankrupt!`];
  const active = ps.filter(p => !p.bankrupt);
  if (active.length <= 1) {
    return { ...state, players: ps, board, log: [...log, `🏆 ${active[0]?.name} wins the game!`], phase: 'ended', winnerId: active[0]?.id ?? null };
  }

  return { ...state, players: ps, board, log };
}

// ── Helpers ──

function clonePlayers(state: GameState): Player[] {
  return state.players.map(p => ({ ...p }));
}

export function getPlayerProperties(state: GameState, playerId: string): number[] {
  return state.board
    .filter(c => isOwnable(c) && c.ownerId === playerId)
    .map(c => c.index);
}

// ── Trading ──

export function proposeTrade(state: GameState, trade: TradeOffer): GameState {
  const from = state.players.find(p => p.id === trade.fromPlayerId);
  const to = state.players.find(p => p.id === trade.toPlayerId);
  if (!from || !to || from.bankrupt || to.bankrupt) return state;
  if (trade.offerMoney > from.money || trade.requestMoney > to.money) return state;

  // Verify ownership
  for (const ci of trade.offerProperties) {
    const cell = state.board[ci];
    if (!isOwnable(cell) || cell.ownerId !== from.id) return state;
    if (cell.type === 'property' && cell.houses > 0) return state;
  }
  for (const ci of trade.requestProperties) {
    const cell = state.board[ci];
    if (!isOwnable(cell) || cell.ownerId !== to.id) return state;
    if (cell.type === 'property' && cell.houses > 0) return state;
  }

  const prePhase = state.phase === 'trading' ? state.preTradePhase : state.phase;
  return {
    ...state, phase: 'trading', trade, preTradePhase: prePhase,
    log: [...state.log, `🤝 ${from.name} proposed a trade to ${to.name}`],
  };
}

export function acceptTrade(state: GameState): GameState {
  const t = state.trade;
  if (!t || state.phase !== 'trading') return state;

  const ps = clonePlayers(state);
  const fi = ps.findIndex(p => p.id === t.fromPlayerId);
  const ti = ps.findIndex(p => p.id === t.toPlayerId);
  if (fi === -1 || ti === -1) return cancelTrade(state);

  ps[fi] = { ...ps[fi], money: ps[fi].money - t.offerMoney + t.requestMoney };
  ps[ti] = { ...ps[ti], money: ps[ti].money - t.requestMoney + t.offerMoney };

  const board = state.board.map(cell => {
    if (!isOwnable(cell)) return cell;
    if (t.offerProperties.includes(cell.index) && cell.ownerId === t.fromPlayerId) {
      return { ...cell, ownerId: t.toPlayerId };
    }
    if (t.requestProperties.includes(cell.index) && cell.ownerId === t.toPlayerId) {
      return { ...cell, ownerId: t.fromPlayerId };
    }
    return cell;
  });

  const fromName = ps[fi].name;
  const toName = ps[ti].name;
  return {
    ...state, players: ps, board, trade: null,
    phase: state.preTradePhase || 'end-turn', preTradePhase: null,
    log: [...state.log, `✅ ${toName} accepted the trade with ${fromName}!`],
  };
}

export function declineTrade(state: GameState): GameState {
  if (!state.trade || state.phase !== 'trading') return state;
  const toName = state.players.find(p => p.id === state.trade!.toPlayerId)?.name;
  return {
    ...state, trade: null,
    phase: state.preTradePhase || 'end-turn', preTradePhase: null,
    log: [...state.log, `❌ ${toName} declined the trade`],
  };
}

export function cancelTrade(state: GameState): GameState {
  return {
    ...state, trade: null,
    phase: state.preTradePhase || 'end-turn', preTradePhase: null,
  };
}
