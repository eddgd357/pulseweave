import React, { useId } from 'react';
import { Keyboard, X } from 'lucide-react';
import { ModalDialog } from '@/components/ModalDialog';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShortcutGroup {
  title: string;
  items: Array<{ keys: string[]; action: string }>;
}

const GROUPS: ShortcutGroup[] = [
  {
    title: 'Transport & Studio Views',
    items: [
      { keys: ['Space'], action: 'Play / Stop transport' },
      { keys: ['1 – 5'], action: 'Sequencer / Arrange / Synth / Mixer / 3D Stage' },
      { keys: ['C'], action: 'Toggle Diatonic Chord Pad dock' },
      { keys: ['?'], action: 'Toggle shortcuts panel' },
      { keys: ['Esc'], action: 'Close active dialog' },
    ],
  },
  {
    title: 'History & Project',
    items: [
      { keys: ['Ctrl', 'Z'], action: 'Undo last edit' },
      { keys: ['Ctrl', 'Shift', 'Z'], action: 'Redo edit (also Ctrl+Y)' },
      { keys: ['Ctrl', 'E'], action: 'Open Export Studio' },
    ],
  },
  {
    title: 'Live Synth & Chord Pads',
    items: [
      { keys: ['A – K'], action: 'Play white keys (C to C+1)' },
      { keys: ['W E T Y U'], action: 'Play black keys (sharps / flats)' },
      { keys: ['Z / X'], action: 'Octave down / Octave up' },
      { keys: ['Hold Pad'], action: 'Audition live diatonic chord or Stamp to track' },
    ],
  },
  {
    title: 'Sequencer & Hardware Knobs',
    items: [
      { keys: ['Click'], action: 'Toggle piano note, drum pad, or stem matrix' },
      { keys: ['Drag Edge'], action: 'Resize note duration in Piano Roll' },
      { keys: ['Shift', 'Click'], action: 'Accent drum pad velocity (100%)' },
      { keys: ['Drag', 'Shift'], action: 'Fine-tune rotary knob or slider' },
      { keys: ['Double-Click'], action: 'Reset rotary knob to default' },
    ],
  },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  const titleId = useId();

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy={titleId}
      maxWidth="42rem"
      className="rounded-xl border border-slate-700/70 bg-[#0d111a] shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-slate-800/90 bg-[#111622] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-500/15 border border-sky-400/30 text-sky-400">
            <Keyboard className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h1 id={titleId} className="text-sm font-semibold tracking-wide text-slate-100">
              Keyboard Shortcuts
            </h1>
            <p className="text-[11px] text-slate-400">Hardware studio hotkeys &amp; precision modifiers</p>
          </div>
        </div>
        <button
          type="button"
          autoFocus
          ref={(el) => {
            if (el) el.autofocus = true;
          }}
          onClick={onClose}
          aria-label="Close keyboard shortcuts"
          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 max-h-[75vh] overflow-y-auto">
        {GROUPS.map((group) => (
          <div
            key={group.title}
            className="rounded-lg border border-slate-800/80 bg-[#090c13] p-3.5"
          >
            <h2 className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-400/90">
              {group.title}
            </h2>
            <ul className="space-y-2">
              {group.items.map((item) => (
                <li key={item.action} className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-300">{item.action}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    {item.keys.map((k) => (
                      <kbd
                        key={k}
                        className="rounded border border-slate-700 bg-[#151b28] px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-200 shadow-[inset_0_-1px_0_rgba(0,0,0,0.4)]"
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-slate-800/90 bg-[#0a0e16] px-5 py-2.5 text-[11px] text-slate-500">
        <span>Tip: Press keys on your keyboard anytime to audition the selected synth voice.</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-slate-700 bg-[#151b28] px-3 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:text-sky-300 cursor-pointer"
        >
          Done
        </button>
      </div>
    </ModalDialog>
  );
};
