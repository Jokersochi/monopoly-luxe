import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '@/contexts/GameContext';
import Board from '@/components/game/Board';
import PlayerPanel from '@/components/game/PlayerPanel';
import ActionPanel from '@/components/game/ActionPanel';
import EventLog from '@/components/game/EventLog';
import TradePanel from '@/components/game/TradePanel';
import { isOwnable } from '@/lib/types';
import { ArrowLeft } from 'lucide-react';

export default function Game() {
  const { state, playerId, roll, buy, skip, bid, pass, endTurn, resetGame, acceptTrade, declineTrade } = useGame();
  const navigate = useNavigate();

  // Redirect if no game
  useEffect(() => {
    if (!state || !state.started) navigate('/');
  }, [state, navigate]);

  // AI Bot auto-play
  useEffect(() => {
    if (!state || !state.started || state.phase === 'ended') return;

    const cp = state.players[state.currentPlayerIndex];
    if (!cp || !cp.isBot || cp.bankrupt) {
      // Check if it's bot's auction turn
      if (state.phase === 'auction' && state.auction) {
        const bidderId = state.auction.activePlayerIds[state.auction.currentBidderIndex];
        const bidder = state.players.find(p => p.id === bidderId);
        if (bidder?.isBot) {
          const timer = setTimeout(() => {
            const cell = state.board[state.auction!.cellIndex];
            const maxBid = Math.floor(bidder.money * 0.5);
            const cellPrice = isOwnable(cell) ? cell.price : 100;
            if (state.auction!.currentBid < Math.min(maxBid, cellPrice * 0.8)) {
              bid(state.auction!.currentBid + Math.floor(Math.random() * 20) + 10);
            } else {
              pass();
            }
          }, 800);
          return () => clearTimeout(timer);
        }
      }
      return;
    }

    const timer = setTimeout(() => {
      switch (state.phase) {
        case 'rolling':
          roll();
          break;
        case 'pending-buy': {
          const cell = state.board[cp.position];
          if (isOwnable(cell) && cell.price <= cp.money * 0.7) {
            buy();
          } else {
            skip();
          }
          break;
        }
        case 'end-turn':
          endTurn();
          break;
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [state, roll, buy, skip, bid, pass, endTurn, playerId]);

  // Bot auto-respond to trades
  useEffect(() => {
    if (!state || state.phase !== 'trading' || !state.trade) return;
    const recipient = state.players.find(p => p.id === state.trade!.toPlayerId);
    if (!recipient?.isBot) return;

    const timer = setTimeout(() => {
      // Bot accepts if net value is positive for them
      const t = state.trade!;
      const offerValue = t.offerMoney + t.offerProperties.reduce((sum, ci) => {
        const cell = state.board[ci];
        return sum + (isOwnable(cell) ? cell.price : 0);
      }, 0);
      const requestValue = t.requestMoney + t.requestProperties.reduce((sum, ci) => {
        const cell = state.board[ci];
        return sum + (isOwnable(cell) ? cell.price : 0);
      }, 0);

      if (offerValue >= requestValue * 0.8) {
        acceptTrade();
      } else {
        declineTrade();
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [state, acceptTrade, declineTrade]);

  if (!state || !state.started) return null;

  const handleBack = () => {
    resetGame();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-3 py-2 border-b border-border/30">
        <button onClick={handleBack} className="btn-glass text-xs flex items-center gap-1 px-2 py-1">
          <ArrowLeft className="w-3 h-3" /> Lobby
        </button>
        <span className="text-xs text-muted-foreground font-display">Room: {state.roomId}</span>
        <span className="text-xs text-primary font-medium">
          {state.players[state.currentPlayerIndex]?.name}'s turn
        </span>
      </header>

      {/* Main layout */}
      <div className="flex-1 flex flex-col lg:flex-row gap-3 p-3 overflow-auto">
        {/* Left panel - Players */}
        <div className="lg:w-56 flex-shrink-0 order-2 lg:order-1">
          <PlayerPanel />
        </div>

        {/* Center - Board */}
        <div className="flex-1 flex items-start justify-center order-1 lg:order-2">
          <Board />
        </div>

        {/* Right panel - Actions + Log */}
        <div className="lg:w-64 flex-shrink-0 space-y-3 order-3">
          <ActionPanel />
          <TradePanel />
          <EventLog />
        </div>
      </div>
    </div>
  );
}
