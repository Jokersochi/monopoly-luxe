import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { GameState, TradeOffer } from '@/lib/types';
import { createGame, addPlayer } from '@/lib/gameEngine';
import { applyIntent, botStep, Intent } from '../../supabase/functions/_shared/actions';
import { supabase } from '@/integrations/supabase/client';

type Session = { token: string; roomId: string; playerId: string };
type Snapshot = { state: GameState; version: number; playerId: string };
interface GameContextType {
  state: GameState | null; playerId: string; busy: boolean; status: string; error: string; practice: boolean;
  createRoom: (name: string) => void; joinRoom: (name: string, code: string) => void; practiceRoom: (name: string) => void;
  reconnect: () => void; ready: () => void; addBot: () => void; start: () => void;
  roll: () => void; buy: () => void; skip: () => void; bid: (amount: number) => void; pass: () => void;
  build: (index: number) => void; mortgage: (index: number) => void; redeem: (index: number) => void;
  endTurn: () => void; payFine: () => void; resetGame: () => void;
  proposeTrade: (trade: TradeOffer) => void; acceptTrade: () => void; declineTrade: () => void; cancelTrade: () => void;
}
const GameContext = createContext<GameContextType | null>(null);
const storageKey = 'luxe-session-v1';
function loadSession(): Session | null {
  try { const s = JSON.parse(localStorage.getItem(storageKey) || 'null'); return s && /^[a-f0-9]{64}$/.test(s.token) && /^[A-F0-9]{8}$/.test(s.roomId) ? s : null; } catch { return null; }
}
function newToken() { return Array.from(crypto.getRandomValues(new Uint8Array(32))).map(b => b.toString(16).padStart(2, '0')).join(''); }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
export function GameProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [state, setState] = useState<GameState | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(session ? 'Reconnecting' : 'Online rooms');
  const [error, setError] = useState('');
  const [practice, setPractice] = useState(false);
  const version = useRef(0); const lock = useRef(false); const generation = useRef(0); const actionPending = useRef(false);
  const currentState = useRef(state); currentState.current = state;
  const playerId = session?.playerId || '';
  const receive = useCallback((data: Snapshot, token: string) => {
    if (!data?.state || !Number.isInteger(data.version)) throw new Error('Invalid game response');
    if (data.version < version.current) return;
    version.current = data.version; setState(data.state); setStatus('Connected'); setError('');
    const next = { token, roomId: data.state.roomId, playerId: data.playerId };
    setSession(prev => prev?.roomId === next.roomId && prev.playerId === next.playerId ? prev : next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { setError('Session storage unavailable; keep this tab open.'); }
  }, []);
  const request = useCallback(async (body: Record<string, unknown>) => {
    const { data, error: failure } = await supabase.functions.invoke('game-room', { body });
    if (failure) {
      let message = 'Game service unavailable. Please retry shortly.';
      if (failure.context instanceof Response) {
        try { const detail = await failure.context.json(); if (detail.error) message = detail.error; } catch { /* Preserve safe fallback. */ }
      }
      throw new Error(message);
    }
    return data as Snapshot;
  }, []);
  const connect = useCallback(async (operation: 'create' | 'join', name: string, roomId?: string) => {
    if (lock.current || !name.trim() || name.trim().length > 24) return;
    lock.current = true; setBusy(true); setError('');
    const epoch = ++generation.current; const token = newToken();
    try {
      const data = await request({ operation, name: name.trim(), token, ...(roomId ? { roomId: roomId.trim().toUpperCase() } : {}) });
      if (epoch !== generation.current) return;
      version.current = 0; setPractice(false); receive(data, token);
    } catch (e) { if (epoch === generation.current) { setError(e instanceof Error ? e.message : 'Connection failed'); setStatus('Disconnected'); } }
    finally { lock.current = false; setBusy(false); }
  }, [request, receive]);
  const refresh = useCallback(async () => {
    if (!session || practice || lock.current || actionPending.current) return;
    lock.current = true; const epoch = generation.current;
    try { const data = await request({ operation: 'snapshot', token: session.token, roomId: session.roomId }); if (epoch === generation.current) receive(data, session.token); }
    catch (e) { if (epoch === generation.current) { setStatus('Reconnecting'); setError(e instanceof Error ? e.message : 'Connection lost'); } }
    finally { lock.current = false; }
  }, [session, practice, receive, request]);
  useEffect(() => {
    if (!session || practice) return;
    let active = true; let timer: ReturnType<typeof setTimeout>;
    const tick = async () => { await refresh(); if (active) timer = setTimeout(tick, document.hidden ? 10000 : 2000); };
    void tick(); const online = () => void refresh(); window.addEventListener('online', online);
    return () => { active = false; clearTimeout(timer); window.removeEventListener('online', online); };
  }, [session, practice, refresh]);
  const send = useCallback(async (intent: Intent) => {
    if (!session || busy) return;
    if (practice) {
      try { const s = currentState.current; if (s) setState(applyIntent(s, session.playerId, intent)); setError(''); }
      catch (e) { setError(e instanceof Error ? e.message : 'Invalid action'); }
      return;
    }
    // An action outranks a background poll: wait out an in-flight snapshot instead of dropping the click.
    actionPending.current = true;
    for (let i = 0; i < 60 && lock.current; i++) await wait(50);
    if (lock.current) { actionPending.current = false; return; }
    lock.current = true; setBusy(true); const epoch = generation.current;
    try {
      const data = await request({ operation: 'action', token: session.token, roomId: session.roomId, version: version.current, intent });
      if (epoch === generation.current) receive(data, session.token);
    } catch (e) { if (epoch === generation.current) setError(e instanceof Error ? e.message : 'Action failed'); }
    finally { lock.current = false; setBusy(false); actionPending.current = false; }
    // Never replay an intent automatically after a conflict or uncertain response.
    void refresh();
  }, [session, busy, practice, request, receive, refresh]);
  useEffect(() => {
    if (!practice || !state) return;
    const timer = setTimeout(() => setState(prev => prev ? botStep(prev) : prev), 750);
    return () => clearTimeout(timer);
  }, [state, practice]);
  const practiceRoom = (name: string) => {
    if (lock.current) return;
    generation.current++; const id = crypto.randomUUID(); const roomId = 'PRACTICE';
    let s = createGame(roomId, name.trim().slice(0, 24) || 'Investor', id);
    s = addPlayer(s, 'Investor 1', crypto.randomUUID(), true);
    setSession({ token: newToken(), roomId, playerId: id }); setState(s); setPractice(true); setStatus('Local practice'); setError('');
  };
  const resetGame = () => {
    if (busy) return;
    generation.current++;
    if (session && !practice) void request({ operation: 'leave', roomId: session.roomId, token: session.token }).catch(() => undefined);
    setState(null); setSession(null); setPractice(false); setError(''); setStatus('Online rooms'); version.current = 0;
    localStorage.removeItem(storageKey);
  };
  return <GameContext.Provider value={{ state, playerId, busy, status, error, practice,
    createRoom: name => void connect('create', name), joinRoom: (name, code) => void connect('join', name, code), practiceRoom,
    reconnect: () => void refresh(), ready: () => void send({ type: 'ready' }), addBot: () => void send({ type: 'add-bot' }), start: () => void send({ type: 'start' }),
    roll: () => void send({ type: 'roll' }), buy: () => void send({ type: 'buy' }), skip: () => void send({ type: 'skip' }),
    bid: amount => void send({ type: 'bid', amount }), pass: () => void send({ type: 'pass' }), build: cellIndex => void send({ type: 'build', cellIndex }),
    mortgage: cellIndex => void send({ type: 'mortgage', cellIndex }), redeem: cellIndex => void send({ type: 'redeem', cellIndex }),
    endTurn: () => void send({ type: 'end' }), payFine: () => void send({ type: 'fine' }), resetGame,
    proposeTrade: trade => void send({ type: 'trade', trade }), acceptTrade: () => void send({ type: 'accept' }), declineTrade: () => void send({ type: 'decline' }), cancelTrade: () => void send({ type: 'cancel' }),
  }}>{children}</GameContext.Provider>;
}
export function useGame() { const ctx = useContext(GameContext); if (!ctx) throw new Error('useGame must be inside GameProvider'); return ctx; }
