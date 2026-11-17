import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { useGame } from '@/contexts/GameContext';
import { getPlayerProperties } from '@/lib/gameEngine';
import { isOwnable, TradeOffer } from '@/lib/types';
import { Handshake, X, Check, ChevronDown, ChevronUp } from 'lucide-react';

export default function TradePanel() {
  const { state, playerId, proposeTrade, acceptTrade, declineTrade, cancelTrade, busy } = useGame();
  const [isOpen, setIsOpen] = useState(false);
  const [targetId, setTargetId] = useState('');
  const [offerProps, setOfferProps] = useState<number[]>([]);
  const [requestProps, setRequestProps] = useState<number[]>([]);
  const [offerMoney, setOfferMoney] = useState(0);
  const [requestMoney, setRequestMoney] = useState(0);

  if (!state || !state.started || state.phase === 'ended') return null;

  const me = state.players.find(p => p.id === playerId);
  if (!me || me.bankrupt) return null;

  // Incoming trade offer for this player
  if (state.phase === 'trading' && state.trade) {
    const t = state.trade;
    const from = state.players.find(p => p.id === t.fromPlayerId);
    const to = state.players.find(p => p.id === t.toPlayerId);
    const isRecipient = t.toPlayerId === playerId;
    const isProposer = t.fromPlayerId === playerId;

    return (
      <div key="trade-proposal" className="glass-panel p-3 sm:p-4 space-y-3">
        <h2 className="font-display text-sm gold-text font-semibold flex items-center gap-2">
          <Handshake className="w-4 h-4" /> Trade Proposal
        </h2>

        <div className="space-y-2 text-xs">
          <div className="bg-secondary/50 rounded-lg p-2">
            <p className="font-medium text-foreground mb-1">{from?.name} offers:</p>
            {t.offerProperties.map(ci => (
              <span key={ci} className="inline-block bg-primary/20 text-primary rounded px-1.5 py-0.5 mr-1 mb-1">
                {state.board[ci].name}
              </span>
            ))}
            {t.offerMoney > 0 && <span className="inline-block bg-primary/20 text-primary rounded px-1.5 py-0.5">${t.offerMoney}</span>}
            {t.offerProperties.length === 0 && t.offerMoney === 0 && <span className="text-muted-foreground">Nothing</span>}
          </div>

          <div className="bg-secondary/50 rounded-lg p-2">
            <p className="font-medium text-foreground mb-1">{from?.name} wants:</p>
            {t.requestProperties.map(ci => (
              <span key={ci} className="inline-block bg-destructive/20 text-destructive rounded px-1.5 py-0.5 mr-1 mb-1">
                {state.board[ci].name}
              </span>
            ))}
            {t.requestMoney > 0 && <span className="inline-block bg-destructive/20 text-destructive rounded px-1.5 py-0.5">${t.requestMoney}</span>}
            {t.requestProperties.length === 0 && t.requestMoney === 0 && <span className="text-muted-foreground">Nothing</span>}
          </div>
        </div>

        {isRecipient && (
          <div className="flex gap-2">
            <Button disabled={busy} onClick={acceptTrade} className="btn-gold flex-1 flex items-center justify-center gap-1 text-xs">
              <Check className="w-3 h-3" /> Accept
            </Button>
            <Button disabled={busy} onClick={declineTrade} className="btn-glass flex-1 flex items-center justify-center gap-1 text-xs">
              <X className="w-3 h-3" /> Decline
            </Button>
          </div>
        )}
        {isProposer && (
          <Button disabled={busy} onClick={cancelTrade} className="btn-glass w-full text-xs flex items-center justify-center gap-1">
            <X className="w-3 h-3" /> Cancel Trade
          </Button>
        )}
        {!isRecipient && !isProposer && (
          <p className="text-xs text-muted-foreground italic text-center">
            Waiting for {to?.name} to respond...
          </p>
        )}
      </div>
    );
  }

  // Trade builder
  const myProps = getPlayerProperties(state, playerId).filter(ci => {
    const cell = state.board[ci];
    return !(isOwnable(cell) && cell.mortgaged) && !(cell.type === 'property' && state.board.some(c => c.type === 'property' && c.color === cell.color && c.houses > 0));
  });
  const tradeable = state.players.filter(p => p.id !== playerId && !p.bankrupt);

  const targetPlayer = state.players.find(p => p.id === targetId);
  const targetProps = targetId ? getPlayerProperties(state, targetId).filter(ci => {
    const cell = state.board[ci];
    return !(isOwnable(cell) && cell.mortgaged) && !(cell.type === 'property' && state.board.some(c => c.type === 'property' && c.color === cell.color && c.houses > 0));
  }) : [];

  const toggleProp = (ci: number, list: number[], setter: (v: number[]) => void) => {
    setter(list.includes(ci) ? list.filter(x => x !== ci) : [...list, ci]);
  };

  const canPropose = targetId && (offerProps.length > 0 || requestProps.length > 0 || offerMoney > 0 || requestMoney > 0);

  const handlePropose = () => {
    if (!canPropose) return;
    const trade: TradeOffer = {
      fromPlayerId: playerId,
      toPlayerId: targetId,
      offerProperties: offerProps,
      requestProperties: requestProps,
      offerMoney: Math.max(0, offerMoney),
      requestMoney: Math.max(0, requestMoney),
    };
    setOfferProps([]);
    setRequestProps([]);
    setOfferMoney(0);
    setRequestMoney(0);
    setIsOpen(false);
    // Defer the state change to next tick to avoid DOM conflicts
    proposeTrade(trade);
  };

  // Can only trade when not in auction or trading phase
  if (!['rolling', 'end-turn'].includes(state.phase) || state.players[state.currentPlayerIndex]?.id !== playerId) return null;

  return (
    <div key="trade-builder" className="glass-panel p-3 sm:p-4 space-y-2">
      <Button
        aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between text-sm"
      >
        <span className="font-display gold-text font-semibold flex items-center gap-2">
          <Handshake className="w-4 h-4" /> Trade
        </span>
        {isOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </Button>

      {isOpen && (
        <div className="space-y-3 pt-1">
          {/* Target player */}
          <div>
            <p className="text-[0.65rem] text-muted-foreground uppercase tracking-wider">Trade with</p>
            <select
              aria-label="Trade with"
              value={targetId}
              onChange={e => { setTargetId(e.target.value); setRequestProps([]); }}
              className="w-full mt-1 bg-muted border border-border rounded px-2 py-1.5 text-xs text-foreground"
            >
              <option value="">Select player...</option>
              {tradeable.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          {targetId && (
            <>
              {/* Your offer */}
              <div>
                <p className="text-[0.65rem] text-muted-foreground uppercase tracking-wider">You offer</p>
                {myProps.length > 0 ? (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {myProps.map(ci => (
                      <Button
                        key={ci}
                        onClick={() => toggleProp(ci, offerProps, setOfferProps)}
                        className={`text-[0.6rem] px-1.5 py-0.5 rounded border transition-colors ${
                          offerProps.includes(ci)
                            ? 'bg-primary/20 border-primary/50 text-primary'
                            : 'bg-secondary/50 border-border text-muted-foreground hover:border-primary/30'
                        }`}
                      >
                        {state.board[ci].name}
                      </Button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[0.6rem] text-muted-foreground mt-1">No properties to offer</p>
                )}
                <div className="mt-1 flex items-center gap-1">
                  <span className="text-[0.65rem] text-muted-foreground">$</span>
                  <input
                    aria-label="Trade money"
                    type="number"
                    min={0}
                    max={me.money}
                    value={offerMoney}
                    onChange={e => setOfferMoney(Math.min(me.money, Math.max(0, Number(e.target.value))))}
                    className="w-20 bg-muted border border-border rounded px-2 py-0.5 text-xs text-foreground"
                  />
                </div>
              </div>

              {/* You request */}
              <div>
                <p className="text-[0.65rem] text-muted-foreground uppercase tracking-wider">You want</p>
                {targetProps.length > 0 ? (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {targetProps.map(ci => (
                      <Button
                        key={ci}
                        onClick={() => toggleProp(ci, requestProps, setRequestProps)}
                        className={`text-[0.6rem] px-1.5 py-0.5 rounded border transition-colors ${
                          requestProps.includes(ci)
                            ? 'bg-primary/20 border-primary/50 text-primary'
                            : 'bg-secondary/50 border-border text-muted-foreground hover:border-primary/30'
                        }`}
                      >
                        {state.board[ci].name}
                      </Button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[0.6rem] text-muted-foreground mt-1">{targetPlayer?.name} has no properties</p>
                )}
                <div className="mt-1 flex items-center gap-1">
                  <span className="text-[0.65rem] text-muted-foreground">$</span>
                  <input
                    aria-label="Requested money"
                    type="number"
                    min={0}
                    max={targetPlayer?.money ?? 0}
                    value={requestMoney}
                    onChange={e => setRequestMoney(Math.min(targetPlayer?.money ?? 0, Math.max(0, Number(e.target.value))))}
                    className="w-20 bg-muted border border-border rounded px-2 py-0.5 text-xs text-foreground"
                  />
                </div>
              </div>

              <Button
                onClick={handlePropose}
                disabled={busy || !canPropose}
                className="btn-gold w-full text-xs flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Handshake className="w-3 h-3" /> Propose Trade
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
