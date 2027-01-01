import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { corsHeaders } from 'npm:@supabase/supabase-js@2.119.0/cors';
import { z } from 'npm:zod@4.6.7';
import { createGame, addPlayer } from '../_shared/gameEngine.ts';
import { applyIntent, botStep } from '../_shared/actions.ts';
import type { GameState } from '../_shared/types.ts';

const money = z.number().int().min(0).max(1000000);
const indices = z.array(z.number().int().min(0).max(41)).max(24);
const tradeSchema = z.object({ fromPlayerId: z.string().uuid(), toPlayerId: z.string().uuid(), offerProperties: indices, requestProperties: indices, offerMoney: money, requestMoney: money }).strict();
const schema = z.object({
  operation: z.enum(['create', 'join', 'snapshot', 'action', 'leave']),
  token: z.string().regex(/^[a-f0-9]{64}$/),
  roomId: z.string().regex(/^[A-F0-9]{8}$/).optional(),
  name: z.string().trim().min(1).max(24).optional(),
  version: z.number().int().min(0).optional(),
  intent: z.object({ type: z.enum(['ready', 'add-bot', 'start', 'roll', 'buy', 'skip', 'bid', 'pass', 'end', 'fine', 'build', 'mortgage', 'redeem', 'trade', 'accept', 'decline', 'cancel']), amount: money.optional(), cellIndex: z.number().int().min(0).max(41).optional(), trade: tradeSchema.optional() }).strict().optional(),
}).strict();
type Member = { hash: string; seen: number };
type Room = { id: string; state: GameState; version: number; members: Record<string, Member>; last_action_at: string; expires_at: string };
const digest = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(b => b.toString(16).padStart(2, '0')).join('');
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  try {
    if (Number(req.headers.get('content-length') || 0) > 8192) return reply({ error: 'Request too large' }, 413);
    const text = await req.text();
    if (text.length > 8192) return reply({ error: 'Request too large' }, 413);
    const parsed = schema.safeParse(JSON.parse(text));
    if (!parsed.success) return reply({ error: 'Invalid request' }, 400);
    const b = parsed.data;
    const url = Deno.env.get('SUPABASE_URL'); const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return reply({ error: 'Game service unavailable' }, 503);
    const db = createClient(url, key, { auth: { persistSession: false } });
    const hash = await digest(b.token);
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const { data: allowed, error: limitError } = await db.rpc('luxe_allow_request', { p_key: await digest(`ip:${ip}`), p_limit: 240 });
    if (limitError) return reply({ error: 'Game service unavailable' }, 503);
    if (!allowed) return reply({ error: 'Too many requests; try again shortly' }, 429);
    if (b.operation === 'create') {
      if (!b.name) return reply({ error: 'Name required' }, 400);
      const { data: creationAllowed } = await db.rpc('luxe_allow_request', { p_key: await digest(`create:${ip}`), p_limit: 5 });
      if (!creationAllowed) return reply({ error: 'Room creation limit reached' }, 429);
      const id = crypto.randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase();
      const playerId = crypto.randomUUID();
      let state = createGame(id, b.name, playerId);
      state = addPlayer(state, 'Investor 1', crypto.randomUUID(), true);
      const { error } = await db.from('luxe_rooms').insert({ id, state, members: { [playerId]: { hash, seen: Date.now() } } });
      if (error) return reply({ error: 'Unable to create room' }, 503);
      return reply({ state, version: 0, playerId });
    }
    if (!b.roomId) return reply({ error: 'Room code required' }, 400);
    const { data, error } = await db.from('luxe_rooms').select('*').eq('id', b.roomId).maybeSingle();
    if (error) return reply({ error: 'Game service unavailable' }, 503);
    if (!data || Date.parse(data.expires_at) <= Date.now()) return reply({ error: 'Room not found or expired' }, 404);
    const room = data as Room;
    let playerId = Object.keys(room.members).find(id => room.members[id].hash === hash);
    let state = room.state; const members = structuredClone(room.members);
    if (b.operation === 'join' && !playerId) {
      if (!b.name || state.started || state.players.length >= 6) return reply({ error: 'Room is full or already started' }, 409);
      playerId = crypto.randomUUID();
      members[playerId] = { hash, seen: Date.now() };
      state = addPlayer(state, b.name, playerId, false);
    }
    if (!playerId) return reply({ error: 'Room access denied' }, 403);
    members[playerId].seen = Date.now();
    if (b.operation === 'action') {
      if (b.version !== room.version) return reply({ error: 'Room changed; refresh and retry' }, 409);
      if (!b.intent) return reply({ error: 'Action required' }, 400);
      state = applyIntent(state, playerId, b.intent);
    }
    if (b.operation === 'leave') {
      members[playerId].seen = 0;
      // Waiting seats may leave; started players retain their identity for reconnect.
      if (!state.started) {
        state = { ...state, players: state.players.filter(p => p.id !== playerId) };
        delete members[playerId];
        state.hostId = state.players.find(p => !p.isBot)?.id || '';
      }
    }
    state = { ...state, players: state.players.map(p => ({ ...p, connected: p.isBot || (members[p.id]?.seen || 0) > Date.now() - 30000 })) };
    if (!state.players.find(p => p.id === state.hostId)?.connected) {
      state.hostId = state.players.find(p => !p.isBot && p.connected)?.id || state.hostId;
    }
    let actionTime = room.last_action_at;
    // A single bounded bot action per heartbeat, protected by the same version CAS.
    if (b.operation === 'snapshot' && Date.now() - Date.parse(actionTime) > 900) {
      const next = botStep(state);
      if (next !== state) { state = next; actionTime = new Date().toISOString(); }
    }
    if (b.operation === 'action') actionTime = new Date().toISOString();
    state.log = state.log.slice(-100);
    const { data: saved, error: saveError } = await db.from('luxe_rooms').update({ state, members, version: room.version + 1, last_action_at: actionTime }).eq('id', room.id).eq('version', room.version).select('version').maybeSingle();
    if (saveError) return reply({ error: 'Unable to save game' }, 503);
    if (!saved) return reply({ error: 'Room changed; refresh and retry' }, 409);
    return reply({ state, version: saved.version, playerId });
  } catch (e) {
    return reply({ error: e instanceof SyntaxError ? 'Invalid request' : e instanceof Error && e.message.startsWith('Action not allowed') ? e.message : 'Request could not be completed' }, 400);
  }
});
