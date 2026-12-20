import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MoonIcon } from './icons';
import type { ToastItem } from '../engine/types';
import { hexWithAlpha } from '../utils/color';

type PushToastFn = (toast: Omit<ToastItem, 'id'>) => void;

export function useCleanDesktop(pushToast: PushToastFn) {
  const available =
    typeof window !== 'undefined' && typeof window.lazyIce?.setCleanDesktop === 'function';

  const [cleanDesktop, setCleanDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.lazyIce?.isCleanDesktop?.());
  });

  const cleanRef = useRef<boolean>(cleanDesktop);
  const busyRef = useRef<boolean>(false);

  const applyState = useCallback(
    (next: boolean, showToast: boolean) => {
      if (next === cleanRef.current) return;
      cleanRef.current = next;
      setCleanDesktop(next);
      if (showToast) {
        pushToast({
          kind: 'success',
          message: next ? 'Bureau vidé' : 'Bureau remis',
        });
      }
    },
    [pushToast]
  );

  useEffect(() => {
    if (!available) return;
    const bridge = window.lazyIce;
    if (!bridge) return;

    const initial = Boolean(bridge.isCleanDesktop?.());
    if (initial !== cleanRef.current) {
      cleanRef.current = initial;
      setCleanDesktop(initial);
    }

    const unsub = bridge.onCleanDesktopChange?.((on) => {
      applyState(Boolean(on), true);
    });
    return () => {
      unsub?.();
    };
  }, [available, applyState]);

  const toggleCleanDesktop = useCallback(async () => {
    const fn = window.lazyIce?.setCleanDesktop;
    if (!fn || busyRef.current) return;
    busyRef.current = true;
    try {
      const resolved = await fn(!cleanRef.current);
      if (typeof resolved === 'boolean') {
        applyState(resolved, true);
      }
    } catch {
      // Ignore bridge rejection; state remains unchanged.
    } finally {
      busyRef.current = false;
    }
  }, [applyState]);

  return {
    available,
    cleanDesktop,
    toggleCleanDesktop,
  };
}

export interface CleanDesktopButtonProps {
  on: boolean;
  dominantColor: string;
  onClick: () => void;
  variant: 'main' | 'app' | 'appCapsule';
}

export const CleanDesktopButton: React.FC<CleanDesktopButtonProps> = ({
  on,
  dominantColor,
  onClick,
  variant,
}) => {
  const label = on ? 'Remettre le bureau' : 'Vider le bureau';

  if (variant === 'appCapsule') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        title={label}
        aria-pressed={on}
        className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
          on
            ? ''
            : 'text-white/80 hover:bg-white/14 hover:text-white'
        }`}
        style={
          on
            ? {
                color: dominantColor,
                backgroundColor: hexWithAlpha(dominantColor, 0.18),
                boxShadow: `0 0 14px ${hexWithAlpha(dominantColor, 0.42)}`,
              }
            : undefined
        }
      >
        <MoonIcon
          size={14}
          filled={on}
          className={on ? 'drop-shadow-[0_0_6px_currentColor]' : ''}
        />
      </button>
    );
  }

  if (variant === 'app') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        title={label}
        aria-pressed={on}
        className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
          on
            ? 'text-white'
            : 'border-white/12 bg-[rgba(20,20,24,0.55)] text-white/80 hover:bg-white/15 hover:text-white'
        }`}
        style={
          on
            ? {
                color: dominantColor,
                borderColor: hexWithAlpha(dominantColor, 0.5),
                backgroundColor: hexWithAlpha(dominantColor, 0.16),
                boxShadow: `0 0 16px ${hexWithAlpha(dominantColor, 0.4)}`,
              }
            : undefined
        }
      >
        <MoonIcon
          size={15}
          filled={on}
          className={on ? 'drop-shadow-[0_0_6px_currentColor]' : ''}
        />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={on}
      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
        on
          ? 'border'
          : 'text-white/60 hover:bg-white/10 hover:text-white'
      }`}
      style={
        on
          ? {
              color: dominantColor,
              borderColor: hexWithAlpha(dominantColor, 0.45),
              backgroundColor: hexWithAlpha(dominantColor, 0.16),
              boxShadow: `0 0 14px ${hexWithAlpha(dominantColor, 0.38)}`,
            }
          : undefined
      }
    >
      <MoonIcon
        size={15}
        filled={on}
        className={on ? 'drop-shadow-[0_0_6px_currentColor]' : ''}
      />
    </button>
  );
};
