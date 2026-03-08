import { useGame } from '@/contexts/GameContext';
import { getOwnedMonopolies } from '@/lib/gameEngine';
import { isOwnable } from '@/lib/types';
import { Dice1, ShoppingCart, X, ArrowRight, Gavel, Hammer, DollarSign } from 'lucide-react';
import { useState } from 'react';

export default function ActionPanel() {
  const { state, playerId, roll, buy, skip, bid, pass, build, endTurn, payFine } = useGame();
  const [bidAmount, setBidAmount] = useState(10);

  if (!state || !state.started) return null;

  const player = state.players[state.currentPlayerIndex];
  const isMyTurn = player?.id === playerId && !player.bankrupt;
  const cell = state.board[player?.position ?? 0];
  const phase = state.phase;
  const buildable = isMyTurn ? getOwnedMonopolies(state, playerId) : [];

  if (state.phase === 'ended') {
    const winner = state.players.find(p => p.id === state.winnerId);
    return (
      <div className="glass-panel p-4 text-center space-y-3">
        <h3 className="font-display text-lg gold-text">🏆 Game Over!</h3>
        <p className="text-sm text-foreground">{winner?.name} wins!</p>
      </div>
    );
  }

  // During auctions, any non-bankrupt player can act
  const isAuction = phase === 'auction' && state.auction;
  const auctionBidderId = isAuction ? state.auction!.activePlayerIds[state.auction!.currentBidderIndex] : null;
  const isMyAuctionTurn = auctionBidderId === playerId;

  return (
    <div className="glass-panel p-3 sm:p-4 space-y-3">
      <h3 className="font-display text-sm sm:text-base gold-text font-semibold tracking-wide">Actions</h3>

      {/* Current cell info */}
      <div className="text-xs sm:text-sm text-muted-foreground bg-secondary/50 rounded-lg p-2">
        <span className="font-medium text-foreground">{player?.name}</span> on{' '}
        <span className="text-primary">{cell?.name}</span>
        {' • '}Phase: <span className="text-primary/80 capitalize">{phase.replace('-', ' ')}</span>
      </div>

      {/* Roll */}
      {isMyTurn && phase === 'rolling' && !player.inJail && (
        <button onClick={roll} className="btn-gold w-full flex items-center justify-center gap-2 text-sm">
          <Dice1 className="w-4 h-4" /> Roll Dice
        </button>
      )}

      {/* Jail options */}
      {isMyTurn && phase === 'rolling' && player.inJail && (
        <div className="space-y-2">
          <button onClick={roll} className="btn-gold w-full flex items-center justify-center gap-2 text-sm">
            <Dice1 className="w-4 h-4" /> Roll for Doubles
          </button>
          {player.money >= 50 && (
            <button onClick={payFine} className="btn-glass w-full flex items-center justify-center gap-2 text-sm">
              <DollarSign className="w-4 h-4" /> Pay $50 Fine
            </button>
          )}
        </div>
      )}

      {/* Buy / Skip */}
      {isMyTurn && phase === 'pending-buy' && isOwnable(cell) && (
        <div className="space-y-2">
          <button onClick={buy} className="btn-gold w-full flex items-center justify-center gap-2 text-sm">
            <ShoppingCart className="w-4 h-4" /> Buy ${cell.price}
          </button>
          <button onClick={skip} className="btn-glass w-full flex items-center justify-center gap-2 text-sm">
            <X className="w-4 h-4" /> Pass → Auction
          </button>
        </div>
      )}

      {/* Auction */}
      {isAuction && (
        <div className="space-y-2 bg-secondary/50 rounded-lg p-2">
          <div className="text-xs text-muted-foreground">
            Auction: <span className="text-primary">{state.board[state.auction!.cellIndex].name}</span>
            {' • '}Bid: <span className="text-primary font-semibold">${state.auction!.currentBid}</span>
            {state.auction!.highestBidderId && (
              <> by {state.players.find(p => p.id === state.auction!.highestBidderId)?.name}</>
            )}
          </div>
          {isMyAuctionTurn && (
            <div className="flex gap-2">
              <input
                type="number"
                value={bidAmount}
                onChange={e => setBidAmount(Math.max(state.auction!.currentBid + 1, Number(e.target.value)))}
                className="flex-1 bg-muted border border-border rounded px-2 py-1 text-sm text-foreground"
                min={state.auction!.currentBid + 1}
              />
              <button onClick={() => { bid(bidAmount); setBidAmount(bidAmount + 10); }} className="btn-gold text-xs px-3">
                <Gavel className="w-3 h-3" />
              </button>
              <button onClick={pass} className="btn-glass text-xs px-3">Pass</button>
            </div>
          )}
          {!isMyAuctionTurn && (
            <div className="text-xs text-muted-foreground italic">
              Waiting for {state.players.find(p => p.id === auctionBidderId)?.name}...
            </div>
          )}
        </div>
      )}

      {/* Build */}
      {isMyTurn && phase === 'end-turn' && buildable.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs text-muted-foreground flex items-center gap-1"><Hammer className="w-3 h-3" /> Build Houses:</div>
          <div className="flex flex-wrap gap-1">
            {buildable.map(ci => {
              const c = state.board[ci];
              return (
                <button key={ci} onClick={() => build(ci)} className="btn-glass text-[0.6rem] px-2 py-1" title={c.name}>
                  {c.name.substring(0, 10)}… ${c.type === 'property' ? c.houseCost : 0}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* End Turn */}
      {isMyTurn && phase === 'end-turn' && (
        <button onClick={endTurn} className="btn-gold w-full flex items-center justify-center gap-2 text-sm">
          <ArrowRight className="w-4 h-4" /> End Turn
        </button>
      )}

      {/* Not my turn */}
      {!isMyTurn && phase !== 'auction' && (
        <div className="text-xs text-muted-foreground italic text-center py-2">
          Waiting for {player?.name}...
        </div>
      )}
    </div>
  );
}
