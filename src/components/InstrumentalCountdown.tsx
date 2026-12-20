import React, { useEffect, useRef } from 'react';
import { getInterpolatedPositionMs } from '../engine/EngineProvider';
import type { BeatSnapshot, LyricsLine, PlaybackSnapshot } from '../engine/types';
import { hexWithAlpha } from '../utils/color';

export const LYRICS_OFFSET_MIN_MS = -1000;
export const LYRICS_OFFSET_MAX_MS = 1000;
export const LYRICS_OFFSET_STEP_MS = 100;
export const COUNTDOWN_MIN_GAP_MS = 6000;
export const COUNTDOWN_HIDE_BEFORE_MS = 300;
export const LYRICS_LEAD_MS = 450;

export function clampLyricsOffset(offsetMs: number): number {
  const stepped = Math.round(offsetMs / LYRICS_OFFSET_STEP_MS) * LYRICS_OFFSET_STEP_MS;
  const clamped = Math.min(LYRICS_OFFSET_MAX_MS, Math.max(LYRICS_OFFSET_MIN_MS, stepped));
  return clamped === 0 ? 0 : clamped;
}

/**
 * Formats a lyrics offset in milliseconds using French decimal comma and real minus sign (−).
 * Examples: 0 -> "0,0 s", 1500 -> "+1,5 s", -500 -> "−0,5 s".
 */
export function formatLyricsOffset(offsetMs: number): string {
  const sec = offsetMs / 1000;
  const abs = Math.abs(sec).toFixed(1).replace('.', ',');
  if (offsetMs > 0) return `+${abs} s`;
  if (offsetMs < 0) return `−${abs} s`;
  return `${abs} s`;
}

export type CountdownGapInfo = {
  /** Line index where the gap sits (-1 before first line, >= 0 after/on that line). */
  afterIndex: number;
  /** Position in ms when the countdown dots start appearing. */
  startMs: number;
  /** Position in ms when the countdown dots disappear (300ms before next line). */
  endMs: number;
  /** Timestamp of the upcoming lyric line. */
  nextLineMs: number;
  /** True when the current position is actively inside the dot countdown window. */
  active: boolean;
};

/**
 * Computes whether a synced lyrics list is currently in a >= 6s instrumental gap
 * (before the first line, between two lines, or on an empty synced line)
 * and returns the countdown window [startMs, endMs] where endMs = nextLine.timeMs - 300.
 * Note: lines[].timeMs ALREADY includes offsetMs — never add offsetMs again here.
 */
export function findCountdownGap(lines: LyricsLine[], posMs: number): CountdownGapInfo | null {
  if (lines.length === 0) return null;

  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].timeMs <= posMs) {
      idx = i;
    } else {
      break;
    }
  }

  const next = lines[idx + 1];
  if (!next) return null;

  const endMs = next.timeMs - COUNTDOWN_HIDE_BEFORE_MS;

  if (idx === -1) {
    // Intro before first line: trigger when first line starts >= 6s after track start
    if (next.timeMs < COUNTDOWN_MIN_GAP_MS) return null;
    const startMs = 0;
    const active = posMs >= startMs && posMs < endMs;
    return { afterIndex: -1, startMs, endMs, nextLineMs: next.timeMs, active };
  }

  const current = lines[idx];
  const totalGap = next.timeMs - current.timeMs;
  if (totalGap < COUNTDOWN_MIN_GAP_MS) return null;

  const isEmptyLine = current.text.trim().length === 0;
  // On empty lines start immediately; between two non-empty lines let the current line linger briefly first
  const lingerMs = isEmptyLine ? 0 : Math.min(3000, Math.max(1800, totalGap - COUNTDOWN_MIN_GAP_MS));
  const startMs = current.timeMs + lingerMs;
  if (endMs <= startMs) return null;

  const active = posMs >= startMs && posMs < endMs;
  return { afterIndex: idx, startMs, endMs, nextLineMs: next.timeMs, active };
}

