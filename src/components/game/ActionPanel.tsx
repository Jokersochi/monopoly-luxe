import { Button } from '@/components/ui/button';
import { useGame } from '@/contexts/GameContext';
import { canMortgage, canRedeem, getMortgageValue, getOwnedMonopolies, getPlayerProperties, getRedemptionCost } from '@/lib/gameEngine';
import { isOwnable } from '@/lib/types';
import { Dice1, ShoppingCart, X, ArrowRight, Gavel, Hammer, DollarSign } from 'lucide-react';
import { useState } from 'react';

export default function ActionPanel() {
  const { state, playerId, roll, buy, skip, bid, pass, build, mortgage, redeem, endTurn, payFine, busy } = useGame();
  const [bidAmount, setBidAmount] = useState(10);

  if (!state || !state.started) return null;

  const player = state.players[state.currentPlayerIndex];
  const isMyTurn = player?.id === playerId && !player.bankrupt;
  const cell = state.board[player?.position ?? 0];
  const phase = state.phase;
  const buildable = isMyTurn ? getOwnedMonopolies(state, playerId) : [];
  const ownedCells = isMyTurn && phase === 'end-turn' ? getPlayerProperties(state, playerId) : [];
  const mortgageable = ownedCells.filter(ci => canMortgage(state, ci));
  const redeemable = ownedCells.filter(ci => canRedeem(state, ci));

  if (state.phase === 'ended') {
    const winner = state.players.find(p => p.id === state.winnerId);
    return (
      <div className="glass-panel p-4 text-center space-y-3">
        <h2 className="font-display text-lg gold-text">🏆 Game Over!</h2>
        <p className="text-sm text-foreground">{winner?.name} wins!</p>
      </div>
    );
  }

  // During auctions, any non-bankrupt player can act
  const auction = state.auction;
  const isAuction = phase === 'auction' && auction;
  const auctionBidderId = isAuction ? auction.activePlayerIds[auction.currentBidderIndex] : null;
  const isMyAuctionTurn = auctionBidderId === playerId;

  return (
    <div className="glass-panel p-3 sm:p-4 space-y-3">
      <h2 className="font-display text-sm sm:text-base gold-text font-semibold tracking-wide">Actions</h2>

      {/* Current cell info */}
      <div className="text-xs sm:text-sm text-muted-foreground bg-secondary/50 rounded-lg p-2">
        <span className="font-medium text-foreground">{player?.name}</span> on{' '}
        <span className="text-primary">{cell?.name}</span>
        {' • '}Phase: <span className="text-primary/80 capitalize">{phase.replace('-', ' ')}</span>
      </div>

      {/* Roll */}
      {isMyTurn && phase === 'rolling' && !player.inJail && (
        <Button disabled={busy} onClick={roll} className="btn-gold w-full flex items-center justify-center gap-2 text-sm">
          <Dice1 className="w-4 h-4" /> Roll Dice
        </Button>
      )}

      {/* Jail options */}
      {isMyTurn && phase === 'rolling' && player.inJail && (
        <div className="space-y-2">
          <Button disabled={busy} onClick={roll} className="btn-gold w-full flex items-center justify-center gap-2 text-sm">
            <Dice1 className="w-4 h-4" /> Roll for Doubles
          </Button>
          {player.money >= 50 && (
            <Button disabled={busy} onClick={payFine} className="btn-glass w-full flex items-center justify-center gap-2 text-sm">
              <DollarSign className="w-4 h-4" /> Pay $50 Fine
            </Button>
          )}
        </div>
      )}

      {/* Buy / Skip */}
      {isMyTurn && phase === 'pending-buy' && isOwnable(cell) && (
        <div className="space-y-2">
          <Button disabled={busy} onClick={buy} className="btn-gold w-full flex items-center justify-center gap-2 text-sm">
            <ShoppingCart className="w-4 h-4" /> Buy ${cell.price}
          </Button>
          <Button disabled={busy} onClick={skip} className="btn-glass w-full flex items-center justify-center gap-2 text-sm">
            <X className="w-4 h-4" /> Pass → Auction
          </Button>
        </div>
      )}

      {/* Auction */}
      {isAuction && (
        <div className="space-y-2 bg-secondary/50 rounded-lg p-2">
          <div className="text-xs text-muted-foreground">
            Auction: <span className="text-primary">{state.board[auction.cellIndex].name}</span>
            {' • '}Bid: <span className="text-primary font-semibold">${auction.currentBid}</span>
            {auction.highestBidderId && (
              <> by {state.players.find(p => p.id === auction.highestBidderId)?.name}</>
            )}
          </div>
          {isMyAuctionTurn && (
            <div className="flex gap-2">
              <input
                type="number"
                aria-label="Auction bid amount"
                value={Math.max(bidAmount, auction.currentBid + 1)}
                onChange={e => setBidAmount(Math.max(auction.currentBid + 1, Number(e.target.value)))}
                className="min-w-0 w-20 flex-1 bg-muted border border-border rounded px-2 py-1 text-sm text-foreground"
                min={auction.currentBid + 1}
              />
              <Button aria-label="Place bid" disabled={busy} onClick={() => { bid(Math.max(bidAmount, auction.currentBid + 1)); setBidAmount(bidAmount + 10); }} className="btn-gold text-xs px-3">
                <Gavel className="w-3 h-3" />
              </Button>
              <Button disabled={busy} onClick={pass} className="btn-glass text-xs px-3">Pass</Button>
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
                <Button disabled={busy} key={ci} onClick={() => build(ci)} className="btn-glass text-[0.6rem] px-2 py-1" title={c.name}>
                  {c.name.substring(0, 10)}… ${c.type === 'property' ? c.houseCost : 0}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mortgage: server validates ownership, turn, phase and developed sets. */}
      {isMyTurn && phase === 'end-turn' && (mortgageable.length > 0 || redeemable.length > 0) && (
        <div className="space-y-2 border-t border-border pt-3">
          <h3 className="text-xs text-muted-foreground flex items-center gap-1"><DollarSign className="w-3 h-3" /> Property financing</h3>
          {mortgageable.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {mortgageable.map(ci => {
                const asset = state.board[ci];
                return <Button key={ci} disabled={busy} onClick={() => mortgage(ci)} variant="secondary" className="text-xs" title={asset.name} aria-label={`Mortgage ${asset.name} for ${getMortgageValue(asset)}`}>
                  Mortgage {asset.name} +${getMortgageValue(asset)}
                </Button>;
              })}
            </div>
          )}
          {redeemable.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {redeemable.map(ci => {
                const asset = state.board[ci];
                return <Button key={ci} disabled={busy} onClick={() => redeem(ci)} variant="outline" className="text-xs" title={asset.name} aria-label={`Redeem ${asset.name} for ${getRedemptionCost(asset)}`}>
                  Redeem {asset.name} -${getRedemptionCost(asset)}
                </Button>;
              })}
            </div>
          )}
        </div>
      )}

      {/* End Turn */}
      {isMyTurn && phase === 'end-turn' && (
        <Button disabled={busy} onClick={endTurn} className="btn-gold w-full flex items-center justify-center gap-2 text-sm">
          <ArrowRight className="w-4 h-4" /> End Turn
        </Button>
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
