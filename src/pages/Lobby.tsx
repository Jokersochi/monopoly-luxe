import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '@/contexts/GameContext';
import { Crown, Plus, Play, Bot, LogIn, Check, RefreshCw, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function Lobby() {
  const [name, setName] = useState(''); const [code, setCode] = useState('');
  const { state, playerId, createRoom, joinRoom, practiceRoom, addBot, ready, start, resetGame, busy, status, error, practice, reconnect } = useGame();
  const navigate = useNavigate();
  useEffect(() => { if (state?.started) navigate('/game'); }, [state?.started, navigate]);
  const host = state?.hostId === playerId;
  return <main className="min-h-dvh max-w-7xl mx-auto px-6 py-12 lg:py-24">
    <header className="flex items-center gap-3 mb-14"><Crown className="text-primary size-8" /><span className="font-display text-xl">Monopoly Luxe</span><span className="ml-auto text-xs text-muted-foreground" role="status">{status}</span></header>
    <div className="grid lg:grid-cols-[1.1fr_1fr] gap-12 items-start">
      <section className="space-y-6"><p className="text-primary text-sm">GLOBAL ASSETS · PRIVATE TABLES</p><h1 className="font-display text-5xl lg:text-6xl leading-tight">Monopoly<br /><span className="gold-text">Luxe</span></h1><div className="h-px bg-border max-w-sm" /><div className="flex flex-wrap gap-6 text-sm text-muted-foreground"><span>2–6 investors</span><span>42 assets & spaces</span><span>Private rooms</span></div><div className="table-surface mt-10 p-8 flex items-center gap-6"><Crown className="size-16 text-primary" /><div><p className="font-display text-2xl">Global Assets</p><p className="text-sm text-muted-foreground mt-1">Ford · Visa · Microsoft · Apple</p></div></div></section>
      <section className="border-t border-primary/40 pt-6 space-y-5" aria-label="Game lobby">
        {error && <div role="alert" className="border border-destructive/40 p-3 rounded-md text-sm space-y-2"><p>{error}</p>{!practice && <Button variant="secondary" onClick={reconnect}><RefreshCw /> Retry connection</Button>}</div>}
        {!state ? <><h2 className="font-display text-2xl">Take your seat</h2><label htmlFor="investor-name" className="block text-sm">Investor name</label><Input id="investor-name" value={name} maxLength={24} onChange={e => setName(e.target.value)} placeholder="Your name" autoComplete="nickname" /><Button className="w-full min-h-12" disabled={busy || !name.trim()} onClick={() => createRoom(name)}><Plus />{busy ? 'Connecting…' : 'Create Room'}</Button><div className="border-t border-border pt-4 space-y-3"><label htmlFor="room-code" className="block text-sm">Room code</label><Input id="room-code" value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-F0-9]/g, ''))} maxLength={8} placeholder="8-character code" /><Button variant="secondary" className="w-full" disabled={busy || !name.trim() || code.length !== 8} onClick={() => joinRoom(name, code)}><LogIn />Join Room</Button></div><Button variant="ghost" className="w-full" disabled={busy} onClick={() => practiceRoom(name)}><Bot />Local practice</Button></> : <><div className="flex justify-between flex-wrap gap-2"><h2 className="font-display text-2xl">{practice ? 'Practice table' : `Room ${state.roomId}`}</h2><span className="text-muted-foreground">{state.players.length}/6</span></div><ul className="space-y-2">{state.players.map(p => <li key={p.id} className="flex items-center gap-3 border-b border-border py-3"><span className="size-3 rounded-full shrink-0" style={{ background: p.color }} /><span className="min-w-0 break-words">{p.name}{p.id === state.hostId && ' · Host'}</span><span className="ml-auto text-xs text-muted-foreground">{p.isBot ? 'AI · Ready' : !p.connected ? 'Offline' : p.ready ? 'Ready' : 'Not ready'}</span></li>)}</ul><div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={ready} disabled={busy}><Check />{state.players.find(p => p.id === playerId)?.ready ? 'Not ready' : 'Ready'}</Button>{host && <><Button variant="secondary" onClick={addBot} disabled={busy || state.players.length >= 6}><Bot />Add Bot</Button><Button onClick={start} disabled={busy || state.players.length < 2 || state.players.some(p => !p.ready || !p.connected)}><Play />Start Game</Button></>}</div><Button variant="ghost" onClick={resetGame} disabled={busy}><ArrowLeft />Leave table</Button>{practice && <p className="text-sm text-muted-foreground">Local practice · not shared or saved online</p>}</>}
      </section>
    </div>
  </main>;
}
