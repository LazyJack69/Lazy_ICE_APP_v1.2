import React from 'react';
import { useEngine } from '../engine/EngineProvider';
import { AlertIcon, CheckIcon, CloseIcon } from './icons';

export const ToastContainer: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { toasts, dismissToast } = useEngine();

  if (toasts.length === 0) return null;

  return (
    <div
      className={`pointer-events-none flex flex-col items-center gap-2 ${className}`}
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isError = toast.kind === 'error';
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex max-w-[380px] items-start gap-2.5 rounded-[16px] border px-3.5 py-2.5 text-[12.5px] shadow-[0_14px_38px_rgba(0,0,0,0.55)] backdrop-blur-xl animate-[fadeSlideIn_260ms_ease-out]"
            style={{
              backgroundColor: 'rgba(20, 20, 26, 0.78)',
              borderColor: isError ? 'rgba(251, 191, 36, 0.32)' : 'rgba(52, 211, 153, 0.3)',
            }}
          >
            <span
              className={`mt-0.5 shrink-0 ${isError ? 'text-amber-400' : 'text-emerald-400'}`}
            >
              {isError ? <AlertIcon size={15} /> : <CheckIcon size={15} />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-medium leading-snug text-white/95">{toast.message}</div>
              {toast.hint && (
                <div className="mt-0.5 text-[11.5px] leading-snug text-white/60">
                  {toast.hint}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Fermer la notification"
              className="mt-0.5 shrink-0 cursor-pointer rounded-full p-0.5 text-white/40 transition-colors hover:bg-white/10 hover:text-white/80"
            >
              <CloseIcon size={12} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