export interface InstrumentalCountdownDotsProps {
  lines: LyricsLine[];
  durationMs: number;
  playbackRef: React.MutableRefObject<PlaybackSnapshot>;
  beatRef: React.MutableRefObject<BeatSnapshot>;
  dominantColor: string;
  size: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { dot: string; gap: string }> = {
  sm: { dot: 'h-2 w-2', gap: 'gap-2' },
  md: { dot: 'h-2.5 w-2.5', gap: 'gap-2.5' },
  lg: { dot: 'h-4 w-4 sm:h-[18px] sm:w-[18px]', gap: 'gap-4' },
};

/**
 * Shared 3-dot instrumental countdown component driven by a single rAF loop.
 * Each dot fills sequentially in dominantColor over 1/3 of the remaining gap window,
 * pulses subtly on beat.onset, and uses DOM refs for zero React re-renders per frame.
 */
export const InstrumentalCountdownDots: React.FC<InstrumentalCountdownDotsProps> = ({
  lines,
  durationMs,
  playbackRef,
  beatRef,
  dominantColor,
  size,
  className = '',
}) => {
  const dotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const fillRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const durationRef = useRef(durationMs);
  durationRef.current = durationMs;
  const colorRef = useRef(dominantColor);
  colorRef.current = dominantColor;

  useEffect(() => {
    let rafId = 0;
    let lastOnsetCounter = beatRef.current.onsetCounter;
    let pulseEnergy = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const beat = beatRef.current;
      if (beat.onsetCounter !== lastOnsetCounter) {
        lastOnsetCounter = beat.onsetCounter;
        pulseEnergy = 1;
      } else {
        pulseEnergy *= Math.exp(-dt * 11);
        if (pulseEnergy < 0.01) pulseEnergy = 0;
      }

      const posMs = getInterpolatedPositionMs(playbackRef.current, durationRef.current);
      const gap = findCountdownGap(linesRef.current, posMs);
      const progress =
        gap && gap.endMs > gap.startMs
          ? Math.min(1, Math.max(0, (posMs - gap.startMs) / (gap.endMs - gap.startMs)))
          : 0;

      const color = colorRef.current;
      const baseGlow = hexWithAlpha(color, 0.7);
      const pulseScale = 1 + pulseEnergy * (size === 'lg' ? 0.28 : 0.22);

      for (let i = 0; i < 3; i++) {
        const dotEl = dotRefs.current[i];
        const fillEl = fillRefs.current[i];
        const thirdStart = i / 3;
        const local = Math.min(1, Math.max(0, (progress - thirdStart) * 3));

        if (fillEl) {
          fillEl.style.transform = `scale(${local.toFixed(3)})`;
          fillEl.style.opacity = local > 0 ? Math.min(1, 0.35 + local * 0.65).toFixed(3) : '0';
          fillEl.style.backgroundColor = color;
        }
        if (dotEl) {
          const dotScale = pulseScale * (local >= 1 ? 1.04 : 1);
          dotEl.style.transform = `scale(${dotScale.toFixed(3)})`;
          dotEl.style.boxShadow =
            local > 0.05
              ? `0 0 ${(size === 'lg' ? 22 : 12) * Math.max(local, pulseEnergy)}px ${baseGlow}`
              : 'none';
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playbackRef, beatRef, size]);

  const cls = SIZE_CLASSES[size];

  return (
    <div
      className={`inline-flex items-center justify-center ${cls.gap} ${className}`}
      aria-label="Passage instrumental"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          ref={(el) => {
            dotRefs.current[i] = el;
          }}
          className={`relative overflow-hidden rounded-full bg-white/20 will-change-transform ${cls.dot}`}
        >
          <span
            ref={(el) => {
              fillRefs.current[i] = el;
            }}
            className="absolute inset-0 rounded-full will-change-transform"
            style={{
              backgroundColor: dominantColor,
              transform: 'scale(0)',
              opacity: 0,
            }}
          />
        </span>
      ))}
    </div>
  );
};
