import { useGame } from '@/contexts/GameContext';
import { getGridPosition, CELL_COLORS, CELL_TYPE_COLORS } from '@/lib/boardData';
import { isOwnable } from '@/lib/types';
import { Crown } from 'lucide-react';
export default function Board() {
  const { state } = useGame(); if (!state) return null;
  return <div className="board-scroll" tabIndex={0} aria-label="42-space board, scroll horizontally on small screens"><div className="board-table table-surface"><div className="board-grid">
    {state.board.map((cell, i) => {
      const pos = getGridPosition(i); const tokens = state.players.filter(p => p.position === i && !p.bankrupt);
      const owner = isOwnable(cell) ? state.players.find(p => p.id === cell.ownerId) : undefined;
      const price = isOwnable(cell) ? cell.price : cell.type === 'tax' ? cell.amount : null;
      return <div key={i} className="board-cell relative flex flex-col items-center justify-center rounded-sm p-0.5 text-center" style={{ gridColumn: pos.col + 1, gridRow: pos.row + 1, background: cell.type === 'property' ? CELL_COLORS[cell.color] : CELL_TYPE_COLORS[cell.type] }} title={`${i + 1}. ${cell.name}${owner ? ` · Owned by ${owner.name}` : ''}${isOwnable(cell) && cell.mortgaged ? ' · Mortgaged' : ''}`}>
        {owner && <div className="absolute top-0 inset-x-0 h-1" style={{ background: owner.color }} />}
        <span className="board-cell-name font-semibold">{cell.name}</span>{price !== null && <span className="board-cell-price text-primary">${price}</span>}
        {isOwnable(cell) && cell.mortgaged && <span className="text-[9px] font-semibold" aria-label="Mortgaged property">Mortgaged</span>}
        {cell.type === 'property' && cell.houses > 0 && <span className="text-[9px]">{cell.houses === 5 ? 'Hotel' : `${cell.houses} houses`}</span>}
        <div className="flex flex-wrap justify-center gap-0.5">{tokens.map(p => <span key={p.id} className="size-2.5 rounded-full border border-foreground/50" style={{ background: p.color }} role="img" aria-label={p.name} />)}</div>
      </div>;
    })}
    <div className="flex flex-col items-center justify-center bg-background/90 border border-primary/20" style={{ gridColumn: '2 / 13', gridRow: '2 / 10' }}><Crown className="size-12 text-primary mb-4" /><h1 className="font-display text-4xl gold-text">Monopoly Luxe</h1><p className="text-muted-foreground text-sm mt-2">GLOBAL ASSETS</p><div className="my-6 w-24 h-px bg-primary/30" /><p className="font-display text-xl">{state.phase === 'ended' ? 'Table closed' : `${state.players[state.currentPlayerIndex]?.name}’s turn`}</p><div className="flex gap-3 mt-5" aria-label={`Dice ${state.dice[0]} and ${state.dice[1]}`}>{state.dice.map((d,i) => <span key={i} className="size-12 grid place-items-center border border-primary/40 rounded-md font-display text-2xl text-primary">{d}</span>)}</div></div>
  </div></div></div>;
}
