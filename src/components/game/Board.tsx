import { useGame } from '@/contexts/GameContext';
import { getGridPosition, CELL_COLORS, CELL_TYPE_COLORS } from '@/lib/boardData';
import { BoardCell } from '@/lib/types';
import { Crown } from 'lucide-react';

function getCellBg(cell: BoardCell): string {
  if (cell.type === 'property') return CELL_COLORS[cell.color] || 'hsl(225, 15%, 15%)';
  return CELL_TYPE_COLORS[cell.type] || 'hsl(225, 15%, 15%)';
}

function getCellPrice(cell: BoardCell): number | null {
  if (cell.type === 'property' || cell.type === 'railroad' || cell.type === 'utility') return cell.price;
  if (cell.type === 'tax') return cell.amount;
  return null;
}

function getHousesDisplay(cell: BoardCell): string {
  if (cell.type !== 'property' || cell.houses === 0) return '';
  if (cell.houses === 5) return '🏨';
  return '🏠'.repeat(cell.houses);
}

export default function Board() {
  const { state } = useGame();
  if (!state) return null;

  const { board, players } = state;

  return (
    <div className="w-full max-w-[800px] mx-auto aspect-[13/10] relative">
      <div
        className="w-full h-full grid gap-[2px]"
        style={{ gridTemplateColumns: 'repeat(13, 1fr)', gridTemplateRows: 'repeat(10, 1fr)' }}
      >
        {/* Board cells */}
        {board.map((cell, i) => {
          const pos = getGridPosition(i);
          const playersHere = players.filter(p => p.position === i && !p.bankrupt);
          const price = getCellPrice(cell);
          const houses = getHousesDisplay(cell);
          const ownerColor = (cell.type === 'property' || cell.type === 'railroad' || cell.type === 'utility') && cell.ownerId
            ? players.find(p => p.id === cell.ownerId)?.color
            : null;

          return (
            <div
              key={i}
              className="relative flex flex-col items-center justify-center overflow-hidden rounded-sm cell-glow cursor-default select-none"
              style={{
                gridColumn: pos.col + 1,
                gridRow: pos.row + 1,
                backgroundColor: getCellBg(cell),
              }}
            >
              {/* Owner indicator */}
              {ownerColor && (
                <div className="absolute top-0 left-0 right-0 h-[3px]" style={{ backgroundColor: ownerColor }} />
              )}

              {/* Cell name */}
              <span className="text-[0.4rem] sm:text-[0.5rem] lg:text-[0.55rem] font-semibold text-foreground/90 text-center leading-tight px-0.5 truncate w-full">
                {cell.name}
              </span>

              {/* Price / Tax */}
              {price !== null && (
                <span className="text-[0.35rem] sm:text-[0.4rem] text-primary/80 font-medium">
                  ${price}
                </span>
              )}

              {/* Houses */}
              {houses && (
                <span className="text-[0.4rem] leading-none">{houses}</span>
              )}

              {/* Player tokens */}
              {playersHere.length > 0 && (
                <div className="flex gap-[1px] mt-[1px] flex-wrap justify-center">
                  {playersHere.map(p => (
                    <div
                      key={p.id}
                      className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border border-foreground/30 animate-token-bounce"
                      style={{ backgroundColor: p.color }}
                      title={p.name}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* Center branding */}
        <div
          className="flex flex-col items-center justify-center glass-panel border-primary/20"
          style={{ gridColumn: '2 / 13', gridRow: '2 / 10' }}
        >
          <Crown className="w-8 h-8 sm:w-12 sm:h-12 text-primary mb-2" />
          <h1 className="text-xl sm:text-3xl lg:text-4xl font-display font-bold gold-text tracking-wider">
            MONOPOLY
          </h1>
          <h2 className="text-sm sm:text-lg lg:text-xl font-display text-primary/60 tracking-[0.3em]">
            LUXE
          </h2>
          <div className="mt-3 text-[0.6rem] sm:text-xs text-muted-foreground">
            Room: {state.roomId}
          </div>
          {state.phase !== 'ended' && state.started && (
            <div className="mt-1 text-[0.6rem] sm:text-xs text-primary/70">
              🎲 {state.dice[0]} + {state.dice[1]} = {state.dice[0] + state.dice[1]}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
