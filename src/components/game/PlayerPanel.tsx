import { useGame } from '@/contexts/GameContext';
import { getPlayerProperties } from '@/lib/gameEngine';
import { Bot, User, Lock } from 'lucide-react';

export default function PlayerPanel() {
  const { state } = useGame();
  if (!state) return null;

  return (
    <div className="glass-panel p-3 sm:p-4 space-y-2">
      <h2 className="font-display text-sm sm:text-base gold-text font-semibold tracking-wide">Players</h2>
      <div className="player-list space-y-2">
        {state.players.map((p, i) => {
          const isCurrent = i === state.currentPlayerIndex && state.started && !p.bankrupt;
          const props = getPlayerProperties(state, p.id);
          return (
            <div
              key={p.id}
              className={`flex items-center gap-2 p-2 rounded-lg transition-all ${
                isCurrent ? 'bg-primary/10 border border-primary/30 animate-pulse-gold' :
                p.bankrupt ? 'opacity-40' : 'bg-secondary/50'
              }`}
            >
              <div className="w-4 h-4 rounded-full flex-shrink-0 border border-foreground/20" style={{ backgroundColor: p.color }} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  {p.isBot ? <Bot className="w-3 h-3 text-muted-foreground" /> : <User className="w-3 h-3 text-muted-foreground" />}
                  <span className="text-xs sm:text-sm font-medium truncate">{p.name}</span>
                  {p.inJail && <span className="sr-only">In jail</span>}{p.inJail && <Lock className="w-3 h-3 text-destructive" />}
                  {p.bankrupt && <span className="text-[0.6rem] text-destructive">BANKRUPT</span>}
                </div>
                <div className="flex items-center gap-2 text-[0.6rem] sm:text-xs text-muted-foreground">
                  <span className="text-primary font-semibold">${p.money.toLocaleString()}</span>
                  <span>{props.length} assets</span>{!p.connected && <span>Offline</span>}
                  {isCurrent && <span className="text-primary">◄ Turn</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
