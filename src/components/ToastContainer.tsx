import React from 'react';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';

export type ToastKind = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  message: string;
  kind: ToastKind;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const STYLES: Record<ToastKind, { border: string; iconColor: string; dot: string; Icon: React.FC<{ className?: string }> }> = {
  info: {
    border: 'border-sky-400/35',
    iconColor: 'text-sky-400',
    dot: 'bg-sky-400',
    Icon: Info,
  },
  success: {
    border: 'border-emerald-400/35',
    iconColor: 'text-emerald-400',
    dot: 'bg-emerald-400',
    Icon: CheckCircle2,
  },
  warning: {
    border: 'border-amber-400/35',
    iconColor: 'text-amber-400',
    dot: 'bg-amber-400',
    Icon: AlertTriangle,
  },
  error: {
    border: 'border-rose-400/40',
    iconColor: 'text-rose-400',
    dot: 'bg-rose-400',
    Icon: XCircle,
  },
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-[92px] right-4 z-50 flex flex-col gap-2 max-w-xs"
    >
      {toasts.map((toast) => {
        const cfg = STYLES[toast.kind];
        const { Icon } = cfg;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border ${cfg.border} bg-[#0e131e]/95 px-3 py-2 text-xs text-slate-100 shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md`}
          >
            <Icon className={`h-3.5 w-3.5 shrink-0 ${cfg.iconColor}`} />
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
