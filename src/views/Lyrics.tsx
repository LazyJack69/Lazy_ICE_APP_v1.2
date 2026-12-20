import React, { useEffect, useRef, useState } from 'react';
import {
  InstrumentalCountdownDots,
  LYRICS_LEAD_MS,
  findCountdownGap,
} from '../components/InstrumentalCountdown';
import { getInterpolatedPositionMs, useEngine } from '../engine/EngineProvider';
import { getDominantColor, hexWithAlpha } from '../utils/color';

const PAUSE_HIDE_DELAY_MS = 5000;

type LyricSlotState = {
  index: number;
  inGap: boolean;
};

export const Lyrics: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { track, palette, playing, playbackRef, beatRef, lyrics, settings } = useEngine();
  const dominantColor = getDominantColor(palette);

  const [slot, setSlot] = useState<LyricSlotState>({ index: -1, inGap: false });
  const [pausedTooLong, setPausedTooLong] = useState(false);
  const [unsyncedOffset, setUnsyncedOffset] = useState(0);

  const pausedAtRef = useRef<number | null>(null);

  // Track pause duration (>5s fades out lyrics)
  useEffect(() => {
    if (playing) {
      pausedAtRef.current = null;
      setPausedTooLong(false);
      return;
    }

    if (pausedAtRef.current === null) {
      pausedAtRef.current = performance.now();
    }

    const timer = window.setTimeout(() => {
      setPausedTooLong(true);
    }, PAUSE_HIDE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [playing]);

  // Reset on track/lyrics change
  useEffect(() => {
    setSlot({ index: -1, inGap: false });
    setUnsyncedOffset(0);
  }, [track?.title, lyrics.lines.length, lyrics.synced, lyrics.instrumental]);

  // Continuous playback position polling via rAF for synced karaoke + gentle unsynced drift
  useEffect(() => {
    if (!track || lyrics.instrumental || lyrics.lines.length === 0 || !settings.lyrics.enabled) {
      return;
    }

    let rafId = 0;
    let lastIndex = -99;
    let lastGap = false;
    let lastScrollUpdate = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const posMs = getInterpolatedPositionMs(playbackRef.current, track.durationMs);

      if (!lyrics.synced) {
        // Unsynced lyrics: slow, gentle auto-scroll at low opacity
        if (now - lastScrollUpdate > 40) {
          lastScrollUpdate = now;
          const duration = track.durationMs > 0 ? track.durationMs : 120000;
          const progress = Math.min(1, Math.max(0, posMs / duration));
          setUnsyncedOffset(progress);
        }
        return;
      }

      const lines = lyrics.lines;
      const leadPosMs = posMs + LYRICS_LEAD_MS;
      let idx = -1;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].timeMs <= leadPosMs) {
          idx = i;
        } else {
          break;
        }
      }

      const countdown = findCountdownGap(lines, posMs);
      const inGap = Boolean(countdown && countdown.active);

      if (idx !== lastIndex || inGap !== lastGap) {
        lastIndex = idx;
        lastGap = inGap;
        setSlot({ index: idx, inGap });
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [track, lyrics, settings.lyrics.enabled, playbackRef]);

  const shouldHide =
    !settings.lyrics.enabled ||
    !track ||
    lyrics.instrumental ||
    lyrics.lines.length === 0 ||
    pausedTooLong;

  const sizeConfig = (() => {
    switch (settings.lyrics.size) {
      case 'small':
        return {
          current: embedded ? 'text-[22px] leading-[1.25]' : 'text-[28px] leading-[1.22]',
          secondary: embedded ? 'text-[14px]' : 'text-[17px]',
          maxWidth: embedded ? 'max-w-[560px]' : 'max-w-[780px]',
        };
      case 'large':
        return {
          current: embedded ? 'text-[34px] leading-[1.18]' : 'text-[46px] leading-[1.16]',
          secondary: embedded ? 'text-[17px]' : 'text-[22px]',
          maxWidth: embedded ? 'max-w-[680px]' : 'max-w-[960px]',
        };
      case 'medium':
      default:
        return {
          current: embedded ? 'text-[28px] leading-[1.2]' : 'text-[36px] leading-[1.2]',
          secondary: embedded ? 'text-[15px]' : 'text-[19px]',
          maxWidth: embedded ? 'max-w-[620px]' : 'max-w-[860px]',
        };
    }
  })();

  const prevLine =
    slot.inGap && slot.index >= 0
      ? lyrics.lines[slot.index]?.text ?? ''
      : slot.index > 0
        ? lyrics.lines[slot.index - 1]?.text ?? ''
        : '';

  const currentLine =
    slot.inGap
      ? '__INSTRUMENTAL__'
      : slot.index >= 0
        ? lyrics.lines[slot.index]?.text ?? ''
        : '';

  const nextLine =
    slot.index + 1 < lyrics.lines.length
      ? lyrics.lines[slot.index + 1]?.text ?? ''
      : '';

  const containerClass = embedded
    ? 'pointer-events-none flex w-full flex-col items-center justify-end text-center transition-opacity duration-500 ease-out'
    : 'pointer-events-none fixed inset-0 flex flex-col items-center justify-end px-8 pb-12 text-center transition-opacity duration-500 ease-out';

  // Unsynced slow gentle auto-scroll view
  if (!lyrics.synced) {
    const totalLines = lyrics.lines.length;
    const approxShiftPx = Math.max(0, totalLines * 30 - 96) * unsyncedOffset;

    return (
      <div
        className={`${containerClass} ${shouldHide ? 'opacity-0' : 'opacity-100'}`}
        aria-hidden="true"
      >
        <div
          className={`relative w-full ${sizeConfig.maxWidth} overflow-hidden`}
          style={{
            height: embedded ? '104px' : '136px',
            maskImage:
              'linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)',
          }}
        >
          <div
            className="flex flex-col items-center gap-3 py-6 transition-transform duration-300 ease-linear"
            style={{
              transform: `translateY(-${approxShiftPx.toFixed(1)}px)`,
            }}
          >
            {lyrics.lines.map((line, i) => (
              <p
                key={`${i}-${line.text.slice(0, 12)}`}
                className={`${sizeConfig.secondary} font-normal text-white/45`}
                style={{
                  textShadow: '0 2px 12px rgba(0, 0, 0, 0.72)',
                }}
              >
                {line.text}
              </p>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Synced karaoke 3-line rising stack
  const stackKey = `${slot.index}-${slot.inGap ? 'gap' : 'line'}`;

  return (
    <div
      className={`${containerClass} ${shouldHide ? 'opacity-0' : 'opacity-100'}`}
      aria-live="polite"
    >
      <div
        key={stackKey}
        className={`flex w-full ${sizeConfig.maxWidth} flex-col items-center gap-2.5 animate-[lyricsRise_500ms_cubic-bezier(0.16,1,0.3,1)]`}
      >
        {/* Previous line: 35% white, moving up and fading */}
        <div className="min-h-[1.4em] w-full">
          {prevLine && (
            <p
              className={`${sizeConfig.secondary} truncate font-normal text-white/35 transition-all duration-500 ease-out`}
              style={{
                textShadow: '0 2px 12px rgba(0, 0, 0, 0.65)',
              }}
            >
              {prevLine}
            </p>
          )}
        </div>

        {/* Current line: 100% white, 28/36/46px, weight 600, max 2 lines, palette glow + dark shadow */}
        <div className="flex min-h-[2.4em] w-full items-center justify-center">
          {currentLine === '__INSTRUMENTAL__' && track ? (
            <div className="flex items-center justify-center py-2">
              <InstrumentalCountdownDots
                lines={lyrics.lines}
                durationMs={track.durationMs}
                playbackRef={playbackRef}
                beatRef={beatRef}
                dominantColor={dominantColor}
                size="md"
              />
            </div>
          ) : (
            currentLine && (
              <p
                className={`${sizeConfig.current} line-clamp-2 font-semibold tracking-[-0.015em] text-white transition-all duration-500 ease-out`}
                style={{
                  textShadow: `0 0 28px ${hexWithAlpha(dominantColor, 0.52)}, 0 3px 16px rgba(0, 0, 0, 0.85)`,
                }}
              >
                {currentLine}
              </p>
            )
          )}
        </div>

        {/* Next line: 40% white, smaller */}
        <div className="min-h-[1.4em] w-full">
          {nextLine && (
            <p
              className={`${sizeConfig.secondary} truncate font-normal text-white/40 transition-all duration-500 ease-out`}
              style={{
                textShadow: '0 2px 12px rgba(0, 0, 0, 0.65)',
              }}
            >
              {nextLine}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
