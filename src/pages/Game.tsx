import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '@/contexts/GameContext';
import Board from '@/components/game/Board';
import PlayerPanel from '@/components/game/PlayerPanel';
import ActionPanel from '@/components/game/ActionPanel';
import EventLog from '@/components/game/EventLog';
import TradePanel from '@/components/game/TradePanel';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Crown, RefreshCw } from 'lucide-react';
export default function Game() {
  const { state, resetGame, busy, status, error, practice, reconnect } = useGame(); const navigate = useNavigate();
  useEffect(() => { if (state && !state.started) navigate('/'); }, [state, navigate]);
  if (!state) return <main className="min-h-dvh grid place-items-center p-6"><div className="space-y-4"><h1 className="font-display text-3xl">Reconnect to your table</h1><p role="status">{error || status}</p><Button onClick={reconnect}><RefreshCw />Retry</Button><Button variant="ghost" onClick={() => navigate('/')}>Lobby</Button></div></main>;
  return <div className="min-h-dvh"><header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-border"><Button variant="ghost" onClick={() => { resetGame(); navigate('/'); }} disabled={busy}><ArrowLeft />Lobby</Button><span className="font-display text-lg flex gap-2 items-center"><Crown className="text-primary size-5" />Monopoly Luxe</span><span className="text-sm text-muted-foreground" role="status">{practice ? 'Local practice' : `${state.roomId} · ${status}`}</span></header>{error && <div role="alert" className="px-5 py-3 border-b border-destructive text-sm flex gap-3 items-center flex-wrap">{error}<Button variant="secondary" onClick={reconnect} disabled={busy}><RefreshCw />Retry</Button></div>}<main className="game-layout p-3 lg:p-5"><aside className="player-region" aria-label="Investors"><PlayerPanel /></aside><section className="min-w-0" aria-label="Game board"><Board /></section><aside className="space-y-4 min-w-0" aria-label="Game actions"><ActionPanel /><TradePanel /><EventLog /></aside></main></div>;
}
