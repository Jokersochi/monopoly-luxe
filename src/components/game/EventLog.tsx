import { useGame } from '@/contexts/GameContext';
import { useEffect, useRef } from 'react';

export default function EventLog() {
  const { state } = useGame();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = bottomRef.current?.parentElement;
    if (el) el.scrollTop = el.scrollHeight;
  }, [state?.log.length]);

  if (!state) return null;

  return (
    <div className="glass-panel p-3 sm:p-4">
      <h2 className="font-display text-sm sm:text-base gold-text font-semibold tracking-wide mb-2">Event Log</h2>
      <div role="log" aria-live="polite" aria-label="Game events" className="max-h-40 sm:max-h-52 overflow-y-auto space-y-1 text-[0.65rem] sm:text-xs scrollbar-thin">
        {state.log.map((entry, i) => (
          <div key={i} className="text-muted-foreground animate-fade-in py-0.5 border-b border-border/20 last:border-0">
            {entry}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
