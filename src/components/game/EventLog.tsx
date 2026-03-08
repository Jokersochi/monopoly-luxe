import { useGame } from '@/contexts/GameContext';
import { useEffect, useRef } from 'react';

export default function EventLog() {
  const { state } = useGame();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state?.log.length]);

  if (!state) return null;

  return (
    <div className="glass-panel p-3 sm:p-4">
      <h3 className="font-display text-sm sm:text-base gold-text font-semibold tracking-wide mb-2">Event Log</h3>
      <div className="max-h-40 sm:max-h-52 overflow-y-auto space-y-1 text-[0.65rem] sm:text-xs scrollbar-thin">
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
