import { describe, expect, it } from 'vitest';
import * as engine from './gameEngine';
import { applyIntent } from '../../supabase/functions/_shared/actions';
import { GameState, isOwnable } from './types';

function game(): GameState {
  const state = engine.startGame(
    engine.addPlayer(engine.createGame('MORT', 'Host', 'host'), 'Guest', 'guest', true)
  );
  return { ...state, phase: 'end-turn' };
}

function own(state: GameState, indices: number[], ownerId = 'host'): GameState {
  return {
    ...state,
    board: state.board.map(cell =>
      indices.includes(cell.index) && isOwnable(cell) ? { ...cell, ownerId } : cell
    ),
  };
}

describe('server-authoritative mortgage migration', () => {
  it('supports old room snapshots with no mortgaged field', () => {
    const state = own(game(), [1]);
    expect(isOwnable(state.board[1]) && state.board[1].mortgaged).toBeFalsy();
    expect(engine.canMortgage(state, 1)).toBe(true);
    expect(engine.mortgageProperty(state, 1).board[1]).toMatchObject({ mortgaged: true });
  });

  it('pays half the asset price exactly once and redeems for 110%', () => {
    const state = own(game(), [1]);
    const mortgaged = engine.mortgageProperty(state, 1);
    expect(engine.getMortgageValue(state.board[1])).toBe(30);
    expect(engine.getRedemptionCost(state.board[1])).toBe(33);
    expect(mortgaged.players[0].money).toBe(1530);
    expect(mortgaged.board[1]).toMatchObject({ mortgaged: true, ownerId: 'host' });
    expect(state.players[0].money).toBe(1500);
    expect(engine.mortgageProperty(mortgaged, 1)).toBe(mortgaged);

    const redeemed = engine.redeemProperty(mortgaged, 1);
    expect(redeemed.players[0].money).toBe(1497);
    expect(redeemed.board[1]).toMatchObject({ mortgaged: false, ownerId: 'host' });
    expect(engine.redeemProperty(redeemed, 1)).toBe(redeemed);
  });

  it('rejects actions by non-owners, during other phases and with invalid indices', () => {
    const state = own(game(), [1]);
    expect(engine.mortgageProperty({ ...state, phase: 'rolling' }, 1).players[0].money).toBe(1500);
    expect(engine.mortgageProperty(state, 7)).toBe(state);
    expect(engine.mortgageProperty(state, -1)).toBe(state);
    expect(engine.mortgageProperty(state, 2)).toBe(state);
    expect(engine.mortgageProperty(state, NaN)).toBe(state);
    expect(engine.mortgageProperty({ ...state, currentPlayerIndex: 1 }, 1).players[1].money).toBe(1500);
    expect(engine.redeemProperty(state, 1)).toBe(state);

    const poor = engine.mortgageProperty(state, 1);
    poor.players[0].money = 0;
    expect(engine.redeemProperty(poor, 1)).toBe(poor);
  });

  it('uses the same rules for railroad and utility mortgages', () => {
    const state = own(game(), [6, 11]);
    let result = engine.mortgageProperty(state, 6);
    expect(result.players[0].money).toBe(1600);
    result = engine.mortgageProperty(result, 11);
    expect(result.players[0].money).toBe(1675);
    expect(engine.calculateRent(result, result.board[6])).toBe(0);
    expect(engine.calculateRent(result, result.board[11])).toBe(0);
  });

  it('prevents mortgage while any building remains in the color group', () => {
    const state = own(game(), [1, 3, 4]);
    const prop = state.board[3];
    if (prop.type !== 'property') throw new Error('Expected property');
    prop.houses = 1;
    expect(engine.canMortgage(state, 1)).toBe(false);
    expect(engine.canMortgage(state, 3)).toBe(false);
    expect(engine.mortgageProperty(state, 1)).toBe(state);
  });

  it('blocks new buildings on a color group with a mortgage', () => {
    const state = own(game(), [1, 3, 4]);
    const mortgaged = engine.mortgageProperty(state, 1);
    expect(engine.getOwnedMonopolies(mortgaged, 'host')).not.toContain(3);
    expect(engine.buildHouse(mortgaged, 3)).toBe(mortgaged);
    const redeemed = engine.redeemProperty(mortgaged, 1);
    expect(engine.getOwnedMonopolies(redeemed, 'host')).toContain(3);
  });

  it('does not collect rent on mortgaged property from a guest', () => {
    const state = own(game(), [1], 'guest');
    state.board[1] = { ...state.board[1], mortgaged: true } as typeof state.board[number];
    state.players[0].position = 1;
    const resolved = engine.resolveCell(state);
    expect(engine.calculateRent(state, state.board[1])).toBe(0);
    expect(resolved.phase).toBe('end-turn');
    expect(resolved.players.map(player => player.money)).toEqual([1500, 1500]);
  });

  it('blocks trade of a mortgaged asset on either side', () => {
    const state = own(own(game(), [1]), [7], 'guest');
    const trade = { fromPlayerId: 'host', toPlayerId: 'guest', offerProperties: [1], requestProperties: [7], offerMoney: 0, requestMoney: 0 };
    const mortgageHost = engine.mortgageProperty(state, 1);
    expect(engine.proposeTrade(mortgageHost, trade)).toBe(mortgageHost);

    const mortgageGuest = { ...state, board: state.board.map(cell =>
      cell.index === 7 && isOwnable(cell) ? { ...cell, mortgaged: true } : cell
    ) };
    expect(engine.proposeTrade(mortgageGuest, trade)).toBe(mortgageGuest);
  });

  it('resets mortgage flags when a debtor is bankrupted', () => {
    const state = engine.mortgageProperty(own(game(), [1, 6]), 6);
    state.players[0].money = -1;
    const result = engine.handleBankruptcy(state, 0);
    expect(result.board[6]).toMatchObject({ mortgaged: false, ownerId: null });
    expect(result.board[1]).toMatchObject({ mortgaged: false, ownerId: null });
  });

  it('validates mortgage intents against the acting player and current phase', () => {
    const state = own(game(), [1]);
    expect(() => applyIntent(state, 'guest', { type: 'mortgage', cellIndex: 1 })).toThrow();
    expect(() => applyIntent(state, 'host', { type: 'mortgage', cellIndex: 99 })).toThrow();
    const mortgaged = applyIntent(state, 'host', { type: 'mortgage', cellIndex: 1 });
    expect(mortgaged.players[0].money).toBe(1530);
    expect(() => applyIntent(mortgaged, 'host', { type: 'mortgage', cellIndex: 1 })).toThrow();
    const redeemed = applyIntent(mortgaged, 'host', { type: 'redeem', cellIndex: 1 });
    expect(redeemed.players[0].money).toBe(1497);
  });
});
