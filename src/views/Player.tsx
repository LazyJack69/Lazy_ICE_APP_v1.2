import React, { useEffect, useRef, useState } from 'react';
import { GlassCard } from '../components/GlassCard';
import { Logo } from '../components/Logo';
import { MusicNoteIcon, NextIcon, PauseIcon, PlayIcon, PreviousIcon } from '../components/icons';
import { getInterpolatedPositionMs, useEngine } from '../engine/EngineProvider';
import { getDominantColor, hexWithAlpha } from '../utils/color';

function formatTimeMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export const Player: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { track, palette, playing, playbackRef, beatRef, settings, sendCommand } = useEngine();
  const dominantColor = getDominantColor(palette);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [titleOverflowPx, setTitleOverflowPx] = useState(0);
  const [trackRevealKey, setTrackRevealKey] = useState(0);
  const [coverFailed, setCoverFailed] = useState(false);

  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const coverGlowRef = useRef<HTMLDivElement | null>(null);
  const titleContainerRef = useRef<HTMLDivElement | null>(null);
  const titleTextRef = useRef<HTMLSpanElement | null>(null);

  const durationMs = track?.durationMs ?? 0;

  // Trigger smooth entrance & measure title marquee overflow on track change
  useEffect(() => {
    setCoverFailed(false);
    setTrackRevealKey((k) => k + 1);
    setElapsedSec(0);

    const measure = () => {
      if (titleContainerRef.current && titleTextRef.current) {
        const containerW = titleContainerRef.current.clientWidth;
        const textW = titleTextRef.current.scrollWidth;
        const overflow = Math.max(0, textW - containerW);
        setTitleOverflowPx(overflow);
      } else {
        setTitleOverflowPx(0);
      }
    };

    const raf = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(raf);
  }, [track?.title, track?.artist]);

  // Smooth rAF loop for progress bar width + subtle cover bass glow (zero React re-renders except 1/sec timer)
  useEffect(() => {
    let rafId = 0;
    let smoothedBass = 0;
    let lastSec = -1;
    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Extrapolated playback progress
      const posMs = track ? getInterpolatedPositionMs(playbackRef.current, durationMs) : 0;
      const pct = durationMs > 0 ? Math.min(100, Math.max(0, (posMs / durationMs) * 100)) : 0;

      if (progressFillRef.current) {
        progressFillRef.current.style.width = `${pct.toFixed(2)}%`;
      }

      const sec = Math.floor(posMs / 1000);
      if (sec !== lastSec) {
        lastSec = sec;
        setElapsedSec(sec);
      }

      // Subtle bass pulse behind cover art
      const beat = beatRef.current;
      const isSilent = beat.lastReceivedAt === 0 || now - beat.lastReceivedAt > 100 || !playing;
      const targetBass = isSilent ? 0 : beat.bass;
      smoothedBass += (targetBass - smoothedBass) * (1 - Math.exp(-dt * 10));

      if (coverGlowRef.current) {
        const glowScale = 1 + smoothedBass * 0.14;
        const glowOpacity = 0.28 + smoothedBass * 0.42;
        coverGlowRef.current.style.transform = `scale(${glowScale.toFixed(3)})`;
        coverGlowRef.current.style.opacity = glowOpacity.toFixed(3);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [track, durationMs, playing, playbackRef, beatRef]);

  const hidden = !settings.player.enabled;

  const wrapperClass = embedded
    ? 'transition-all duration-500 ease-out'
    : 'flex h-full w-full items-center justify-center p-6';

  return (
    <div
      className={`${wrapperClass} ${
        hidden ? 'pointer-events-none opacity-0 scale-[0.97]' : 'opacity-100 scale-100'
      }`}
    >
      <GlassCard
        palette={track ? palette : undefined}
        tintOpacity={track ? 0.11 : 0}
        className="app-drag h-[112px] w-[380px] shrink-0 px-4 py-3.5 transition-all duration-500 ease-out"
      >
        {!track ? (
          <div className="flex h-full w-full items-center gap-3.5 px-1">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-white/10 bg-white/[0.04]">
              <Logo size={32} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold tracking-tight text-white">Lazy Ice</div>
              <div className="mt-0.5 truncate text-[13px] text-white/60">
                Lance un morceau sur Spotify
              </div>
            </div>
          </div>
        ) : (
          <div
            key={trackRevealKey}
            className="flex h-full w-full items-center gap-3.5 animate-[fadeSlideIn_400ms_ease-out]"
          >
            {/* Cover + Soft Bass-Reactive Dominant Glow */}
            <div className="relative h-20 w-20 shrink-0">
              <div
                ref={coverGlowRef}
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1.5 rounded-[18px] blur-md transition-colors duration-700"
                style={{
                  backgroundColor: dominantColor,
                  opacity: 0.3,
                }}
              />
              <div className="relative h-20 w-20 overflow-hidden rounded-[14px] border border-white/10 bg-white/[0.06] shadow-lg">
                {track.cover && !coverFailed ? (
                  <img
                    src={track.cover}
                    alt={`${track.title} — ${track.artist}`}
                    referrerPolicy="no-referrer"
                    onError={() => setCoverFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center"
                    style={{
                      background: `linear-gradient(135deg, ${hexWithAlpha(dominantColor, 0.35)}, rgba(20,20,24,0.8))`,
                    }}
                  >
                    <MusicNoteIcon size={24} className="text-white/70" />
                  </div>
                )}
              </div>
            </div>

            {/* Middle Info + Progress */}
            <div className="flex min-w-0 flex-1 flex-col justify-center">
              <div
                ref={titleContainerRef}
                className={`overflow-hidden ${titleOverflowPx > 0 ? 'player-title-marquee' : ''}`}
                style={
                  {
                    '--marquee-offset': `-${titleOverflowPx + 8}px`,
                  } as React.CSSProperties
                }
                title={track.title}
              >
                <span
                  ref={titleTextRef}
                  className={`player-title-inner inline-block whitespace-nowrap text-[15px] font-semibold leading-snug tracking-[-0.01em] text-white ${
                    titleOverflowPx === 0 ? 'max-w-full truncate' : ''
                  }`}
                >
                  {track.title}
                </span>
              </div>

              <div className="mt-0.5 truncate text-[13px] font-normal leading-snug text-white/60">
                {track.artist}
              </div>

              {/* Thin 3px progress bar */}
              <div className="mt-2.5">
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    ref={progressFillRef}
                    className="h-full rounded-full transition-[background-color] duration-500 ease-out"
                    style={{
                      width: '0%',
                      backgroundColor: dominantColor,
                      boxShadow: `0 0 8px ${hexWithAlpha(dominantColor, 0.6)}`,
                    }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums leading-none text-white/45">
                  <span>{formatTimeMs(elapsedSec * 1000)}</span>
                  <span>{formatTimeMs(durationMs)}</span>
                </div>
              </div>
            </div>

            {/* Right Controls */}
            <div className="app-no-drag flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                aria-label="Morceau précédent"
                onClick={() => sendCommand('previous')}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/75 transition-all duration-150 ease-out hover:bg-white/10 hover:text-white active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <PreviousIcon size={17} />
              </button>

              <button
                type="button"
                aria-label={playing ? 'Pause' : 'Lecture'}
                onClick={() => sendCommand('toggle')}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white transition-all duration-150 ease-out hover:bg-white/10 active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
              </button>

              <button
                type="button"
                aria-label="Morceau suivant"
                onClick={() => sendCommand('next')}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/75 transition-all duration-150 ease-out hover:bg-white/10 hover:text-white active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <NextIcon size={17} />
              </button>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
};
