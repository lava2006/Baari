import { useState } from 'react';
import type { DisplayTokenState } from '@shared/types';
import { mockScenario } from '../api/mockClient';

interface ScenarioPanelProps {
  tokenId?: string;
  queueId?: string;
  onTrigger?: () => void;
}

const STATES: DisplayTokenState[] = [
  'waiting',
  'get_ready',
  'your_turn',
  'served',
  'missed',
  'paused',
  'closed',
];

/**
 * Dev-only floating Scenario Panel shown ONLY when `?demo=1` is in the URL
 * and VITE_API_MODE=mock. Lazy-loaded so it adds 0 bytes in normal loads.
 */
export default function ScenarioPanel({ tokenId = 'tok-demo-47', queueId = 'demo', onTrigger }: ScenarioPanelProps) {
  const [open, setOpen] = useState(false);
  const [flags, setFlags] = useState(() => mockScenario.getFlags());

  const refresh = () => {
    setFlags(mockScenario.getFlags());
    onTrigger?.();
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="no-print fixed right-3 bottom-24 z-50 min-h-[48px] rounded-[var(--radius-pill)] border-2 border-[#F59E0B] bg-[#0B1020] px-4 text-xs font-bold text-[#FDE68A] shadow-lg"
      >
        Demo Panel
      </button>
    );
  }

  return (
    <aside
      aria-label="Demo scenario panel"
      className="no-print fixed right-3 bottom-20 z-50 w-[280px] space-y-2.5 rounded-[var(--radius-lg)] border border-accent bg-[#0B1020] p-3.5 text-xs text-[#F5F2EB] shadow-2xl"
    >
      <div className="flex items-center justify-between">
        <strong className="text-amber-300">Scenario Panel (?demo=1)</strong>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="min-h-[32px] rounded px-2 font-bold text-[#F5F2EB] underline"
        >
          Hide
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {STATES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              mockScenario.jumpTokenState(tokenId, s);
              refresh();
            }}
            className="rounded border border-[#314066] bg-[#141C33] px-2 py-1.5 font-semibold hover:border-amber-400"
          >
            {s}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-1.5 pt-1">
        <button
          type="button"
          onClick={() => {
            mockScenario.fastForward(queueId, 3);
            refresh();
          }}
          className="rounded bg-amber-500 px-2 py-1.5 font-bold text-[#0B1020]"
        >
          +3 Serving
        </button>
        <button
          type="button"
          onClick={() => {
            mockScenario.toggleColdNight(queueId);
            refresh();
          }}
          className="rounded border border-[#314066] bg-[#141C33] px-2 py-1.5 font-semibold"
        >
          Cold night
        </button>
        <button
          type="button"
          onClick={() => {
            mockScenario.toggleOffline();
            refresh();
          }}
          className={[
            'rounded border px-2 py-1.5 font-semibold',
            flags.offline ? 'border-red-400 bg-red-900/60' : 'border-[#314066] bg-[#141C33]',
          ].join(' ')}
        >
          Offline: {flags.offline ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => {
            mockScenario.toggleStale();
            refresh();
          }}
          className={[
            'rounded border px-2 py-1.5 font-semibold',
            flags.staleServing ? 'border-amber-400 bg-amber-900/50' : 'border-[#314066] bg-[#141C33]',
          ].join(' ')}
        >
          Stale: {flags.staleServing ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => {
            mockScenario.armConflictOnce();
            refresh();
          }}
          className="rounded border border-[#314066] bg-[#141C33] px-2 py-1.5 font-semibold"
        >
          409 Conflict
        </button>
        <button
          type="button"
          onClick={() => {
            mockScenario.resetDemo();
            refresh();
          }}
          className="rounded border border-red-400/50 bg-[#2C1418] px-2 py-1.5 font-semibold text-red-200"
        >
          Reset demo
        </button>
      </div>
    </aside>
  );
}
