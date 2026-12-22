import React, { useCallback, useEffect, useRef, useState } from 'react';
import { VolumeIcon } from './icons';

const VOLUME_SEND_THROTTLE_MS = 100;

export interface VolumeSliderProps {
  value: number | null;
  muted: boolean;
  available: boolean;
  dominantColor: string;
  onChangeVolume: (value: number) => void;
  onToggleMuted: (muted: boolean) => void;
  iconSize?: number;
  sliderWidthPx?: number;
  minSliderWidthPx?: number;
  flexShrink?: number;
  flexible?: boolean;
  trackHeightClass?: string;
  thumbSizeClass?: string;
  sliderContainerHeightClass?: string;
  gapClass?: string;
  wrapperClassName?: string;
  ariaLabel?: string;
  tabIndex?: number;
}

export const VolumeSlider: React.FC<VolumeSliderProps> = ({
  value,
  muted,
  available,
  dominantColor,
  onChangeVolume,
  onToggleMuted,
  iconSize = 15,
  sliderWidthPx = 80,
  minSliderWidthPx,
  flexShrink,
  flexible = false,
  trackHeightClass = 'h-[3px]',
  thumbSizeClass = 'h-2.5 w-2.5',
  sliderContainerHeightClass = 'h-5',
  gapClass = 'gap-2',
  wrapperClassName = '',
  ariaLabel = 'Volume',
  tabIndex,
}) => {
  const [dragValue, setDragValue] = useState<number | null>(null);
  const isDraggingRef = useRef<boolean>(false);
  const latestValueRef = useRef<number>(typeof value === 'number' ? value : 0);
  const lastSentAtRef = useRef<number>(0);
  const pendingTimerRef = useRef<number | null>(null);

  const onChangeVolumeRef = useRef(onChangeVolume);
  onChangeVolumeRef.current = onChangeVolume;

  useEffect(() => {
    if (!isDraggingRef.current && typeof value === 'number') {
      latestValueRef.current = Math.min(100, Math.max(0, Math.round(value)));
    }
  }, [value]);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
    };
  }, []);

  const clearPendingTimer = useCallback(() => {
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
  }, []);

  const flushRelease = useCallback(() => {
    clearPendingTimer();
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    const finalValue = Math.min(100, Math.max(0, Math.round(latestValueRef.current)));
    lastSentAtRef.current = performance.now();
    onChangeVolumeRef.current(finalValue);
    setDragValue(null);
  }, [clearPendingTimer]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const next = Math.min(100, Math.max(0, Math.round(Number(e.target.value))));
      isDraggingRef.current = true;
      latestValueRef.current = next;
      setDragValue(next);

      const now = performance.now();
      const elapsed = now - lastSentAtRef.current;
      if (elapsed >= VOLUME_SEND_THROTTLE_MS) {
        clearPendingTimer();
        lastSentAtRef.current = now;
        onChangeVolumeRef.current(next);
      } else if (pendingTimerRef.current === null) {
        pendingTimerRef.current = window.setTimeout(() => {
          pendingTimerRef.current = null;
          lastSentAtRef.current = performance.now();
          const pendingVal = Math.min(100, Math.max(0, Math.round(latestValueRef.current)));
          onChangeVolumeRef.current(pendingVal);
        }, VOLUME_SEND_THROTTLE_MS - elapsed);
      }
    },
    [clearPendingTimer]
  );

  if (!available) {
    return null;
  }

  const basePct =
    typeof value === 'number' && !Number.isNaN(value)
      ? Math.min(100, Math.max(0, Math.round(value)))
      : 0;
  const displayPct = dragValue !== null ? dragValue : basePct;

  const trackStyle: React.CSSProperties = flexible
    ? {
        width: `${sliderWidthPx}px`,
        flex: '0 1 auto',
        minWidth: `${minSliderWidthPx ?? Math.round(sliderWidthPx * 0.6)}px`,
        flexShrink: flexShrink ?? 10,
      }
    : { width: `${sliderWidthPx}px` };

  const wrapperStyle: React.CSSProperties | undefined = flexible
    ? {
        width: `${sliderWidthPx + iconSize + 8}px`,
        flex: '0 1 auto',
        minWidth: `${(minSliderWidthPx ?? Math.round(sliderWidthPx * 0.6)) + iconSize + 8}px`,
        flexShrink: flexShrink ?? 10,
      }
    : undefined;

  return (
    <div
      className={`flex ${flexible ? '' : 'shrink-0'} items-center ${gapClass} ${wrapperClassName}`}
      style={wrapperStyle}
    >
      <button
        type="button"
        tabIndex={tabIndex}
        aria-label={muted ? 'Rétablir le son' : 'Couper le son'}
        title={muted ? 'Rétablir le son' : 'Couper le son'}
        aria-pressed={muted}
        onClick={() => onToggleMuted(!muted)}
        className="shrink-0 cursor-pointer text-white/60 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
      >
        <VolumeIcon size={iconSize} level={displayPct} muted={muted} />
      </button>
      <div
        className={`relative flex ${sliderContainerHeightClass} ${flexible ? '' : 'flex-1 shrink-0'} items-center`}
        style={trackStyle}
      >
        <div className={`${trackHeightClass} w-full overflow-hidden rounded-full bg-white/15`}>
          <div
            className="h-full rounded-full transition-opacity duration-150"
            style={{
              width: `${displayPct}%`,
              backgroundColor: dominantColor,
              opacity: muted ? 0.35 : 1,
            }}
          />
        </div>
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 ${thumbSizeClass} -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-sm transition-opacity duration-150`}
          style={{
            left: `${displayPct}%`,
            opacity: muted ? 0.5 : 1,
          }}
        />
        <input
          type="range"
          min={0}
          max={100}
          value={displayPct}
          aria-label={ariaLabel}
          tabIndex={tabIndex}
          onChange={handleChange}
          onPointerUp={flushRelease}
          onPointerCancel={flushRelease}
          onMouseUp={flushRelease}
          onTouchEnd={flushRelease}
          onBlur={flushRelease}
          onKeyUp={(e) => {
            if (
              e.key === 'ArrowLeft' ||
              e.key === 'ArrowRight' ||
              e.key === 'ArrowUp' ||
              e.key === 'ArrowDown' ||
              e.key === 'Home' ||
              e.key === 'End' ||
              e.key === 'PageUp' ||
              e.key === 'PageDown'
            ) {
              flushRelease();
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
};
