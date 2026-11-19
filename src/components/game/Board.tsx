import { useGame } from '@/contexts/GameContext';
import { getGridPosition, CELL_COLORS, CELL_TYPE_COLORS } from '@/lib/boardData';
import { isOwnable } from '@/lib/types';
import { Crown, Landmark } from 'lucide-react';
export default function Board() {
  const { state } = useGame(); if (!state) return null;
  const currentPlayer = state.players[state.currentPlayerIndex];
  const assets = state.board.filter(isOwnable);
  const purchasedAssets = assets.filter(cell => cell.ownerId !== null).length;
  return <div className="board-scroll" tabIndex={0} aria-label="42-space board, scroll horizontally on small screens"><div className="board-table table-surface"><div className="board-grid">
    {state.board.map((cell, i) => {
      const pos = getGridPosition(i); const tokens = state.players.filter(p => p.position === i && !p.bankrupt);
      const owner = isOwnable(cell) ? state.players.find(p => p.id === cell.ownerId) : undefined;
      const price = isOwnable(cell) ? cell.price : cell.type === 'tax' ? cell.amount : null;
      return <div key={i} className="board-cell relative flex flex-col items-center justify-center rounded-sm p-0.5 text-center" style={{ gridColumn: pos.col + 1, gridRow: pos.row + 1, background: cell.type === 'property' ? CELL_COLORS[cell.color] : CELL_TYPE_COLORS[cell.type] }} title={`${i + 1}. ${cell.name}${owner ? ` · Owned by ${owner.name}` : ''}`}>
        {cell.type === 'property' && <div aria-hidden="true" className="absolute top-0 inset-x-0 h-1.5 rounded-t-sm" style={{ background: CELL_COLORS[cell.color] }} />}
        {owner && <div aria-hidden="true" className="absolute bottom-0 inset-x-0 h-1" style={{ background: owner.color }} />}
        <span className="board-cell-name font-semibold">{cell.name}</span>{price !== null && <span className="board-cell-price text-primary">${price.toLocaleString()}</span>}
        {cell.type === 'property' && cell.houses > 0 && <span className="text-[9px]">{cell.houses === 5 ? 'Hotel' : `${cell.houses} houses`}</span>}
        <div className="flex flex-wrap justify-center gap-0.5">{tokens.map(p => <span key={p.id} className={`board-token size-2.5 rounded-full border border-foreground/50 ${currentPlayer?.id === p.id && state.phase !== "ended" ? "active-token" : ""}`} style={{ background: p.color }} role="img" aria-label={p.name} />)}</div>
      </div>;
    })}
    <div className="bank-vault flex flex-col items-center justify-center gap-2 sm:gap-3 border border-primary/20 px-4 py-4 text-center" style={{ gridColumn: '2 / 13', gridRow: '2 / 10' }}>
      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.24em] text-primary/80"><Crown className="size-4" /> Monopoly Luxe</div>
      <div className="bank-emblem flex size-16 items-center justify-center rounded-full border border-primary/40 bg-background/80">
        <Landmark className="size-8 text-primary" aria-hidden="true" />
      </div>
      <div>
        <h1 className="font-display text-3xl gold-text">The Bank</h1>
        <p className="mt-2 text-xs uppercase tracking-[0.22em] text-muted-foreground">Global assets · private table</p>
      </div>
      <div className="bank-asset-count flex items-center gap-3 rounded-lg border border-primary/20 bg-background/50 px-5 py-2 text-sm">
        <span className="text-muted-foreground">Assets owned</span>
        <strong className="font-semibold text-foreground">{purchasedAssets} / {assets.length}</strong>
      </div>
      <div className="my-1 h-px w-36 bg-primary/30" aria-hidden="true" />
      <p className="font-display text-xl">{state.phase === 'ended' ? 'Table closed' : `${currentPlayer?.name ?? 'Player'}’s turn`}</p>
      <div className="flex gap-3" aria-label={`Dice ${state.dice[0]} and ${state.dice[1]}`}>{state.dice.map((d, i) => <span key={i} className="bank-die grid size-12 place-items-center rounded-md border border-primary/40 bg-background/60 font-display text-2xl text-primary">{d}</span>)}</div>
    </div>
  </div></div></div>;
}
