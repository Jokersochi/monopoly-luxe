import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '@/contexts/GameContext';
import { Crown, Plus, Play, Bot, User } from 'lucide-react';

export default function Lobby() {
  const [name, setName] = useState('');
  const { state, createRoom, addBot, start } = useGame();
  const navigate = useNavigate();

  const handleCreate = () => {
    if (!name.trim()) return;
    createRoom(name.trim());
  };

  const handleStart = () => {
    start();
    navigate('/game');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6 animate-fade-in">
        {/* Logo */}
        <div className="text-center space-y-2">
          <Crown className="w-12 h-12 text-primary mx-auto" />
          <h1 className="text-4xl font-display font-bold gold-text tracking-wider">MONOPOLY</h1>
          <h2 className="text-xl font-display text-primary/60 tracking-[0.4em]">LUXE</h2>
          <p className="text-sm text-muted-foreground mt-2">Premium multiplayer board game</p>
        </div>

        {!state ? (
          /* Create room */
          <div className="glass-panel p-6 space-y-4">
            <h3 className="font-display text-lg gold-text font-semibold">Create Game</h3>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreate()}
              placeholder="Your name..."
              className="w-full bg-muted border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 transition"
              maxLength={20}
            />
            <button onClick={handleCreate} className="btn-gold w-full flex items-center justify-center gap-2" disabled={!name.trim()}>
              <Plus className="w-4 h-4" /> Create Room
            </button>
          </div>
        ) : (
          /* Room lobby */
          <div className="glass-panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg gold-text font-semibold">Room: {state.roomId}</h3>
              <span className="text-xs text-muted-foreground">{state.players.length}/6 players</span>
            </div>

            <div className="space-y-2">
              {state.players.map(p => (
                <div key={p.id} className="flex items-center gap-2 bg-secondary/50 rounded-lg p-2">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: p.color }} />
                  {p.isBot ? <Bot className="w-3 h-3 text-muted-foreground" /> : <User className="w-3 h-3 text-muted-foreground" />}
                  <span className="text-sm font-medium">{p.name}</span>
                  {p.isBot && <span className="text-[0.6rem] text-muted-foreground ml-auto">AI</span>}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              {state.players.length < 6 && (
                <button onClick={addBot} className="btn-glass flex-1 flex items-center justify-center gap-2 text-sm">
                  <Bot className="w-4 h-4" /> Add Bot
                </button>
              )}
              {state.players.length >= 2 && (
                <button onClick={handleStart} className="btn-gold flex-1 flex items-center justify-center gap-2 text-sm">
                  <Play className="w-4 h-4" /> Start Game
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
