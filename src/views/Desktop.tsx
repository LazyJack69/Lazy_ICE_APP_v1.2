import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArtworkBackground, VideoClipBackground } from '../components/AppBackgrounds';
import {
  InstrumentalCountdownDots,
  LYRICS_LEAD_MS,
  findCountdownGap,
} from '../components/InstrumentalCountdown';
import {
  type ActiveLyricSlot,
  CinemaLetterboxBars,
  GIANT_LYRICS_KEYFRAMES_CSS,
  LYRICS_EXIT_MS,
  LYRICS_TYPEWRITER_EXIT_MS,
  LYRICS_SIDE_MARGIN_FRAC,
  LyricLineRenderer,
  MAX_LINE_ROWS,
  MAX_STACK_ROWS,
  buildContainerTextStyle,
  buildLyricRows,
  createLyricStyleRefs,
  findAccentWordIndex,
  getLyricWordBoxStyle,
  measureSpreadExitOffsets,
  resetLyricStyleWordRefs,
  resolveLyricsFontCss,
  updateLyricStyleFrame,
  useInstalledLyricsFonts,
  usePrefersReducedMotion,
} from '../components/giantLyricsStyles';
import { MusicNoteIcon } from '../components/icons';
import { getInterpolatedPositionMs, useEngine } from '../engine/EngineProvider';
import type {
  DesktopLyricsSize,
  DesktopLyricsStyle,
} from '../engine/types';
import { ICE_BLUE_FALLBACK, getDominantColor, hexToRgb, lerpRgb, rgbaStr } from '../utils/color';
import {
  type ClockBounds,
  type LayoutBox,
  resolveClockFontSizeCss,
  resolveEffectiveClockPosition,
  resolveLayout,
} from '../utils/layout';

export { resolveEffectiveClockPosition };

const DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

export function useViewportSize(
  virtualWidth?: number,
  virtualHeight?: number
): { width: number; height: number } {
  const [winSize, setWinSize] = useState<{ width: number; height: number }>(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 720 }
  );

  useEffect(() => {
    const hasVirtualW = typeof virtualWidth === 'number' && virtualWidth > 0;
    const hasVirtualH = typeof virtualHeight === 'number' && virtualHeight > 0;
    if (hasVirtualW && hasVirtualH) return;
    const onResize = () =>
      setWinSize({ width: window.innerWidth, height: window.innerHeight });
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [virtualWidth, virtualHeight]);

  return {
    width: typeof virtualWidth === 'number' && virtualWidth > 0 ? virtualWidth : winSize.width,
    height: typeof virtualHeight === 'number' && virtualHeight > 0 ? virtualHeight : winSize.height,
  };
}

export function useViewportWidth(virtualWidth?: number): number {
  return useViewportSize(virtualWidth).width;
}

