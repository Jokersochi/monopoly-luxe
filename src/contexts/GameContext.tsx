import React, { createContext, useContext, useState, useCallback } from 'react';
import { GameState, TradeOffer } from '@/lib/types';
import * as engine from '@/lib/gameEngine';

interface GameContextType {
  state: GameState | null;
  playerId: string;
  createRoom: (name: string) => void;
  addBot: () => void;
  start: () => void;
  roll: () => void;
  buy: () => void;
  skip: () => void;
  bid: (amount: number) => void;
  pass: () => void;
  build: (cellIndex: number) => void;
  endTurn: () => void;
  payFine: () => void;
  resetGame: () => void;
  proposeTrade: (trade: TradeOffer) => void;
  acceptTrade: () => void;
  declineTrade: () => void;
  cancelTrade: () => void;
}

const GameContext = createContext<GameContextType | null>(null);

const BOT_NAMES = ['Baron Von Dice', 'Lady Fortune', 'Sir Monopoly', 'Duchess Gold', 'Count Cashmore'];
let botCount = 0;

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GameState | null>(null);
  const [playerId] = useState(() => crypto.randomUUID());

  const createRoom = useCallback((name: string) => {
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    botCount = 0;
    setState(engine.createGame(roomId, name, playerId));
  }, [playerId]);

  const addBot = useCallback(() => {
    setState(prev => {
      if (!prev) return prev;
      const name = BOT_NAMES[botCount % BOT_NAMES.length];
      botCount++;
      return engine.addPlayer(prev, name, crypto.randomUUID(), true);
    });
  }, []);

  const start = useCallback(() => setState(prev => prev ? engine.startGame(prev) : prev), []);
  const roll = useCallback(() => setState(prev => prev ? engine.rollDice(prev) : prev), []);
  const buy = useCallback(() => setState(prev => prev ? engine.buyProperty(prev) : prev), []);
  const skip = useCallback(() => setState(prev => prev ? engine.skipPurchase(prev) : prev), []);
  const bid = useCallback((amount: number) => setState(prev => prev ? engine.placeBid(prev, amount) : prev), []);
  const pass = useCallback(() => setState(prev => prev ? engine.passBid(prev) : prev), []);
  const build = useCallback((ci: number) => setState(prev => prev ? engine.buildHouse(prev, ci) : prev), []);
  const doEndTurn = useCallback(() => setState(prev => prev ? engine.endTurn(prev) : prev), []);
  const payFine = useCallback(() => setState(prev => prev ? engine.payJailFine(prev) : prev), []);
  const resetGame = useCallback(() => { setState(null); botCount = 0; }, []);

  const doProposeTrade = useCallback((trade: TradeOffer) => setState(prev => prev ? engine.proposeTrade(prev, trade) : prev), []);
  const doAcceptTrade = useCallback(() => setState(prev => prev ? engine.acceptTrade(prev) : prev), []);
  const doDeclineTrade = useCallback(() => setState(prev => prev ? engine.declineTrade(prev) : prev), []);
  const doCancelTrade = useCallback(() => setState(prev => prev ? engine.cancelTrade(prev) : prev), []);

  return (
    <GameContext.Provider value={{
      state, playerId, createRoom, addBot, start, roll, buy, skip, bid, pass, build,
      endTurn: doEndTurn, payFine, resetGame,
      proposeTrade: doProposeTrade, acceptTrade: doAcceptTrade, declineTrade: doDeclineTrade, cancelTrade: doCancelTrade,
    }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be inside GameProvider');
  return ctx;
}
