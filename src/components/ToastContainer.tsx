import React, { useEffect, useRef, useState } from 'react';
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

const STYLES: Record<
  ToastKind,
  {
    border: string;
    iconColor: string;
    Icon: React.FC<{ className?: string; 'aria-hidden'?: boolean }>;
  }
> = {
  info: {
    border: 'border-sky-400/35',
    iconColor: 'text-sky-400',
    Icon: Info,
  },
  success: {
    border: 'border-emerald-400/35',
    iconColor: 'text-emerald-400',
    Icon: CheckCircle2,
  },
  warning: {
    border: 'border-amber-400/35',
    iconColor: 'text-amber-400',
    Icon: AlertTriangle,
  },
  error: {
    border: 'border-rose-400/40',
    iconColor: 'text-rose-400',
    Icon: XCircle,
  },
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  const popoverRef = useRef<HTMLDivElement>(null);
  const dismissRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const announcedIdsRef = useRef<Set<string>>(new Set());
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const supportsPopover =
    typeof HTMLElement !== 'undefined' &&
    Object.hasOwn(HTMLElement.prototype, 'popover');

  // Toggle native top-layer popover="manual" cleanly as toasts appear or clear
  useEffect(() => {
    const el = popoverRef.current;
    if (!el || !supportsPopover) return;
    try {
      if (toasts.length > 0) {
        if (!el.matches(':popover-open')) {
          el.showPopover();
        }
      } else if (el.matches(':popover-open')) {
        el.hidePopover();
      }
    } catch {
      // Ignore transient DOM states during unmount
    }
  }, [toasts.length, supportsPopover]);

  // Announce each newly added toast via document.ariaNotify() when available,
  // maintaining a pre-populated aria-live="polite" live region fallback otherwise
  useEffect(() => {
    if (toasts.length === 0) {
      setLiveAnnouncement('');
      return;
    }

    const activeIds = new Set(toasts.map((t) => t.id));
    for (const prevId of announcedIdsRef.current) {
      if (!activeIds.has(prevId)) {
        announcedIdsRef.current.delete(prevId);
      }
    }

    const docWithNotify =
      typeof document !== 'undefined'
        ? (document as Document & { ariaNotify?: (msg: string) => void })
        : null;

    let latestFallbackMsg: string | null = null;
    for (const toast of toasts) {
      if (announcedIdsRef.current.has(toast.id)) continue;
      announcedIdsRef.current.add(toast.id);
      if (typeof docWithNotify?.ariaNotify === 'function') {
        docWithNotify.ariaNotify(toast.message);
      } else {
        latestFallbackMsg = toast.message;
      }
    }

    if (latestFallbackMsg !== null) {
      setLiveAnnouncement((prev) =>
        prev === latestFallbackMsg ? `${latestFallbackMsg}\u200B` : latestFallbackMsg,
      );
    }
  }, [toasts]);

  const handleDismiss = (id: string, index: number) => {
    const isFocusedInside =
      typeof document !== 'undefined' &&
      document.activeElement === dismissRefs.current.get(id);

    if (isFocusedInside) {
      const nextToast = toasts[index + 1] ?? toasts[index - 1];
      if (nextToast) {
        dismissRefs.current.get(nextToast.id)?.focus();
      }
    }

    onDismiss(id);
  };

  const renderToastItems = () =>
    toasts.map((toast, idx) => {
      const cfg = STYLES[toast.kind];
      const { Icon } = cfg;
      return (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border ${cfg.border} bg-[#0e131e]/95 px-3 py-2 text-xs text-slate-100 shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md max-w-[min(360px,calc(100vw-2rem))] break-words`}
        >
          <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${cfg.iconColor}`} aria-hidden />
          <span className="flex-1 min-w-0 leading-snug break-words">{toast.message}</span>
          <button
            ref={(el) => {
              if (el) {
                dismissRefs.current.set(toast.id, el);
              } else {
                dismissRefs.current.delete(toast.id);
              }
            }}
            type="button"
            onClick={() => handleDismiss(toast.id, idx)}
            aria-label="Dismiss notification"
            className="shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      );
    });

  return (
    <div role="region" aria-label="Notifications">
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {supportsPopover ? (
        <div
          ref={popoverRef}
          {...({ popover: 'manual' } as Record<string, string>)}
          className="mwg-toast-region"
        >
          {renderToastItems()}
        </div>
      ) : (
        <div
          className={
            toasts.length > 0
              ? 'pointer-events-none fixed bottom-[5.25rem] right-4 z-50 flex flex-col gap-2'
              : 'hidden'
          }
        >
          {renderToastItems()}
        </div>
      )}
    </div>
  );
};
