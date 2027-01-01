import * as engine from './gameEngine.ts';
import { GameState, TradeOffer, isOwnable } from './types.ts';

export type Intent = { type: string; amount?: number; cellIndex?: number; trade?: TradeOffer };
export function applyIntent(state: GameState, actor: string, intent: Intent): GameState {
  const player = state.players.find(p => p.id === actor);
  if (!player || player.bankrupt) throw new Error('Player cannot act');
  const host = state.hostId === actor;
  const current = state.players[state.currentPlayerIndex]?.id === actor;
  let next = state;
  if (intent.type === 'ready' && !state.started) {
    next = { ...state, players: state.players.map(p => p.id === actor ? { ...p, ready: !p.ready } : p) };
  } else if (intent.type === 'add-bot' && host && !state.started) {
    next = engine.addPlayer(state, `Investor ${state.players.length}`, crypto.randomUUID(), true);
  } else if (intent.type === 'start' && host) next = engine.startGame(state);
  else if (intent.type === 'accept' && state.trade?.toPlayerId === actor) next = engine.acceptTrade(state);
  else if (intent.type === 'decline' && state.trade?.toPlayerId === actor) next = engine.declineTrade(state);
  else if (intent.type === 'cancel' && state.trade?.fromPlayerId === actor) next = engine.cancelTrade(state);
  else if (state.phase === 'auction' && state.auction?.activePlayerIds[state.auction.currentBidderIndex] === actor) {
    if (intent.type === 'bid') next = engine.placeBid(state, intent.amount ?? NaN);
    if (intent.type === 'pass') next = engine.passBid(state);
  } else if (current && state.started && state.phase !== 'ended') {
    switch (intent.type) {
      case 'roll': next = engine.rollDice(state); break;
      case 'buy': next = engine.buyProperty(state); break;
      case 'skip': next = engine.skipPurchase(state); break;
      case 'end': next = engine.endTurn(state); break;
      case 'fine': next = engine.payJailFine(state); break;
      case 'build': next = engine.buildHouse(state, intent.cellIndex ?? -1); break;
      case 'mortgage': next = engine.mortgageProperty(state, intent.cellIndex ?? -1); break;
      case 'redeem': next = engine.redeemProperty(state, intent.cellIndex ?? -1); break;
      case 'trade': if (intent.trade?.fromPlayerId === actor) next = engine.proposeTrade(state, intent.trade); break;
    }
  }
  if (next === state) throw new Error('Action not allowed in the current turn or phase');
  return { ...next, log: next.log.slice(-100) };
}

export function botStep(state: GameState): GameState {
  if (!state.started || state.phase === 'ended') return state;
  if (state.phase === 'trading' && state.trade) {
    const t = state.trade;
    if (!state.players.find(p => p.id === t.toPlayerId)?.isBot) return state;
    const value = (indices: number[], cash: number) => cash + indices.reduce((sum, i) => {
      const c = state.board[i]; return sum + (isOwnable(c) ? c.price : 0);
    }, 0);
    return value(t.offerProperties, t.offerMoney) >= value(t.requestProperties, t.requestMoney) * .8
      ? engine.acceptTrade(state) : engine.declineTrade(state);
  }
  if (state.phase === 'auction' && state.auction) {
    const a = state.auction;
    const bidder = state.players.find(p => p.id === a.activePlayerIds[a.currentBidderIndex]);
    if (!bidder?.isBot) return state;
    const c = state.board[a.cellIndex];
    const limit = Math.min(Math.floor(bidder.money * .5), isOwnable(c) ? Math.floor(c.price * .8) : 0);
    return a.currentBid + 10 <= limit ? engine.placeBid(state, a.currentBid + 10) : engine.passBid(state);
  }
  const cp = state.players[state.currentPlayerIndex];
  if (cp.bankrupt && state.phase === 'end-turn') return engine.endTurn(state);
  if (!cp.isBot) return state;
  switch (state.phase) {
    case 'rolling': return engine.rollDice(state);
    case 'pending-buy': {
      const c = state.board[cp.position];
      return isOwnable(c) && c.price <= cp.money * .7 ? engine.buyProperty(state) : engine.skipPurchase(state);
    }
    case 'end-turn': {
      const index = engine.getOwnedMonopolies(state, cp.id).find(i => {
        const c = state.board[i]; return c.type === 'property' && c.houseCost <= cp.money - 200;
      });
      return index === undefined ? engine.endTurn(state) : engine.buildHouse(state, index);
    }
    default: return state;
  }
}