function formatFrenchDate(date: Date): string {
  const formatted = DATE_FORMATTER.format(date);
  if (!formatted) return '';
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatShortFrenchDate(date: Date): string {
  return SHORT_DATE_FORMATTER.format(date);
}

function getTimeParts(date: Date, format: '24h' | '12h') {
  const rawHours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  if (format === '12h') {
    const period = rawHours >= 12 ? 'PM' : 'AM';
    const h12 = rawHours % 12 || 12;
    return {
      hours: String(h12),
      minutes,
      seconds,
      period,
    };
  }

  return {
    hours: String(rawHours).padStart(2, '0'),
    minutes,
    seconds,
    period: null as string | null,
  };
}

function lighterVariant(hex: string): string {
  const rgb = hexToRgb(hex);
  const lighter = lerpRgb(rgb, { r: 255, g: 255, b: 255 }, 0.36);
  return `rgb(${Math.round(lighter.r)}, ${Math.round(lighter.g)}, ${Math.round(lighter.b)})`;
}

export function computeArtworkGradient(palette: string[], hasTrack: boolean): {
  top: string;
  bottom: string;
  glow: string;
} {
  const safe = hasTrack && Array.isArray(palette) && palette.length > 0 ? palette : [ICE_BLUE_FALLBACK];
  const top = safe[0] || ICE_BLUE_FALLBACK;
  const bottom = safe[1] ? safe[1] : lighterVariant(top);
  const glow = rgbaStr(hexToRgb(top), 0.36);
  return { top, bottom, glow };
}

interface CrossfadeCharProps {
  char: string;
  useGradientFill: boolean;
  topColor: string;
  bottomColor: string;
  className?: string;
}

const CrossfadeChar: React.FC<CrossfadeCharProps> = ({
  char,
  useGradientFill,
  topColor,
  bottomColor,
  className = '',
}) => {
  const prevCharRef = useRef(char);
  const [exiting, setExiting] = useState<{ char: string; key: number } | null>(null);
  const keyCounterRef = useRef(0);

  useEffect(() => {
    if (prevCharRef.current !== char) {
      const oldChar = prevCharRef.current;
      prevCharRef.current = char;
      keyCounterRef.current += 1;
      const exitKey = keyCounterRef.current;
      setExiting({ char: oldChar, key: exitKey });

      const timer = window.setTimeout(() => {
        setExiting((curr) => (curr && curr.key === exitKey ? null : curr));
      }, 320);

      return () => window.clearTimeout(timer);
    }
  }, [char]);

  const gradientStyle: React.CSSProperties | undefined = useGradientFill
    ? {
        backgroundImage: `linear-gradient(180deg, ${topColor} 0%, ${bottomColor} 100%)`,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        padding: '0.06em 0.03em 0.2em',
        margin: '-0.06em -0.03em -0.2em',
      }
    : undefined;

  return (
    <span className={`relative inline-block align-baseline ${className}`}>
      {exiting && (
        <span
          key={`out-${exiting.key}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            ...gradientStyle,
            animation: 'lazyice-digit-out 300ms ease-out forwards',
          }}
        >
          {exiting.char}
        </span>
      )}
      <span
        key={`in-${char}`}
        className="inline-block"
        style={{
          ...gradientStyle,
          animation: exiting ? 'lazyice-digit-in 300ms ease-out forwards' : undefined,
        }}
      >
        {char}
      </span>
    </span>
  );
};

interface ClockTextContentProps {
  dateStr: string;
  shortDateStr: string;
  hours: string;
  minutes: string;
  seconds: string;
  period: string | null;
  showDate: boolean;
  showSeconds: boolean;
  isArtwork: boolean;
  isGlass: boolean;
  glassHeight: number;
  glassWeight: number;
  topColor: string;
  bottomColor: string;
  glowColor: string;
  timeFontSize: string;
  dateFontSize: string;
}

const ClockTextContent: React.FC<ClockTextContentProps> = ({
  dateStr,
  shortDateStr,
  hours,
  minutes,
  seconds,
  period,
  showDate,
  showSeconds,
  isArtwork,
  isGlass,
  glassHeight,
  glassWeight,
  topColor,
  bottomColor,
  glowColor,
  timeFontSize,
  dateFontSize,
}) => {
  const scaleY = Math.min(2.2, Math.max(1, glassHeight / 100));
  const useGradientFill = isGlass || isArtwork;
  const fillTop = isGlass
    ? isArtwork
      ? rgbaStr(hexToRgb(topColor), 0.7)
      : 'rgba(255, 255, 255, 0.55)'
    : topColor;
  const fillBottom = isGlass
    ? isArtwork
      ? rgbaStr(hexToRgb(bottomColor), 0.35)
      : 'rgba(255, 255, 255, 0.25)'
    : bottomColor;

  const plainText = `${hours}:${minutes}${showSeconds ? `:${seconds}` : ''}`;

  const timeStyle: React.CSSProperties = isGlass
    ? {
        fontSize: timeFontSize,
        fontWeight: glassWeight,
        fontVariantNumeric: 'tabular-nums',
        letterSpacing: '-0.04em',
        lineHeight: 0.9,
        color: 'transparent',
        transform: `scaleY(${scaleY.toFixed(3)})`,
        transformOrigin: 'center top',
        filter: isArtwork
          ? `drop-shadow(0 8px 28px rgba(0, 0, 0, 0.48)) drop-shadow(0 0 26px ${glowColor})`
          : 'drop-shadow(0 8px 28px rgba(0, 0, 0, 0.48))',
      }
    : {
        fontSize: timeFontSize,
        fontWeight: 200,
        fontVariantNumeric: 'tabular-nums',
        letterSpacing: '-0.02em',
        lineHeight: 1,
        color: isArtwork ? 'transparent' : 'rgba(255, 255, 255, 0.92)',
        textShadow: isArtwork ? undefined : '0 4px 40px rgba(0, 0, 0, 0.45)',
        filter: isArtwork
          ? `drop-shadow(0 4px 40px rgba(0, 0, 0, 0.45)) drop-shadow(0 0 28px ${glowColor})`
          : undefined,
      };

  const colonGradientStyle: React.CSSProperties | undefined = useGradientFill
    ? {
        backgroundImage: `linear-gradient(180deg, ${fillTop} 0%, ${fillBottom} 100%)`,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        padding: '0.06em 0.03em 0.2em',
        margin: '-0.06em -0.03em -0.2em',
      }
    : undefined;

  return (
    <div className="flex flex-col items-center text-center whitespace-nowrap">
      {showDate && (
        <div
          style={
            isGlass
              ? {
                  fontSize: '15px',
                  fontWeight: 400,
                  letterSpacing: '0.03em',
                  color: 'rgba(255, 255, 255, 0.7)',
                  textShadow: '0 2px 18px rgba(0, 0, 0, 0.5)',
                  marginBottom: '6px',
                  lineHeight: 1.2,
                }
              : {
                  fontSize: dateFontSize,
                  fontWeight: 500,
                  letterSpacing: '0.04em',
                  color: 'rgba(255, 255, 255, 0.75)',
                  textShadow: '0 4px 40px rgba(0, 0, 0, 0.45)',
                  padding: '0.06em 0.03em 0.2em',
                  margin: '-0.06em -0.03em 0.15em',
                }
          }
        >
          {isGlass ? shortDateStr : dateStr}
        </div>
      )}

      <div
        className="relative flex justify-center"
        style={
          isGlass
            ? {
                height: `calc((${timeFontSize}) * 0.9 * ${scaleY.toFixed(3)})`,
              }
            : undefined
        }
      >
        <div className="relative flex items-baseline justify-center" style={timeStyle}>
          {isGlass && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-baseline justify-center select-none"
              style={{
                color: 'transparent',
                textShadow: '0 1px 0 rgba(255, 255, 255, 0.35)',
              }}
            >
              <span>{plainText}</span>
              {period && (
                <span
                  className="ml-[0.18em] inline-block uppercase tracking-[0.06em]"
                  style={{ fontSize: '0.25em', fontWeight: 400, opacity: 0 }}
                >
                  {period}
                </span>
              )}
            </span>
          )}
          {hours.split('').map((ch, idx) => (
            <CrossfadeChar
              key={`h-${idx}-${hours.length}`}
              char={ch}
              useGradientFill={useGradientFill}
              topColor={fillTop}
              bottomColor={fillBottom}
            />
          ))}
          <span className="inline-block" style={colonGradientStyle}>
            :
          </span>
          {minutes.split('').map((ch, idx) => (
            <CrossfadeChar
              key={`m-${idx}`}
              char={ch}
              useGradientFill={useGradientFill}
              topColor={fillTop}
              bottomColor={fillBottom}
            />
          ))}

          {showSeconds && (
            <span className="inline-flex items-baseline" style={{ opacity: 0.55 }}>
              <span className="inline-block" style={colonGradientStyle}>
                :
              </span>
              {seconds.split('').map((ch, idx) => (
                <CrossfadeChar
                  key={`s-${idx}`}
                  char={ch}
                  useGradientFill={useGradientFill}
                  topColor={fillTop}
                  bottomColor={fillBottom}
                />
              ))}
            </span>
          )}

          {period && (
            <span
              className="ml-[0.18em] inline-block uppercase tracking-[0.06em]"
              style={{
                fontSize: '0.25em',
                fontWeight: 400,
                color: 'rgba(255, 255, 255, 0.6)',
                textShadow: '0 4px 40px rgba(0, 0, 0, 0.45)',
              }}
            >
              {period}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export interface DesktopProps {
  embedded?: boolean;
  /** Width in px of the container when embedded in Preview, used to scale vw units */
  virtualWidth?: number;
  /** Height in px of the container when embedded in Preview, used to scale vh units */
  virtualHeight?: number;
}

export interface DesktopClockProps {
  enabledOverride?: boolean;
  layoutBox?: LayoutBox;
  virtualWidth?: number;
  virtualHeight?: number;
  disablePositionTransition?: boolean;
  onBoundsChange?: (bounds: ClockBounds | null) => void;
}

export const DesktopClock: React.FC<DesktopClockProps> = ({
  enabledOverride,
  layoutBox,
  virtualWidth,
  virtualHeight,
  disablePositionTransition = false,
  onBoundsChange,
}) => {
  const { settings, palette, track } = useEngine();
  const clockSettings = settings.desktop.clock;
  const isEnabled = enabledOverride !== undefined ? enabledOverride : clockSettings.enabled;
  const { width: viewportWidth, height: viewportHeight } = useViewportSize(
    virtualWidth,
    virtualHeight
  );
  const effectivePosition = resolveEffectiveClockPosition(clockSettings.position, viewportWidth);
  const isLeft = effectivePosition === 'left';
  const isGlass = clockSettings.style === 'glass';
  const clockBoxRef = useRef<HTMLDivElement | null>(null);
  const lastReportedBoundsRef = useRef<ClockBounds | null>(null);

  const [now, setNow] = useState<Date>(() => new Date());

  // Single timer aligned strictly on the next minute (or second) boundary
  useEffect(() => {
    let timerId: number | null = null;
    let cancelled = false;

    const scheduleNext = () => {
      if (cancelled) return;
      const current = new Date();
      const delayMs = clockSettings.showSeconds
        ? 1000 - current.getMilliseconds()
        : (60 - current.getSeconds()) * 1000 - current.getMilliseconds();

      timerId = window.setTimeout(() => {
        if (cancelled) return;
        setNow(new Date());
        scheduleNext();
      }, Math.max(20, delayMs + 8));
    };

    setNow(new Date());
    scheduleNext();

    return () => {
      cancelled = true;
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, [clockSettings.showSeconds]);

  const timeParts = useMemo(
    () => getTimeParts(now, clockSettings.format),
    [now, clockSettings.format]
  );

  const dateStr = useMemo(() => formatFrenchDate(now), [now]);
  const shortDateStr = useMemo(() => formatShortFrenchDate(now), [now]);

  // Artwork palette crossfade (1.2s smooth CSS layer transition, zero rAF loops)
  const targetArt = useMemo(
    () => computeArtworkGradient(palette, Boolean(track)),
    [palette, track]
  );
  const [prevArt, setPrevArt] = useState<{
    top: string;
    bottom: string;
    glow: string;
    key: number;
  } | null>(null);
  const lastArtRef = useRef(targetArt);
  const artKeyRef = useRef(0);

  useEffect(() => {
    const prev = lastArtRef.current;
    if (prev.top !== targetArt.top || prev.bottom !== targetArt.bottom) {
      artKeyRef.current += 1;
      const fadeKey = artKeyRef.current;
      setPrevArt({ ...prev, key: fadeKey });
      lastArtRef.current = targetArt;

      const t = window.setTimeout(() => {
        setPrevArt((curr) => (curr && curr.key === fadeKey ? null : curr));
      }, 1250);

      return () => window.clearTimeout(t);
    }
  }, [targetArt]);

  const glassHeight = Math.min(220, Math.max(100, clockSettings.height ?? 160));
  const glassWeight = Math.min(500, Math.max(100, clockSettings.weight ?? 200));

  const timeFontSize = resolveClockFontSizeCss({
    isLeft,
    isGlass,
    size: clockSettings.size,
    glassHeight,
    showSeconds: clockSettings.showSeconds,
  });

  const resolvedBox = useMemo<LayoutBox>(() => {
    if (layoutBox) return layoutBox;
    return resolveLayout({
      surface: 'desktop',
      viewportWidth,
      viewportHeight,
      clockEnabled: isEnabled,
      clockPosition: clockSettings.position,
      clockSize: clockSettings.size,
      clockStyle: clockSettings.style,
      clockHeightPct: glassHeight,
      clockShowDate: clockSettings.showDate,
      clockShowSeconds: clockSettings.showSeconds,
      lyricsEnabled: false,
      lyricsPosition: settings.desktop.lyrics.position,
      lyricsSize: settings.desktop.lyrics.size,
    }).clock;
  }, [
    layoutBox,
    viewportWidth,
    viewportHeight,
    isEnabled,
    clockSettings.position,
    clockSettings.size,
    clockSettings.style,
    glassHeight,
    clockSettings.showDate,
    clockSettings.showSeconds,
    settings.desktop.lyrics.position,
    settings.desktop.lyrics.size,
  ]);

  const dateFontSize = `max(16px, calc(var(--desktop-vw, 1vw) * 1.6))`;
  const topPosition = resolvedBox.topCss;
  const leftPosition = resolvedBox.leftCss;
  const blockTransform =
    resolvedBox.anchorY === 'top' ? 'translate(-50%, 0)' : 'translate(-50%, -50%)';
  const isArtwork = clockSettings.color === 'artwork';

  // Report rendered bounds (relative to parent CSS coordinates) for layout overlap & floating list placement
  useLayoutEffect(() => {
    if (!onBoundsChange) return;
    if (!isEnabled) {
      if (lastReportedBoundsRef.current !== null) {
        lastReportedBoundsRef.current = null;
        onBoundsChange(null);
      }
      return;
    }

    const measure = () => {
      const el = clockBoxRef.current;
      const parent = el?.offsetParent as HTMLElement | null;
      if (!el || !parent) return;
      const parentCssH = parent.clientHeight || window.innerHeight;
      const parentRectH = parent.getBoundingClientRect().height;
      const scaleFactor =
        parentRectH > 0 && parentCssH > 0 ? parentCssH / parentRectH : 1;
      const rect = el.getBoundingClientRect();
      const width = Math.round(rect.width * scaleFactor);
      const height = Math.round(rect.height * scaleFactor);
      if (width <= 0 || height <= 0) return;

      const topPct = parseFloat(topPosition) || (isLeft ? 10 : 50);
      const top =
        resolvedBox.anchorY === 'top'
          ? Math.round(parentCssH * (topPct / 100))
          : Math.round(parentCssH * (topPct / 100) - height * 0.5);
      const bottom = top + height;

      const prev = lastReportedBoundsRef.current;
      if (
        prev &&
        Math.abs(prev.top - top) <= 1 &&
        Math.abs(prev.bottom - bottom) <= 1 &&
        Math.abs(prev.width - width) <= 1 &&
        Math.abs(prev.height - height) <= 1
      ) {
        return;
      }
      const next: ClockBounds = { top, bottom, width, height };
      lastReportedBoundsRef.current = next;
      onBoundsChange(next);
    };

    measure();
    const ro =
      typeof ResizeObserver !== 'undefined' && clockBoxRef.current
        ? new ResizeObserver(measure)
        : null;
    if (ro && clockBoxRef.current) {
      ro.observe(clockBoxRef.current);
      if (clockBoxRef.current.offsetParent instanceof Element) {
        ro.observe(clockBoxRef.current.offsetParent);
      }
    }
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [
    onBoundsChange,
    isLeft,
    isEnabled,
    isGlass,
    glassHeight,
    glassWeight,
    clockSettings.size,
    clockSettings.showDate,
    clockSettings.showSeconds,
    clockSettings.format,
    topPosition,
    resolvedBox.anchorY,
    viewportWidth,
    viewportHeight,
  ]);

  return (
    <>
      <style>{`
        @keyframes lazyice-digit-in {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes lazyice-digit-out {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes lazyice-art-fade-out {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
      `}</style>

      {/* Clock Block */}
      <div
        ref={clockBoxRef}
        className="pointer-events-none absolute"
        style={{
          left: leftPosition,
          top: topPosition,
          transform: blockTransform,
          opacity: isEnabled ? 1 : 0,
          transition: disablePositionTransition
            ? 'opacity 600ms ease-out'
            : 'opacity 600ms ease-out, top 450ms ease-out, left 450ms ease-out, transform 450ms ease-out',
        }}
      >
        <div className="relative">
          <ClockTextContent
            dateStr={dateStr}
            shortDateStr={shortDateStr}
            hours={timeParts.hours}
            minutes={timeParts.minutes}
            seconds={timeParts.seconds}
            period={timeParts.period}
            showDate={clockSettings.showDate}
            showSeconds={clockSettings.showSeconds}
            isArtwork={isArtwork}
            isGlass={isGlass}
            glassHeight={glassHeight}
            glassWeight={glassWeight}
            topColor={targetArt.top}
            bottomColor={targetArt.bottom}
            glowColor={targetArt.glow}
            timeFontSize={timeFontSize}
            dateFontSize={dateFontSize}
          />

          {isArtwork && prevArt && (
            <div
              key={`art-out-${prevArt.key}`}
              className="pointer-events-none absolute inset-0"
              style={{
                animation: 'lazyice-art-fade-out 1200ms ease-out forwards',
              }}
            >
              <ClockTextContent
                dateStr={dateStr}
                shortDateStr={shortDateStr}
                hours={timeParts.hours}
                minutes={timeParts.minutes}
                seconds={timeParts.seconds}
                period={timeParts.period}
                showDate={clockSettings.showDate}
                showSeconds={clockSettings.showSeconds}
                isArtwork={true}
                isGlass={isGlass}
                glassHeight={glassHeight}
                glassWeight={glassWeight}
                topColor={prevArt.top}
                bottomColor={prevArt.bottom}
                glowColor={prevArt.glow}
                timeFontSize={timeFontSize}
                dateFontSize={dateFontSize}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
};

const WALLPAPER_SILENCE_FADE_MS = 10000;

const DesktopWallpaper: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { track, playing, beatRef, settings } = useEngine();
  const wallpaper = settings.desktop.wallpaper;

  const pausedAtRef = useRef<number>(performance.now());
  const [silentTooLong, setSilentTooLong] = useState<boolean>(false);

  useEffect(() => {
    if (wallpaper === 'off') {
      setSilentTooLong(false);
      return;
    }

    if (!track || playing) {
      setSilentTooLong(false);
      return;
    }

    pausedAtRef.current = performance.now();
    const check = () => {
      const now = performance.now();
      const lastBeat = beatRef.current.lastReceivedAt;
      const silenceAnchor = lastBeat > 0 ? lastBeat : pausedAtRef.current;
      if (now - silenceAnchor >= WALLPAPER_SILENCE_FADE_MS) {
        setSilentTooLong(true);
      }
    };

    check();
    const timer = window.setInterval(check, 500);
    return () => window.clearInterval(timer);
  }, [wallpaper, track, playing, beatRef]);

  if (wallpaper === 'off') {
    return null;
  }

  const visible = Boolean(track) && !silentTooLong;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden transition-opacity duration-[1200ms] ease-out"
      style={{ opacity: visible ? 1 : 0 }}
      aria-hidden="true"
    >
      <ArtworkBackground paused={!playing} opaqueBase={false} />
      {!embedded && <VideoClipBackground enabled={wallpaper === 'video' && Boolean(track)} />}
    </div>
  );
};

export const Desktop: React.FC<DesktopProps> = ({
  embedded = false,
  virtualWidth,
  virtualHeight,
}) => {
  const { settings } = useEngine();
  const reducedMotion = usePrefersReducedMotion();
  const [lyricsVisible, setLyricsVisible] = useState(false);
  const [clockBounds, setClockBounds] = useState<ClockBounds | null>(null);
  const { width: viewportWidth, height: viewportHeight } = useViewportSize(
    virtualWidth,
    virtualHeight
  );

  const effectiveStyle: DesktopLyricsStyle = reducedMotion
    ? 'classic'
    : settings.desktop.lyrics.style;
  const cinemaBarsVisible = effectiveStyle === 'cinema' && lyricsVisible;

  const layout = useMemo(
    () =>
      resolveLayout({
        surface: 'desktop',
        viewportWidth,
        viewportHeight,
        clockEnabled: settings.desktop.clock.enabled,
        clockPosition: settings.desktop.clock.position,
        clockSize: settings.desktop.clock.size,
        clockStyle: settings.desktop.clock.style,
        clockHeightPct: settings.desktop.clock.height,
        clockShowDate: settings.desktop.clock.showDate,
        clockShowSeconds: settings.desktop.clock.showSeconds,
        clockMeasuredBounds: clockBounds,
        lyricsEnabled: settings.desktop.lyrics.enabled,
        lyricsPosition: settings.desktop.lyrics.position,
        lyricsSize: settings.desktop.lyrics.size,
      }),
    [
      viewportWidth,
      viewportHeight,
      settings.desktop.clock.enabled,
      settings.desktop.clock.position,
      settings.desktop.clock.size,
      settings.desktop.clock.style,
      settings.desktop.clock.height,
      settings.desktop.clock.showDate,
      settings.desktop.clock.showSeconds,
      clockBounds,
      settings.desktop.lyrics.enabled,
      settings.desktop.lyrics.position,
      settings.desktop.lyrics.size,
    ]
  );

  const cssVars = useMemo(() => {
    const style: React.CSSProperties & Record<string, string> = {};
    if (embedded && typeof virtualWidth === 'number' && virtualWidth > 0) {
      style['--desktop-vw'] = `${virtualWidth / 100}px`;
    }
    if (embedded && typeof virtualHeight === 'number' && virtualHeight > 0) {
      style['--desktop-vh'] = `${virtualHeight / 100}px`;
    }
    return style;
  }, [embedded, virtualWidth, virtualHeight]);

  return (
    <div
      className={`pointer-events-none ${embedded ? 'absolute' : 'fixed'} inset-0 h-full w-full overflow-hidden select-none`}
      style={cssVars}
      aria-hidden="true"
    >
      <DesktopWallpaper embedded={embedded} />
      <CinemaLetterboxBars visible={cinemaBarsVisible} zIndexClass="z-[15]" />
      <div className="pointer-events-none absolute inset-0 z-10">
        <DesktopClock
          layoutBox={layout.clock}
          virtualWidth={virtualWidth}
          virtualHeight={virtualHeight}
          onBoundsChange={setClockBounds}
        />
        <GiantLyrics
          layoutBox={layout.lyrics}
          virtualWidth={virtualWidth}
          virtualHeight={virtualHeight}
          onLyricsVisibleChange={setLyricsVisible}
        />
      </div>
    </div>
  );
};

const LYRICS_PAUSE_HIDE_MS = 3000;
const LYRICS_INSTRUMENTAL_GAP_MS = 4000;
const LYRICS_MAX_LINE_DURATION_MS = 6000;
const SILENCE_THRESHOLD_MS = 100;
const MIN_FIT_SCALE = 0.4;
const SAFETY_SHRINK_FACTOR = 0.94;
const MAX_SAFETY_ITERATIONS = 20;
const LYRICS_EDGE_MARGIN_PX = 16;
const MAX_LYRICS_VIEWPORT_H_FRAC = 0.46;

const GIANT_LYRICS_VW: Record<DesktopLyricsSize, number> = {
  large: 4.5,
  huge: 6.5,
  giant: 9,
};

export interface GiantLyricsProps {
  enabledOverride?: boolean;
  layoutBox?: LayoutBox;
  virtualWidth?: number;
  virtualHeight?: number;
  disablePositionTransition?: boolean;
  onLyricsVisibleChange?: (visible: boolean) => void;
}

export const GiantLyrics: React.FC<GiantLyricsProps> = ({
  enabledOverride,
  layoutBox,
  virtualWidth,
  virtualHeight,
  disablePositionTransition = false,
  onLyricsVisibleChange,
}) => {
  const { track, palette, playing, playbackRef, beatRef, lyrics, settings } = useEngine();
  const lyricsSettings = settings.desktop.lyrics;
  const clockSettings = settings.desktop.clock;
  const { width: viewportWidth, height: viewportHeight } = useViewportSize(
    virtualWidth,
    virtualHeight
  );
  const isEnabled = enabledOverride !== undefined ? enabledOverride : lyricsSettings.enabled;
  const reducedMotion = usePrefersReducedMotion();
  const installedFonts = useInstalledLyricsFonts();
  const effectiveStyle: DesktopLyricsStyle = reducedMotion ? 'classic' : lyricsSettings.style;
  const fontCss = useMemo(
    () => resolveLyricsFontCss(lyricsSettings.font, lyricsSettings.italic, installedFonts),
    [lyricsSettings.font, lyricsSettings.italic, installedFonts]
  );

  const [pausedTooLong, setPausedTooLong] = useState(false);
  const [inGap, setInGap] = useState(true);
  const [inCountdown, setInCountdown] = useState(false);
  const [displaySlot, setDisplaySlot] = useState<ActiveLyricSlot | null>(null);
  const [exitingSlot, setExitingSlot] = useState<ActiveLyricSlot | null>(null);
  const [titleCard, setTitleCard] = useState<{
    key: string;
    title: string;
    artist: string;
    phase: 'in' | 'out';
  } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const measureWrapperRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const styleRefsRef = useRef(createLyricStyleRefs());
  const activeSlotRef = useRef<ActiveLyricSlot | null>(null);
  const lineKeyRef = useRef(0);
  const swapTimerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const lastTrackKeyRef = useRef<string | null>(null);
  const titleStartedAtRef = useRef<number>(0);
  const titleExitTimerRef = useRef<number | null>(null);
  const titleCardRef = useRef(titleCard);
  titleCardRef.current = titleCard;
  const smoothedBassRef = useRef(0);
  const settingsRef = useRef(lyricsSettings);
  settingsRef.current = lyricsSettings;
  const styleRef = useRef<DesktopLyricsStyle>(effectiveStyle);
  styleRef.current = effectiveStyle;
  const dominantColorRef = useRef(getDominantColor(palette));
  dominantColorRef.current = getDominantColor(palette);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const trackRef = useRef(track);
  trackRef.current = track;
  const lyricsRef = useRef(lyrics);
  lyricsRef.current = lyrics;

  const [resizeTick, setResizeTick] = useState(0);
  const [fontTick, setFontTick] = useState(0);
  const [activeHalf, setActiveHalf] = useState<0 | 1>(0);
  const activeHalfRef = useRef<0 | 1>(0);
  const [fitMetrics, setFitMetrics] = useState<{
    key: number;
    scale: number;
    splitHalf: boolean;
    firstScale: number;
    secondScale: number;
  }>({ key: -1, scale: 1, splitHalf: false, firstScale: 1, secondScale: 1 });
  const fitSplitRef = useRef<{ key: number; splitHalf: boolean }>({
    key: -1,
    splitHalf: false,
  });
  const safetyGuardRef = useRef<{ sig: string; count: number }>({ sig: '', count: 0 });
  const effectiveSlotRef = useRef<ActiveLyricSlot | null>(null);

  // Refit when webfonts / local fonts finish loading (§5.8)
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts) {
      return;
    }
    let cancelled = false;
    const bump = () => {
      if (!cancelled) setFontTick((t) => t + 1);
    };
    document.fonts.ready.then(bump).catch(() => {});
    document.fonts.addEventListener?.('loadingdone', bump);
    return () => {
      cancelled = true;
      document.fonts.removeEventListener?.('loadingdone', bump);
    };
  }, [lyricsSettings.font, lyricsSettings.italic]);

  // Recompute fitted lyric scale on container/window resize
  useEffect(() => {
    const onResize = () => setResizeTick((t) => t + 1);
    window.addEventListener('resize', onResize);
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      return () => window.removeEventListener('resize', onResize);
    }
    let lastW = el.clientWidth;
    let lastH = el.clientHeight;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = entry.contentRect.width;
      const h = entry.contentRect.height;
      if (Math.abs(w - lastW) > 1 || Math.abs(h - lastH) > 1) {
        lastW = w;
        lastH = h;
        setResizeTick((t) => t + 1);
      }
    });
    ro.observe(el);
    return () => {
      window.removeEventListener('resize', onResize);
      ro.disconnect();
    };
  }, []);

  // Hide after >3s paused
  useEffect(() => {
    if (playing) {
      setPausedTooLong(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setPausedTooLong(true);
    }, LYRICS_PAUSE_HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [playing]);

  // Clear pending timers helper
  const clearLineTimers = () => {
    if (swapTimerRef.current !== null) {
      window.clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  };

  // Reset style DOM refs cleanly whenever style or displayed half changes
  useEffect(() => {
    resetLyricStyleWordRefs(styleRefsRef.current);
    styleRefsRef.current.lastLineKey = -1;
    styleRefsRef.current.onsetPulse = 0;
    styleRefsRef.current.glitchUntil = 0;
  }, [effectiveStyle, activeHalf]);

  // Reset immediately when track changes or lyrics arrive empty (two-step track change)
  useEffect(() => {
    clearLineTimers();
    activeSlotRef.current = null;
    effectiveSlotRef.current = null;
    fitSplitRef.current = { key: -1, splitHalf: false };
    activeHalfRef.current = 0;
    setActiveHalf(0);
    setDisplaySlot(null);
    setExitingSlot(null);
    setInGap(true);
    setInCountdown(false);
    resetLyricStyleWordRefs(styleRefsRef.current);
    styleRefsRef.current.lastLineKey = -1;
  }, [track?.title, lyrics.synced, lyrics.instrumental, lyrics.lines.length]);

  const clearTitleExitTimer = () => {
    if (titleExitTimerRef.current !== null) {
      window.clearTimeout(titleExitTimerRef.current);
      titleExitTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearLineTimers();
      clearTitleExitTimer();
    };
  }, []);

  // Title card trigger on new track start (§5.8.2)
  const trackKey = track ? `${track.title}||${track.artist}||${track.album}` : null;
  useEffect(() => {
    if (!trackKey || !trackRef.current) {
      lastTrackKeyRef.current = null;
      clearTitleExitTimer();
      setTitleCard(null);
      return;
    }

    if (!isEnabled || !lyricsSettings.showTitle) {
      clearTitleExitTimer();
      setTitleCard(null);
      if (trackKey !== lastTrackKeyRef.current) {
        lastTrackKeyRef.current = trackKey;
      }
      return;
    }

    if (trackKey !== lastTrackKeyRef.current) {
      lastTrackKeyRef.current = trackKey;
      clearTitleExitTimer();
      const activeTrack = trackRef.current;
      const posMs = getInterpolatedPositionMs(playbackRef.current, activeTrack.durationMs);
      if (posMs <= 4500) {
        titleStartedAtRef.current = performance.now();
        setTitleCard({
          key: trackKey,
          title: activeTrack.title,
          artist: activeTrack.artist,
          phase: 'in',
        });
      } else {
        setTitleCard(null);
      }
    }
  }, [trackKey, isEnabled, lyricsSettings.showTitle, playbackRef]);

  // Title card exit scheduler: leave >= 400 ms before first lyric line, or after 3 s without lyrics
  const titleCardActiveKey = titleCard?.key ?? null;
  useEffect(() => {
    if (!titleCardActiveKey) return;

    const triggerExit = (cardKey: string, immediate: boolean) => {
      if (immediate) {
        clearTitleExitTimer();
        setTitleCard((curr) => (curr && curr.key === cardKey ? null : curr));
        return;
      }
      const current = titleCardRef.current;
      if (!current || current.key !== cardKey || current.phase === 'out') return;
      setTitleCard({ ...current, phase: 'out' });
      clearTitleExitTimer();
      titleExitTimerRef.current = window.setTimeout(() => {
        titleExitTimerRef.current = null;
        setTitleCard((curr) => (curr && curr.key === cardKey ? null : curr));
      }, 400);
    };

    const evaluate = () => {
      const current = titleCardRef.current;
      if (!current || current.key !== titleCardActiveKey) return;

      const activeTrack = trackRef.current;
      if (!activeTrack) {
        triggerExit(current.key, true);
        return;
      }

      const elapsed = performance.now() - titleStartedAtRef.current;
      const posMs = getInterpolatedPositionMs(playbackRef.current, activeTrack.durationMs);
      const currentLyrics = lyricsRef.current;
      const hasSynced =
        currentLyrics.synced && !currentLyrics.instrumental && currentLyrics.lines.length > 0;

      if (hasSynced) {
        const firstLine = currentLyrics.lines.find((line) => line.text.trim().length > 0);
        if (firstLine) {
          if (posMs >= firstLine.timeMs - 400) {
            triggerExit(current.key, true);
          } else if (posMs >= firstLine.timeMs - 800) {
            triggerExit(current.key, false);
          }
          return;
        }
      }

      if (elapsed >= 3000) {
        triggerExit(current.key, false);
      }
    };

    evaluate();
    const intervalId = window.setInterval(evaluate, 80);
    return () => window.clearInterval(intervalId);
  }, [titleCardActiveKey, playbackRef]);

  // Single rAF loop: tracks extrapolated position, drives style DOM refs & bass glow (0 React state per frame)
  useEffect(() => {
    if (!track || !lyrics.synced || lyrics.instrumental || lyrics.lines.length === 0 || !isEnabled) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let lastLineIndex = -99;
    let lastGapState = true;
    let lastCountdownState = false;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const posMs = getInterpolatedPositionMs(playbackRef.current, track.durationMs);
      const leadPosMs = posMs + LYRICS_LEAD_MS;
      const lines = lyrics.lines;
      const currentStyle = styleRef.current;

      let idx = -1;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].timeMs <= leadPosMs) {
          idx = i;
        } else {
          break;
        }
      }

      let realIdx = -1;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].timeMs <= posMs) {
          realIdx = i;
        } else {
          break;
        }
      }

      const countdownGap = findCountdownGap(lines, posMs);
      const countdownNow = Boolean(countdownGap && countdownGap.active);

      // Instrumental gap >= 6s -> show 3 countdown dots; 4-6s -> hide cleanly (real posMs)
      let gapNow = false;
      if (countdownNow) {
        gapNow = true;
      } else if (idx === -1) {
        gapNow = true;
      } else {
        const current = lines[idx];
        if (!current.text || current.text.trim().length === 0) {
          gapNow = true;
        } else if (realIdx >= 0 && realIdx === idx) {
          const realCurrent = lines[realIdx];
          const realNext = lines[realIdx + 1];
          if (realNext && realNext.timeMs - realCurrent.timeMs > LYRICS_INSTRUMENTAL_GAP_MS) {
            const lingerMs = Math.min(3400, realNext.timeMs - realCurrent.timeMs - 600);
            if (posMs - realCurrent.timeMs > lingerMs && realNext.timeMs - posMs > 150) {
              gapNow = true;
            }
          }
        }
      }

      if (countdownNow !== lastCountdownState) {
        lastCountdownState = countdownNow;
        setInCountdown(countdownNow);
      }

      if (gapNow !== lastGapState) {
        lastGapState = gapNow;
        setInGap(gapNow);
      }

      const exitDurationMs =
        currentStyle === 'typewriter' ? LYRICS_TYPEWRITER_EXIT_MS : LYRICS_EXIT_MS;

      // Line transition only when line index actually changes
      if (idx !== lastLineIndex) {
        lastLineIndex = idx;

        if (idx >= 0 && lines[idx] && lines[idx].text.trim().length > 0) {
          const current = lines[idx];
          const next = lines[idx + 1];
          const rawGap = next
            ? next.timeMs - current.timeMs
            : Math.max(2500, (track.durationMs || current.timeMs + 4000) - current.timeMs);
          const durationMs = Math.min(LYRICS_MAX_LINE_DURATION_MS, Math.max(800, rawGap));
          const words = current.text.trim().split(/\s+/).filter(Boolean);

          lineKeyRef.current += 1;
          const nextSlot: ActiveLyricSlot = {
            index: idx,
            text: current.text.trim(),
            words,
            startMs: current.timeMs,
            durationMs,
            key: lineKeyRef.current,
          };

          const prevSlot = activeSlotRef.current;
          clearLineTimers();

          if (prevSlot && !gapNow) {
            const exitSlot: ActiveLyricSlot =
              currentStyle === 'spread'
                ? {
                    ...prevSlot,
                    exitSpreadOffsets: measureSpreadExitOffsets(
                      styleRefsRef.current,
                      prevSlot.words.length
                    ),
                  }
                : prevSlot;

            setExitingSlot(exitSlot);
            setDisplaySlot(null);
            activeSlotRef.current = null;
            effectiveSlotRef.current = null;
            activeHalfRef.current = 0;
            setActiveHalf(0);
            resetLyricStyleWordRefs(styleRefsRef.current);

            const arrivalDelay = Math.min(exitDurationMs, Math.floor(durationMs * 0.25));
            swapTimerRef.current = window.setTimeout(() => {
              swapTimerRef.current = null;
              activeHalfRef.current = 0;
              setActiveHalf(0);
              activeSlotRef.current = nextSlot;
              setDisplaySlot(nextSlot);
            }, arrivalDelay);

            exitTimerRef.current = window.setTimeout(() => {
              exitTimerRef.current = null;
              setExitingSlot((curr) => (curr && curr.key === prevSlot.key ? null : curr));
            }, exitDurationMs);
          } else {
            activeHalfRef.current = 0;
            setActiveHalf(0);
            activeSlotRef.current = nextSlot;
            setDisplaySlot(nextSlot);
          }
        } else {
          const prevSlot = activeSlotRef.current;
          if (prevSlot) {
            clearLineTimers();
            const exitSlot: ActiveLyricSlot =
              currentStyle === 'spread'
                ? {
                    ...prevSlot,
                    exitSpreadOffsets: measureSpreadExitOffsets(
                      styleRefsRef.current,
                      prevSlot.words.length
                    ),
                  }
                : prevSlot;
            setExitingSlot(exitSlot);
            setDisplaySlot(null);
            activeSlotRef.current = null;
            resetLyricStyleWordRefs(styleRefsRef.current);
            exitTimerRef.current = window.setTimeout(() => {
              exitTimerRef.current = null;
              setExitingSlot((curr) => (curr && curr.key === prevSlot.key ? null : curr));
            }, exitDurationMs);
          }
        }
      }

      // Compute beat snapshot once for glow and reactive lyrics styles
      const beat = beatRef.current;
      const isSilent =
        !playingRef.current || beat.lastReceivedAt === 0 || now - beat.lastReceivedAt > SILENCE_THRESHOLD_MS;
      const targetBass = isSilent ? 0 : beat.bass;
      const rate = targetBass > smoothedBassRef.current ? 16 : 6;
      smoothedBassRef.current += (targetBass - smoothedBassRef.current) * (1 - Math.exp(-dt * rate));
      const bass = smoothedBassRef.current;

      // Direct DOM updates for active style (0 React re-renders; half split flips at most once per line)
      const baseSlot = activeSlotRef.current;
      if (baseSlot && baseSlot.words.length > 0) {
        const splitInfo = fitSplitRef.current;
        if (splitInfo.key === baseSlot.key && splitInfo.splitHalf) {
          const desiredHalf: 0 | 1 =
            posMs >= baseSlot.startMs + baseSlot.durationMs * 0.5 ? 1 : 0;
          if (desiredHalf !== activeHalfRef.current) {
            activeHalfRef.current = desiredHalf;
            setActiveHalf(desiredHalf);
            return;
          }
        }
        const targetSlot = effectiveSlotRef.current ?? baseSlot;
        if (targetSlot.words.length > 0) {
          updateLyricStyleFrame({
            refs: styleRefsRef.current,
            slot: targetSlot,
            style: currentStyle,
            posMs,
            now,
            dt,
            bass,
            onsetCounter: beat.onsetCounter,
            isSilent,
            isArtworkColor: settingsRef.current.color === 'artwork',
            dominantColor: dominantColorRef.current,
            accentWords: settingsRef.current.accentWords,
          });
        }
      }

      // Direct DOM update for soft glow swelling gently with bass (opacity/transform only)
      const glowEl = glowRef.current;
      if (glowEl) {
        const scale = 1 + bass * 0.14;
        const opacity = 0.24 + bass * 0.22;
        glowEl.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
        glowEl.style.opacity = opacity.toFixed(3);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [track, lyrics, isEnabled, playbackRef, beatRef]);

  const artGradient = useMemo(
    () => computeArtworkGradient(palette, Boolean(track)),
    [palette, track]
  );

  const dominantColor = getDominantColor(palette);

  const showTitleCard =
    isEnabled &&
    lyricsSettings.showTitle &&
    Boolean(track) &&
    Boolean(titleCard) &&
    !pausedTooLong;

  const showInstrumental =
    !showTitleCard &&
    isEnabled &&
    Boolean(track) &&
    lyrics.instrumental &&
    !pausedTooLong;

  const showCountdown =
    !showTitleCard &&
    isEnabled &&
    Boolean(track) &&
    !lyrics.instrumental &&
    lyrics.synced &&
    lyrics.lines.length > 0 &&
    !pausedTooLong &&
    inCountdown;

  const shouldShow =
    showTitleCard ||
    showInstrumental ||
    showCountdown ||
    (isEnabled &&
      Boolean(track) &&
      !lyrics.instrumental &&
      lyrics.synced &&
      lyrics.lines.length > 0 &&
      !pausedTooLong &&
      !inGap);

  useEffect(() => {
    onLyricsVisibleChange?.(shouldShow);
  }, [shouldShow, onLyricsVisibleChange]);

  useEffect(() => {
    return () => {
      onLyricsVisibleChange?.(false);
    };
  }, [onLyricsVisibleChange]);

  const resolvedBox = useMemo<LayoutBox>(() => {
    if (layoutBox) return layoutBox;
    return resolveLayout({
      surface: 'desktop',
      viewportWidth,
      viewportHeight,
      clockEnabled: clockSettings.enabled,
      clockPosition: clockSettings.position,
      clockSize: clockSettings.size,
      clockStyle: clockSettings.style,
      clockHeightPct: clockSettings.height,
      clockShowDate: clockSettings.showDate,
      clockShowSeconds: clockSettings.showSeconds,
      lyricsEnabled: isEnabled,
      lyricsPosition: lyricsSettings.position,
      lyricsSize: lyricsSettings.size,
    }).lyrics;
  }, [
    layoutBox,
    viewportWidth,
    viewportHeight,
    clockSettings.enabled,
    clockSettings.position,
    clockSettings.size,
    clockSettings.style,
    clockSettings.height,
    clockSettings.showDate,
    clockSettings.showSeconds,
    isEnabled,
    lyricsSettings.position,
    lyricsSettings.size,
  ]);

  const sizeVw = GIANT_LYRICS_VW[lyricsSettings.size] ?? GIANT_LYRICS_VW.huge;
  // Cap base font size relative to viewport; fitting shrinks further down to 40% to guarantee 0 clipping (§5.8)
  const fontSize = `min(calc(var(--desktop-vw, 1vw) * ${sizeVw}), calc(var(--desktop-vh, 1vh) * 14.5))`;
  const isArtwork = lyricsSettings.color === 'artwork';

  // Measure each line once with a hidden copy matching exact display styles (§5.8):
  // - One shared row builder (buildLyricRows) for measure and LyricLineRenderer
  // - 6% side margin inside the box for beat pulse and word effects
  // - 'line': max 3 centred rows; 'stack': max 5 centred rows
  // - Shrink step by step down to 40% until every row fits box width & 46% window height
  // - Else split into first half / second half at mid-line
  useLayoutEffect(() => {
    const measureEl = measureRef.current;
    const measureWrapper = measureWrapperRef.current;
    const slot = displaySlot;
    if (!measureEl || !measureWrapper || !slot || !slot.text) {
      return;
    }

    const isCinema = effectiveStyle === 'cinema';
    const isTypewriter = effectiveStyle === 'typewriter';
    const isStack = lyricsSettings.layout === 'stack';
    const lineHeightRatio = isStack ? 1.05 : isCinema ? 1.24 : 1.18;

    const baseContainerStyle = buildContainerTextStyle(
      effectiveStyle,
      fontSize,
      lyricsSettings.uppercase,
      isArtwork,
      lyricsSettings.font,
      lyricsSettings.italic,
      lyricsSettings.layout,
      installedFonts,
      1
    );
    const wordBoxStyle = getLyricWordBoxStyle(isStack, effectiveStyle);

    measureEl.style.fontFamily = baseContainerStyle.fontFamily ?? fontCss.fontFamily;
    measureEl.style.fontStyle = baseContainerStyle.fontStyle ?? fontCss.fontStyle;
    measureEl.style.fontSize = String(baseContainerStyle.fontSize ?? fontSize);
    measureEl.style.fontWeight = String(baseContainerStyle.fontWeight ?? fontCss.fontWeight);
    measureEl.style.letterSpacing = String(baseContainerStyle.letterSpacing ?? '-0.01em');
    measureEl.style.lineHeight = String(lineHeightRatio);
    measureEl.style.textAlign = 'center';
    measureEl.style.textTransform = lyricsSettings.uppercase ? 'uppercase' : 'none';
    measureEl.style.display = 'block';
    measureEl.style.overflow = 'visible';
    measureEl.style.overflowWrap = 'normal';
    measureEl.style.wordBreak = 'normal';
    measureEl.style.padding = String(baseContainerStyle.padding ?? '0');
    measureEl.style.margin = String(baseContainerStyle.margin ?? '0');

    const wrapperCs = window.getComputedStyle(measureWrapper);
    const wrapperPadL = parseFloat(wrapperCs.paddingLeft) || 0;
    const wrapperPadR = parseFloat(wrapperCs.paddingRight) || 0;
    const usableWidth = Math.max(0, measureWrapper.clientWidth - wrapperPadL - wrapperPadR);
    if (usableWidth <= 0) return;

    const basePx = parseFloat(window.getComputedStyle(measureEl).fontSize);
    if (!Number.isFinite(basePx) || basePx <= 0) return;

    const maxViewportH =
      layoutBox?.maxHeight && layoutBox.maxHeight > 0
        ? layoutBox.maxHeight
        : viewportHeight > 0
          ? viewportHeight * MAX_LYRICS_VIEWPORT_H_FRAC
          : Number.POSITIVE_INFINITY;

    const bestFitScaleForWords = (words: string[]): { fits: boolean; scale: number } => {
      const { rows, maxRows, exceedsMaxRows } = buildLyricRows(words, lyricsSettings.layout);
      if (exceedsMaxRows || rows.length > maxRows) {
        return { fits: false, scale: MIN_FIT_SCALE };
      }

      const accentIdx = lyricsSettings.accentWords ? findAccentWordIndex(words) : -1;
      const rowEls: HTMLDivElement[] = [];

      const applyWordBox = (el: HTMLElement, isAccent: boolean) => {
        if (isCinema) {
          if (isAccent) el.style.fontSize = '1.08em';
          return;
        }
        el.style.display = 'inline-block';
        if (isAccent) {
          el.style.fontSize = '1.08em';
        }
        if (wordBoxStyle.padding) el.style.padding = String(wordBoxStyle.padding);
        if (wordBoxStyle.margin) el.style.margin = String(wordBoxStyle.margin);
        if (wordBoxStyle.paddingInline) {
          el.style.paddingInline = String(wordBoxStyle.paddingInline);
        }
        if (wordBoxStyle.marginInline) {
          el.style.marginInline = String(wordBoxStyle.marginInline);
        }
      };

      const buildWordNode = (word: string, wordIdx: number): HTMLElement => {
        const isAccent = wordIdx === accentIdx;
        if (isTypewriter) {
          const wordWrap = document.createElement('span');
          wordWrap.style.display = 'inline-block';
          wordWrap.style.whiteSpace = 'nowrap';
          for (const ch of Array.from(word)) {
            const charSpan = document.createElement('span');
            charSpan.textContent = ch;
            applyWordBox(charSpan, isAccent);
            wordWrap.appendChild(charSpan);
          }
          return wordWrap;
        }
        const span = document.createElement('span');
        span.textContent = word;
        applyWordBox(span, isAccent);
        return span;
      };

      measureEl.textContent = '';
      let cursor = 0;
      for (const row of rows) {
        const rowDiv = document.createElement('div');
        rowDiv.style.display = 'block';
        rowDiv.style.textAlign = 'center';
        rowDiv.style.lineHeight = String(lineHeightRatio);
        rowDiv.style.overflow = 'visible';
        rowDiv.style.whiteSpace = isStack ? 'nowrap' : 'normal';
        row.forEach((word, k) => {
          rowDiv.appendChild(buildWordNode(word, cursor++));
          if (k < row.length - 1) {
            rowDiv.appendChild(document.createTextNode(' '));
          }
        });
        measureEl.appendChild(rowDiv);
        rowEls.push(rowDiv);
      }

      const fitsAt = (scale: number): boolean => {
        measureEl.style.fontSize = `${basePx * scale}px`;
        const cs = window.getComputedStyle(measureEl);
        const padTop = parseFloat(cs.paddingTop) || 0;
        const padBottom = parseFloat(cs.paddingBottom) || 0;
        const contentH = Math.max(0, measureEl.offsetHeight - padTop - padBottom);
        const lh = parseFloat(cs.lineHeight) || basePx * scale * lineHeightRatio;

        if (contentH > maxViewportH) return false;
        for (const rowDiv of rowEls) {
          if (rowDiv.scrollWidth > usableWidth) return false;
        }
        if (measureEl.scrollWidth > usableWidth + 0.5) return false;

        if (isStack) {
          if (rowEls.length > MAX_STACK_ROWS) return false;
          if (contentH > lh * (MAX_STACK_ROWS + 0.25) + 4) return false;
          return true;
        }
        // 'line': up to 3 centred wrapped rows
        if (contentH > lh * (MAX_LINE_ROWS + 0.18) + 4) return false;
        return true;
      };

      if (fitsAt(1)) {
        return { fits: true, scale: 1 };
      }
      if (!fitsAt(MIN_FIT_SCALE)) {
        return { fits: false, scale: MIN_FIT_SCALE };
      }
      // Step down smoothly from 100% toward 40%
      let best = MIN_FIT_SCALE;
      for (let s = 0.98; s >= MIN_FIT_SCALE - 0.001; s -= 0.02) {
        const clamped = Math.max(MIN_FIT_SCALE, s);
        if (fitsAt(clamped)) {
          best = clamped;
          break;
        }
      }
      return { fits: true, scale: best };
    };

    const fullFit = bestFitScaleForWords(slot.words);
    let nextScale = fullFit.scale;
    let splitHalf = false;
    let firstScale = fullFit.scale;
    let secondScale = fullFit.scale;

    if (!fullFit.fits && slot.words.length >= 2) {
      const mid = Math.ceil(slot.words.length / 2);
      const firstFit = bestFitScaleForWords(slot.words.slice(0, mid));
      const secondFit = bestFitScaleForWords(slot.words.slice(mid));
      splitHalf = true;
      nextScale = MIN_FIT_SCALE;
      firstScale = Math.max(MIN_FIT_SCALE, firstFit.scale);
      secondScale = Math.max(MIN_FIT_SCALE, secondFit.scale);
    }

    measureEl.textContent = '';

    fitSplitRef.current = { key: slot.key, splitHalf };
    if (activeSlotRef.current && activeSlotRef.current.key === slot.key) {
      activeSlotRef.current.fitScale = nextScale;
      activeSlotRef.current.overflowsAtMin = false;
    }
    styleRefsRef.current.spreadMeasuredKey = -1;

    setFitMetrics((prev) => {
      if (
        prev.key === slot.key &&
        prev.splitHalf === splitHalf &&
        Math.abs(prev.scale - nextScale) < 0.002 &&
        Math.abs(prev.firstScale - firstScale) < 0.002 &&
        Math.abs(prev.secondScale - secondScale) < 0.002
      ) {
        return prev;
      }
      return { key: slot.key, scale: nextScale, splitHalf, firstScale, secondScale };
    });
  }, [
    displaySlot,
    fontSize,
    effectiveStyle,
    isArtwork,
    lyricsSettings.uppercase,
    lyricsSettings.layout,
    lyricsSettings.accentWords,
    lyricsSettings.font,
    lyricsSettings.italic,
    installedFonts,
    fontCss.fontFamily,
    fontCss.fontStyle,
    fontCss.fontWeight,
    viewportWidth,
    viewportHeight,
    layoutBox?.leftCss,
    layoutBox?.topCss,
    layoutBox?.widthCss,
    layoutBox?.maxHeight,
    resizeTick,
    fontTick,
  ]);

  const isSplitActive =
    Boolean(displaySlot) && fitMetrics.key === displaySlot?.key && fitMetrics.splitHalf;

  const renderedSlot = useMemo<ActiveLyricSlot | null>(() => {
    if (!displaySlot) return null;
    if (!isSplitActive || displaySlot.words.length < 2) {
      return displaySlot;
    }
    const mid = Math.ceil(displaySlot.words.length / 2);
    const halfWords =
      activeHalf === 0 ? displaySlot.words.slice(0, mid) : displaySlot.words.slice(mid);
    const halfDuration = displaySlot.durationMs * 0.5;
    const halfStart = activeHalf === 0 ? displaySlot.startMs : displaySlot.startMs + halfDuration;
    const halfScale = activeHalf === 0 ? fitMetrics.firstScale : fitMetrics.secondScale;
    return {
      ...displaySlot,
      words: halfWords,
      text: halfWords.join(' '),
      startMs: halfStart,
      durationMs: halfDuration,
      key: displaySlot.key * 10 + activeHalf,
      fitScale: halfScale,
      overflowsAtMin: false,
    };
  }, [displaySlot, isSplitActive, activeHalf, fitMetrics.firstScale, fitMetrics.secondScale]);

  effectiveSlotRef.current = renderedSlot;

  const activeFitScale =
    displaySlot && fitMetrics.key === displaySlot.key
      ? isSplitActive
        ? activeHalf === 0
          ? fitMetrics.firstScale
          : fitMetrics.secondScale
        : fitMetrics.scale
      : 1;

  // Post-render safety net (§5.8): inspect real rendered rows on screen before paint.
  // If any row overflows its box or crosses the window edge minus 16 px, shrink by 6%
  // steps synchronously in the same frame down to 40%, then apply the two-halves rule.
  useLayoutEffect(() => {
    const lineEl = activeLineRef.current;
    const containerEl = containerRef.current;
    const slot = displaySlot;
    if (!lineEl || !containerEl || !slot || !renderedSlot) return;
    if (showTitleCard || showInstrumental || showCountdown) return;

    const sig = `${slot.key}|${activeHalf}|${isSplitActive ? 1 : 0}|${lyricsSettings.layout}|${lyricsSettings.font}|${lyricsSettings.italic ? 1 : 0}|${lyricsSettings.uppercase ? 1 : 0}|${effectiveStyle}|${viewportWidth}x${viewportHeight}|${layoutBox?.leftCss ?? ''}|${layoutBox?.topCss ?? ''}|${layoutBox?.widthCss ?? ''}|${Math.round(layoutBox?.maxHeight ?? 0)}|${resizeTick}|${fontTick}`;
    if (safetyGuardRef.current.sig !== sig) {
      safetyGuardRef.current = { sig, count: 0 };
    }
    if (safetyGuardRef.current.count >= MAX_SAFETY_ITERATIONS) return;

    const rowNodes = Array.from(
      lineEl.querySelectorAll<HTMLElement>('[data-lyric-row="true"]')
    ).filter((row) => !row.closest('[data-lyric-ghost="true"], [aria-hidden="true"]'));
    if (rowNodes.length === 0) return;

    const boxCs = window.getComputedStyle(lineEl);
    const boxPadL = parseFloat(boxCs.paddingLeft) || 0;
    const boxPadR = parseFloat(boxCs.paddingRight) || 0;
    const boxUsableWidth = Math.max(0, lineEl.clientWidth - boxPadL - boxPadR);
    if (boxUsableWidth <= 0) return;

    // Determine viewport bounds in screen coordinates (supports embedded Preview scaling)
    const offsetParent = containerEl.offsetParent as HTMLElement | null;
    const isEmbedded = virtualWidth !== undefined || virtualHeight !== undefined;
    let boundLeft = 0;
    let boundTop = 0;
    let boundRight = window.innerWidth;
    let boundBottom = window.innerHeight;
    let marginX = LYRICS_EDGE_MARGIN_PX;
    let marginY = LYRICS_EDGE_MARGIN_PX;
    const boxMaxH =
      layoutBox?.maxHeight && layoutBox.maxHeight > 0
        ? layoutBox.maxHeight
        : viewportHeight * MAX_LYRICS_VIEWPORT_H_FRAC;
    let maxScreenH = boxMaxH;

    if (isEmbedded && offsetParent && offsetParent.offsetWidth > 0 && offsetParent.offsetHeight > 0) {
      const parentRect = offsetParent.getBoundingClientRect();
      const scaleX = parentRect.width / offsetParent.offsetWidth;
      const scaleY = parentRect.height / offsetParent.offsetHeight;
      boundLeft = parentRect.left;
      boundTop = parentRect.top;
      boundRight = parentRect.right;
      boundBottom = parentRect.bottom;
      marginX = LYRICS_EDGE_MARGIN_PX * scaleX;
      marginY = LYRICS_EDGE_MARGIN_PX * scaleY;
      maxScreenH = boxMaxH * scaleY;
    }

    let overflows = false;
    let totalRowRectH = 0;
    const maxRowCount = lyricsSettings.layout === 'stack' ? MAX_STACK_ROWS : MAX_LINE_ROWS;

    if (lyricsSettings.layout === 'stack' && rowNodes.length > maxRowCount) {
      overflows = true;
    }

    // Measure real rows without any transient glitch jitter transform
    const glitchEl = effectiveStyle === 'glitch' ? styleRefsRef.current.lineContainerRef : null;
    const prevGlitchTransform = glitchEl ? glitchEl.style.transform : '';
    if (glitchEl && prevGlitchTransform) {
      glitchEl.style.transform = 'none';
    }

    try {
      for (const row of rowNodes) {
        if (row.scrollWidth > boxUsableWidth + 0.5) {
          overflows = true;
          break;
        }
        const rect = row.getBoundingClientRect();
        if (rect.width <= 0 && rect.height <= 0) continue;
        if (
          rect.left < boundLeft + marginX - 0.5 ||
          rect.right > boundRight - marginX + 0.5 ||
          rect.top < boundTop + marginY - 0.5 ||
          rect.bottom > boundBottom - marginY + 0.5
        ) {
          overflows = true;
          break;
        }
        totalRowRectH += rect.height;
      }
    } finally {
      if (glitchEl && prevGlitchTransform) {
        glitchEl.style.transform = prevGlitchTransform;
      }
    }

    if (!overflows && maxScreenH > 0 && totalRowRectH > maxScreenH + 2) {
      overflows = true;
    }

    if (!overflows) return;

    safetyGuardRef.current.count += 1;
    const currentScale = activeFitScale;
    const nextScale = currentScale * SAFETY_SHRINK_FACTOR;

    if (currentScale > MIN_FIT_SCALE + 0.002) {
      const clampedScale = Math.max(MIN_FIT_SCALE, nextScale);
      if (activeSlotRef.current && activeSlotRef.current.key === slot.key) {
        activeSlotRef.current.fitScale = clampedScale;
      }
      styleRefsRef.current.spreadMeasuredKey = -1;
      setFitMetrics((prev) => {
        if (prev.key !== slot.key) {
          return {
            key: slot.key,
            scale: clampedScale,
            splitHalf: false,
            firstScale: clampedScale,
            secondScale: clampedScale,
          };
        }
        if (isSplitActive) {
          return activeHalf === 0
            ? { ...prev, firstScale: clampedScale }
            : { ...prev, secondScale: clampedScale };
        }
        return { ...prev, scale: clampedScale };
      });
    } else if (!isSplitActive && slot.words.length >= 2) {
      fitSplitRef.current = { key: slot.key, splitHalf: true };
      styleRefsRef.current.spreadMeasuredKey = -1;
      setFitMetrics((prev) => ({
        ...prev,
        key: slot.key,
        scale: MIN_FIT_SCALE,
        splitHalf: true,
        firstScale: Math.min(prev.key === slot.key ? prev.firstScale : 1, 1),
        secondScale: Math.min(prev.key === slot.key ? prev.secondScale : 1, 1),
      }));
    }
  }, [
    displaySlot,
    renderedSlot,
    activeFitScale,
    activeHalf,
    isSplitActive,
    showTitleCard,
    showInstrumental,
    showCountdown,
    effectiveStyle,
    lyricsSettings.layout,
    lyricsSettings.font,
    lyricsSettings.italic,
    lyricsSettings.uppercase,
    lyricsSettings.accentWords,
    viewportWidth,
    viewportHeight,
    virtualWidth,
    virtualHeight,
    layoutBox?.leftCss,
    layoutBox?.topCss,
    layoutBox?.widthCss,
    layoutBox?.maxHeight,
    resizeTick,
    fontTick,
  ]);

  const exitAnimation =
    effectiveStyle === 'spread'
      ? undefined
      : effectiveStyle === 'typewriter'
        ? 'lazyice-giant-lyric-fade-out 220ms ease-out forwards'
        : effectiveStyle === 'cinema'
          ? 'lazyice-giant-lyric-fade-out 380ms ease-out forwards'
          : 'lazyice-giant-lyric-out 400ms ease-out forwards';

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute flex flex-col items-center justify-center text-center"
      style={{
        top: resolvedBox.topCss,
        left: resolvedBox.leftCss,
        width: resolvedBox.widthCss,
        transform: 'translate(-50%, -50%)',
        opacity: shouldShow ? 1 : 0,
        transition: disablePositionTransition
          ? 'opacity 600ms ease-out'
          : 'opacity 600ms ease-out, top 450ms ease-out, left 450ms ease-out, width 450ms ease-out',
      }}
    >
      {/* Hidden measurement copy (measured once per line + on resize/font load, never in rAF) */}
      <div
        ref={measureWrapperRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-x-0 top-0 box-border text-center"
        style={{
          paddingInline: `${LYRICS_SIDE_MARGIN_FRAC * 100}%`,
          overflow: 'visible',
        }}
      >
        <div ref={measureRef} className="w-full" style={{ overflow: 'visible' }} />
      </div>
      {/* Soft glow in colors[0] swelling gently with bass (opacity/transform only) */}
      <div
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[170%] w-[92%] rounded-full will-change-transform"
        style={{
          transform: 'translate(-50%, -50%) scale(1)',
          opacity: 0.24,
          background: `radial-gradient(ellipse 60% 55% at 50% 50%, ${artGradient.glow} 0%, transparent 72%)`,
          filter: 'blur(34px)',
        }}
      />

      {/* Title card at track start (§5.8.2) */}
      {showTitleCard && titleCard && (() => {
        const titleScale =
          layoutBox?.maxHeight && layoutBox.maxHeight > 0 && viewportHeight > 0
            ? Math.min(1, Math.max(0.45, layoutBox.maxHeight / (viewportHeight * 0.34)))
            : 1;
        return (
          <div
            key={`title-card-${titleCard.key}`}
            className="relative flex w-full flex-col items-center justify-center px-2 text-center"
            style={{
              animation: reducedMotion
                ? undefined
                : titleCard.phase === 'out'
                  ? 'lazyice-title-card-out 400ms ease-out forwards'
                  : 'lazyice-title-card-in 500ms ease-out forwards',
              opacity: reducedMotion ? (titleCard.phase === 'out' ? 0 : 1) : undefined,
            }}
          >
            <div
              className="max-w-full break-words"
              style={{
                fontFamily: fontCss.fontFamily,
                fontWeight: fontCss.fontWeight,
                fontStyle: fontCss.fontStyle,
                fontSize: `calc((${fontSize}) * ${(0.8 * titleScale).toFixed(3)})`,
                lineHeight: 1.08,
                color: dominantColor,
                textShadow: `0 4px 36px rgba(0, 0, 0, 0.48), 0 0 28px ${artGradient.glow}`,
              }}
            >
              {titleCard.title}
            </div>
            {titleCard.artist && (
              <div
                className="mt-[0.18em] max-w-full truncate"
                style={{
                  fontFamily: fontCss.fontFamily,
                  fontWeight: fontCss.fontWeight,
                  fontStyle: fontCss.fontStyle,
                  fontSize: `calc((${fontSize}) * ${(0.45 * titleScale).toFixed(3)})`,
                  lineHeight: 1.15,
                  color: 'rgba(255, 255, 255, 0.85)',
                  textShadow: '0 3px 26px rgba(0, 0, 0, 0.45)',
                }}
              >
                {titleCard.artist}
              </div>
            )}
          </div>
        );
      })()}

      {/* Instrumental track indicator (40% white, smaller) */}
      {showInstrumental && (
        <div className="relative flex items-center justify-center gap-3 text-white/40">
          <MusicNoteIcon size={26} className="shrink-0 text-white/40" />
          <span
            className="font-semibold tracking-[-0.01em]"
            style={{
              fontSize: 'min(calc(var(--desktop-vw, 1vw) * 2.2), calc(var(--desktop-vh, 1vh) * 3.8))',
            }}
          >
            Morceau instrumental
          </span>
        </div>
      )}

      {/* Instrumental >= 6s countdown (3 big dots pulsing on beat.onset) */}
      {showCountdown && track && (
        <div className="relative flex items-center justify-center py-4">
          <InstrumentalCountdownDots
            lines={lyrics.lines}
            durationMs={track.durationMs}
            playbackRef={playbackRef}
            beatRef={beatRef}
            dominantColor={dominantColor}
            size="lg"
          />
        </div>
      )}

      {/* Exiting line */}
      {!showTitleCard && !showInstrumental && !showCountdown && exitingSlot && (
        <div
          key={`exit-${effectiveStyle}-${exitingSlot.key}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 box-border -translate-y-1/2"
          style={{
            paddingInline: `${LYRICS_SIDE_MARGIN_FRAC * 100}%`,
            overflow: 'visible',
            ...(exitAnimation ? { animation: exitAnimation } : undefined),
          }}
        >
          <LyricLineRenderer
            slot={exitingSlot}
            style={effectiveStyle}
            isArtwork={isArtwork}
            artGradient={artGradient}
            dominantColor={dominantColor}
            baseFontSize={fontSize}
            uppercase={lyricsSettings.uppercase}
            font={lyricsSettings.font}
            italic={lyricsSettings.italic}
            layout={lyricsSettings.layout}
            accentWords={lyricsSettings.accentWords}
            installedFonts={installedFonts}
            isExiting
          />
        </div>
      )}

      {/* Active line */}
      {!showTitleCard && !showInstrumental && !showCountdown && renderedSlot && (
        <div
          ref={activeLineRef}
          key={`active-${effectiveStyle}-${renderedSlot.key}`}
          className="relative box-border w-full"
          style={{
            paddingInline: `${LYRICS_SIDE_MARGIN_FRAC * 100}%`,
            overflow: 'visible',
          }}
        >
          <LyricLineRenderer
            slot={renderedSlot}
            style={effectiveStyle}
            isArtwork={isArtwork}
            artGradient={artGradient}
            dominantColor={dominantColor}
            baseFontSize={fontSize}
            uppercase={lyricsSettings.uppercase}
            font={lyricsSettings.font}
            italic={lyricsSettings.italic}
            layout={lyricsSettings.layout}
            accentWords={lyricsSettings.accentWords}
            installedFonts={installedFonts}
            refs={styleRefsRef.current}
            fitScale={activeFitScale}
          />
        </div>
      )}

      <style>{GIANT_LYRICS_KEYFRAMES_CSS}</style>
    </div>
  );
};
