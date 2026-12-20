import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CleanDesktopButton, useCleanDesktop } from '../components/CleanDesktopButton';
import { CoverFlow } from '../components/CoverFlow';
import {
  LYRICS_LEAD_MS,
  LYRICS_OFFSET_STEP_MS,
  clampLyricsOffset,
  formatLyricsOffset,
} from '../components/InstrumentalCountdown';
import { Logo } from '../components/Logo';
import { SearchOverlay } from '../components/SearchOverlay';
import { SidePanelContent, type SidePanelTab } from '../components/SidePanelContent';
import { SpotifyDevicePicker } from '../components/SpotifyDevicePicker';
import { ToastContainer } from '../components/ToastContainer';
import {
  CloseIcon,
  HeartIcon,
  LyricsPanelIcon,
  MinimizeIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PreviousIcon,
  RepeatIcon,
  SearchIcon,
  SettingsIcon,
  ShuffleIcon,
} from '../components/icons';
import { VolumeSlider } from '../components/VolumeSlider';
import { getInterpolatedPositionMs, useEngine } from '../engine/EngineProvider';
import type { RepeatMode } from '../engine/types';
import { getDominantColor, hexWithAlpha } from '../utils/color';
import { formatSourceApp, formatTimeMs } from '../utils/format';

type MainProps = {
  embedded?: boolean;
  nativeGlass?: boolean;
  onOpenSettings?: () => void;
};

type AmbientLayer = {
  key: number;
  cover: string | null;
  palette: string[];
};

type SideTab = SidePanelTab;

export const Main: React.FC<MainProps> = ({
  embedded = false,
  nativeGlass: nativeGlassProp = false,
  onOpenSettings,
}) => {
  const isNativeGlass = embedded
    ? Boolean(nativeGlassProp)
    : typeof window !== 'undefined' &&
      (window.lazyIce?.nativeGlass === true ||
        document.documentElement.classList.contains('lazyice-native-glass'));
  const {
    track,
    history,
    trackChangeSeq,
    palette,
    playing,
    playbackRef,
    beatRef,
    lyrics,
    statusDisplay,
    spotifyAuth,
    playback,
    queue,
    artistAlbums,
    volumeState,
    sendCommand,
    searchSpotify,
    clearSearch,
    loadTracks,
    loadArtist,
    playUri,
    seekTo,
    setShuffle,
    setRepeat,
    toggleLike,
    setVolume,
    setVolumeMuted,
    setLyricsOffset,
    pushToast,
  } = useEngine();

  const dominantColor = getDominantColor(palette);
  const {
    available: canCleanDesktop,
    cleanDesktop,
    toggleCleanDesktop,
  } = useCleanDesktop(pushToast);
  const durationMs = track?.durationMs ?? 0;
  const isSpotifyConnected = spotifyAuth.connected;

  // Responsive container dimensions
  const shellRef = useRef<HTMLDivElement | null>(null);
  const [panelWidth, setPanelWidth] = useState<number>(() =>
    embedded ? 1080 : typeof window !== 'undefined' ? window.innerWidth : 1000
  );
  const [panelHeight, setPanelHeight] = useState<number>(() =>
    embedded ? 660 : typeof window !== 'undefined' ? window.innerHeight : 640
  );

  const [sideOpen, setSideOpen] = useState<boolean>(() =>
    embedded ? true : typeof window !== 'undefined' ? window.innerWidth >= 980 : true
  );
  const [activeTab, setActiveTab] = useState<SideTab>('lyrics');
  const userToggledPanelRef = useRef(false);

  // Search overlay state (debounced 300ms, min 2 chars)
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;

    const updateSize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0) setPanelWidth(w);
      if (h > 0) setPanelHeight(h);
      if (!userToggledPanelRef.current && w > 0) {
        setSideOpen(w >= 980);
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Debounced search query -> engine
  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      clearSearch();
      return;
    }
    const timer = window.setTimeout(() => {
      searchSpotify(trimmed);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery, searchOpen, searchSpotify, clearSearch]);

  // Search overlay debounced in effect above

  const toggleSidePanel = () => {
    userToggledPanelRef.current = true;
    setSideOpen((prev) => !prev);
  };

  const handleOpenSettings = useCallback(() => {
    if (onOpenSettings) {
      onOpenSettings();
    } else {
      window.lazyIce?.openSettings?.();
    }
  }, [onOpenSettings]);

  const handleOpenCollection = useCallback(
    (uri: string) => {
      setSideOpen(true);
      userToggledPanelRef.current = true;
      loadTracks(uri, 0);
    },
    [loadTracks]
  );

  const handleOpenArtist = useCallback(
    (artistId: string) => {
      setSideOpen(true);
      userToggledPanelRef.current = true;
      loadArtist(artistId);
    },
    [loadArtist]
  );

  const currentArtistId = isSpotifyConnected ? (queue.current?.artistId ?? null) : null;

  // Ambient background crossfade (900ms)
  const [ambientLayers, setAmbientLayers] = useState<{
    prev: AmbientLayer | null;
    curr: AmbientLayer;
  }>(() => ({
    prev: null,
    curr: { key: 0, cover: track?.cover ?? null, palette },
  }));

  useEffect(() => {
    const nextCover = track?.cover ?? null;
    setAmbientLayers((state) => {
      if (state.curr.cover === nextCover && state.curr.palette[0] === palette[0]) {
        return state;
      }
      return {
        prev: state.curr,
        curr: { key: state.curr.key + 1, cover: nextCover, palette },
      };
    });
  }, [track?.cover, palette]);

  useEffect(() => {
    if (!ambientLayers.prev) return;
    const t = window.setTimeout(() => {
      setAmbientLayers((s) => ({ ...s, prev: null }));
    }, 950);
    return () => window.clearTimeout(t);
  }, [ambientLayers.curr.key, ambientLayers.prev]);

  // Cover flow logic is now delegated to the shared <CoverFlow /> component

  // Title marquee measurement
  const titleContainerRef = useRef<HTMLDivElement | null>(null);
  const titleTextRef = useRef<HTMLHeadingElement | null>(null);
  const [titleOverflowPx, setTitleOverflowPx] = useState(0);

  useEffect(() => {
    const measure = () => {
      if (titleContainerRef.current && titleTextRef.current) {
        const overflow = Math.max(
          0,
          titleTextRef.current.scrollWidth - titleContainerRef.current.clientWidth
        );
        setTitleOverflowPx(overflow);
      } else {
        setTitleOverflowPx(0);
      }
    };
    const raf = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(raf);
  }, [track?.title, sideOpen, panelWidth, isSpotifyConnected]);

  // Lyrics shimmer window is handled inside the shared <SidePanelContent /> component

  // Interactive seek bar state (works even WITHOUT Spotify connected)
  const seekBarRef = useRef<HTMLDivElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const seekHandleRef = useRef<HTMLDivElement | null>(null);
  const coverGlowRef = useRef<HTMLDivElement | null>(null);

  const [isSeeking, setIsSeeking] = useState(false);
  const isSeekingRef = useRef(false);
  const seekPctRef = useRef(0);
  const [hoverSeek, setHoverSeek] = useState<{ pct: number; timeMs: number } | null>(null);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [currentLyricIdx, setCurrentLyricIdx] = useState(-1);

  const lyricsRef = useRef(lyrics);
  lyricsRef.current = lyrics;

  useEffect(() => {
    setElapsedSec(0);
    setCurrentLyricIdx(-1);
  }, [trackChangeSeq]);

  const computePctFromClientX = useCallback((clientX: number): number => {
    const el = seekBarRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
  }, []);

  const handleSeekPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!track || durationMs <= 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pct = computePctFromClientX(e.clientX);
    isSeekingRef.current = true;
    seekPctRef.current = pct;
    setIsSeeking(true);
    setHoverSeek({ pct, timeMs: (pct / 100) * durationMs });
    if (progressFillRef.current) progressFillRef.current.style.width = `${pct.toFixed(2)}%`;
    if (seekHandleRef.current) seekHandleRef.current.style.left = `${pct.toFixed(2)}%`;
    setElapsedSec(Math.floor(((pct / 100) * durationMs) / 1000));
  };

  const handleSeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!track || durationMs <= 0) return;
    const pct = computePctFromClientX(e.clientX);
    setHoverSeek({ pct, timeMs: (pct / 100) * durationMs });
    if (isSeekingRef.current) {
      seekPctRef.current = pct;
      if (progressFillRef.current) progressFillRef.current.style.width = `${pct.toFixed(2)}%`;
      if (seekHandleRef.current) seekHandleRef.current.style.left = `${pct.toFixed(2)}%`;
      setElapsedSec(Math.floor(((pct / 100) * durationMs) / 1000));
    }
  };

  const handleSeekPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isSeekingRef.current) return;
    const pct = computePctFromClientX(e.clientX);
    isSeekingRef.current = false;
    setIsSeeking(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture already released
    }
    if (track && durationMs > 0) {
      const targetMs = Math.round((pct / 100) * durationMs);
      seekTo(targetMs);
      setElapsedSec(Math.floor(targetMs / 1000));
    }
  };

  const handleSeekPointerLeave = () => {
    if (!isSeekingRef.current) {
      setHoverSeek(null);
    }
  };

  // Single high-frequency rAF loop: progress fill, 1/sec timer, lyric index, bass-reactive cover glow
  useEffect(() => {
    let rafId = 0;
    let smoothedBass = 0;
    let lastSec = -1;
    let lastLyricIdx = -99;
    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!isSeekingRef.current) {
        const posMs = track ? getInterpolatedPositionMs(playbackRef.current, durationMs) : 0;
        const pct = durationMs > 0 ? Math.min(100, Math.max(0, (posMs / durationMs) * 100)) : 0;

        if (progressFillRef.current) {
          progressFillRef.current.style.width = `${pct.toFixed(2)}%`;
        }
        if (seekHandleRef.current) {
          seekHandleRef.current.style.left = `${pct.toFixed(2)}%`;
        }

        const sec = Math.floor(posMs / 1000);
        if (sec !== lastSec) {
          lastSec = sec;
          setElapsedSec(sec);
        }

        const currLyrics = lyricsRef.current;
        if (track && currLyrics.synced && currLyrics.lines.length > 0) {
          const leadPosMs = posMs + LYRICS_LEAD_MS;
          let idx = -1;
          for (let i = 0; i < currLyrics.lines.length; i++) {
            if (currLyrics.lines[i].timeMs <= leadPosMs) {
              idx = i;
            } else {
              break;
            }
          }
          if (idx !== lastLyricIdx) {
            lastLyricIdx = idx;
            setCurrentLyricIdx(idx);
          }
        } else if (lastLyricIdx !== -1) {
          lastLyricIdx = -1;
          setCurrentLyricIdx(-1);
        }
      }

      // Beat-reactive glow behind center cover
      const beat = beatRef.current;
      const isSilent = beat.lastReceivedAt === 0 || now - beat.lastReceivedAt > 100 || !playing;
      const targetBass = isSilent ? 0 : beat.bass;
      smoothedBass += (targetBass - smoothedBass) * (1 - Math.exp(-dt * 9.5));

      if (coverGlowRef.current) {
        const scale = 1 + smoothedBass * 0.16;
        const opacity = 0.24 + smoothedBass * 0.44;
        coverGlowRef.current.style.transform = `scale(${scale.toFixed(3)})`;
        coverGlowRef.current.style.opacity = opacity.toFixed(3);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [track, durationMs, playing, playbackRef, beatRef]);

  // Lyrics auto-scroll is handled inside the shared <SidePanelContent /> component

  // Track latest lyrics offset locally so rapid [ / ] presses stack before the engine echoes back
  const localLyricsOffsetRef = useRef<number>(lyrics.offsetMs);
  useEffect(() => {
    localLyricsOffsetRef.current = lyrics.offsetMs;
  }, [lyrics.offsetMs, trackChangeSeq]);

  // Keyboard shortcuts: Ctrl+K (search), Esc (close search), Space (toggle), Ctrl+ArrowLeft/Right, [ / ] (lyrics offset)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        window.requestAnimationFrame(() => searchInputRef.current?.focus());
        return;
      }

      if (e.key === 'Escape' && searchOpen) {
        e.preventDefault();
        setSearchOpen(false);
        searchInputRef.current?.blur();
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        sendCommand('toggle');
      } else if (e.ctrlKey && e.code === 'ArrowRight') {
        e.preventDefault();
        sendCommand('next');
      } else if (e.ctrlKey && e.code === 'ArrowLeft') {
        e.preventDefault();
        sendCommand('previous');
      } else if (
        canCleanDesktop &&
        e.key.toLowerCase() === 'd' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        void toggleCleanDesktop();
      } else if (
        (e.key === '[' || e.key === ']') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        const currLyrics = lyricsRef.current;
        if (track && currLyrics.synced && !currLyrics.instrumental && currLyrics.lines.length > 0) {
          e.preventDefault();
          const delta = e.key === ']' ? LYRICS_OFFSET_STEP_MS : -LYRICS_OFFSET_STEP_MS;
          const next = clampLyricsOffset(localLyricsOffsetRef.current + delta);
          localLyricsOffsetRef.current = next;
          setLyricsOffset(next);
          pushToast({
            kind: 'success',
            message: `Paroles : ${formatLyricsOffset(next)}`,
          });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sendCommand, searchOpen, track, setLyricsOffset, pushToast, canCleanDesktop, toggleCleanDesktop]);

  const cycleRepeat = () => {
    const next: RepeatMode =
      playback.repeat === 'off' ? 'context' : playback.repeat === 'context' ? 'track' : 'off';
    setRepeat(next);
  };

  // Responsive center cover size (~280-300px on 1000x640)
  const mainAreaWidth = sideOpen ? Math.max(440, panelWidth - 320) : panelWidth;
  const coverSize = Math.round(
    Math.min(290, Math.max(150, Math.min(panelHeight * 0.42, mainAreaWidth * 0.42)))
  );
  const sideCoverSize = Math.round(coverSize * 0.65);

  const statusDotColor =
    statusDisplay.kind === 'connected'
      ? '#34D399'
      : statusDisplay.kind === 'demo'
        ? '#60A5FA'
        : '#FBBF24';

  const sourceLabel = track ? formatSourceApp(track.source) : 'En attente';

  const renderAmbientBg = (layer: AmbientLayer, isFadingOut: boolean) => {
    const c0 = layer.palette[0] ?? '#7FD3FF';
    const c1 = layer.palette[1] ?? c0;
    const c2 = layer.palette[2] ?? c1;
    return (
      <div
        key={`${layer.key}-${isFadingOut ? 'out' : 'in'}`}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden ${
          isFadingOut ? 'z-10 lazyice-ambient-fade-out' : 'z-0'
        }`}
      >
        {layer.cover ? (
          <img
            src={layer.cover}
            alt=""
            referrerPolicy="no-referrer"
            className="lazyice-ambient-motion h-full w-full object-cover"
            style={{
              filter: 'blur(60px) saturate(140%) brightness(0.35)',
              opacity: isNativeGlass ? 0.35 : 1,
            }}
          />
        ) : (
          <div
            className="lazyice-ambient-motion h-full w-full"
            style={{
              opacity: isNativeGlass ? 0.65 : 1,
              background: isNativeGlass
                ? `
                  radial-gradient(ellipse 70% 65% at 28% 28%, ${hexWithAlpha(c0, 0.28)} 0%, transparent 65%),
                  radial-gradient(ellipse 65% 60% at 72% 72%, ${hexWithAlpha(c1, 0.22)} 0%, transparent 65%),
                  radial-gradient(circle at 50% 50%, ${hexWithAlpha(c2, 0.12)} 0%, transparent 60%)
                `
                : `
                  radial-gradient(ellipse 70% 65% at 28% 28%, ${hexWithAlpha(c0, 0.34)} 0%, transparent 65%),
                  radial-gradient(ellipse 65% 60% at 72% 72%, ${hexWithAlpha(c1, 0.28)} 0%, transparent 65%),
                  radial-gradient(circle at 50% 50%, ${hexWithAlpha(c2, 0.14)} 0%, transparent 60%),
                  #06070a
                `,
            }}
          />
        )}
      </div>
    );
  };

  const showRightControls = isSpotifyConnected || volumeState.available;

  return (
    <div
      className={
        embedded || isNativeGlass
          ? 'h-full w-full'
          : 'flex h-full w-full items-center justify-center p-2 sm:p-3'
      }
    >
      <div
        ref={shellRef}
        className={`relative flex h-full w-full flex-col overflow-hidden ${
          isNativeGlass && !embedded
            ? 'rounded-none border-0'
            : 'rounded-[28px] border border-white/10 shadow-[0_32px_90px_rgba(0,0,0,0.68),0_8px_28px_rgba(0,0,0,0.4)]'
        } ${embedded ? '' : 'min-h-[480px] min-w-[760px]'}`}
        style={
          isNativeGlass
            ? {
                backgroundColor: 'transparent',
                boxShadow: 'none',
              }
            : {
                backgroundColor: 'rgba(16, 16, 20, 0.45)',
                backdropFilter: 'blur(36px) saturate(165%)',
                WebkitBackdropFilter: 'blur(36px) saturate(165%)',
                boxShadow:
                  'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 32px 90px rgba(0, 0, 0, 0.68), 0 8px 28px rgba(0, 0, 0, 0.4)',
              }
        }
      >
        {/* Layer 1: Ambient drifting cover background (crossfade 900ms) */}
        <div
          className={`pointer-events-none absolute inset-0 overflow-hidden ${
            isNativeGlass ? 'bg-transparent' : 'bg-[#06070a]'
          }`}
        >
          {renderAmbientBg(ambientLayers.curr, false)}
          {ambientLayers.prev && renderAmbientBg(ambientLayers.prev, true)}
          <div
            className="absolute inset-0 z-20"
            style={{
              backgroundColor: isNativeGlass
                ? 'rgba(10, 10, 14, 0.28)'
                : 'rgba(16, 16, 20, 0.45)',
              backgroundImage:
                'linear-gradient(180deg, rgba(255,255,255,0.035) 0%, rgba(255,255,255,0) 24%, rgba(0,0,0,0.18) 100%)',
            }}
          />
        </div>

        {/* Layer 2: Top Bar (52px, drag region) */}
        <header className="app-drag relative z-30 flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] px-5">
          {/* Left: Logo + Lazy Ice */}
          <div className="flex shrink-0 items-center gap-2.5">
            <Logo size={24} />
            <span className="whitespace-nowrap text-[14px] font-semibold tracking-tight text-white/95">
              Lazy Ice
            </span>
          </div>

          {/* Center: Source pill + Search field */}
          <div className="app-no-drag flex min-w-0 flex-1 items-center justify-center gap-2.5 px-2">
            <div className="hidden shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 backdrop-blur-md lg:flex">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: statusDotColor,
                  boxShadow: `0 0 8px ${statusDotColor}`,
                }}
              />
              <span className="whitespace-nowrap text-[11px] font-medium tracking-[0.02em] text-white/80">
                {sourceLabel}
              </span>
            </div>

            <div className="relative flex w-full max-w-[260px] items-center">
              <SearchIcon
                size={13}
                className="pointer-events-none absolute left-3 text-white/45"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!searchOpen) setSearchOpen(true);
                }}
                placeholder="Rechercher"
                aria-label="Rechercher sur Spotify"
                className="h-[30px] w-full rounded-full border border-white/10 bg-white/[0.06] pl-8 pr-12 text-[12.5px] text-white placeholder:text-white/40 transition-colors focus:border-white/25 focus:bg-white/[0.1] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  aria-label="Effacer la recherche"
                  onClick={() => {
                    setSearchQuery('');
                    clearSearch();
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
                >
                  <CloseIcon size={11} />
                </button>
              ) : (
                <span className="pointer-events-none absolute right-2.5 text-[10px] tracking-wide text-white/30">
                  Ctrl+K
                </span>
              )}
            </div>
          </div>

          {/* Right: Action icon buttons */}
          <div className="app-no-drag flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={toggleSidePanel}
              aria-label="Paroles"
              title="Paroles"
              aria-pressed={sideOpen}
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                sideOpen
                  ? 'bg-white/15 text-white'
                  : 'text-white/60 hover:bg-white/10 hover:text-white'
              }`}
            >
              <LyricsPanelIcon size={16} />
            </button>

            {canCleanDesktop && (
              <CleanDesktopButton
                on={cleanDesktop}
                dominantColor={dominantColor}
                onClick={() => void toggleCleanDesktop()}
                variant="main"
              />
            )}

            <button
              type="button"
              onClick={handleOpenSettings}
              aria-label="Réglages"
              title="Réglages"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/60 transition-all duration-200 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <SettingsIcon size={16} />
            </button>

            <button
              type="button"
              onClick={() => window.lazyIce?.minimize?.()}
              aria-label="Réduire"
              title="Réduire"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/60 transition-all duration-200 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <MinimizeIcon size={16} />
            </button>

            <button
              type="button"
              onClick={() => window.lazyIce?.close?.()}
              aria-label="Fermer"
              title="Fermer"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/60 transition-all duration-200 hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <CloseIcon size={15} />
            </button>
          </div>
        </header>

        {/* Glass Toasts (errors, no_device hint, addToQueue checkmark) */}
        <ToastContainer className="absolute inset-x-0 top-[62px] z-50 px-4" />

        {/* Glass Search Overlay */}
        <SearchOverlay
          open={searchOpen}
          query={searchQuery}
          accentColor={dominantColor}
          onClose={() => setSearchOpen(false)}
          onOpenCollection={handleOpenCollection}
          onOpenArtist={handleOpenArtist}
          onOpenSettings={handleOpenSettings}
        />

        {/* Body: Main Stage + Sliding Right Side Panel */}
        <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
          <main className="relative flex min-w-0 flex-1 flex-col items-center justify-center px-6 py-3.5 transition-all duration-400 ease-out">
            {!track ? (
              <div className="flex flex-col items-center justify-center text-center animate-[fadeSlideIn_500ms_ease-out]">
                <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-[26px] border border-white/10 bg-white/[0.04] shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                  <Logo size={58} />
                </div>
                <h1 className="text-[28px] font-semibold tracking-tight text-white">Lazy Ice</h1>
                <p className="mt-2 text-[14px] text-white/60">Lance un morceau sur Spotify</p>
              </div>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-between py-1">
                {/* Layer 3: 3D Cover Flow */}
                <div className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-visible">
                  <CoverFlow
                    track={track}
                    history={history}
                    trackChangeSeq={trackChangeSeq}
                    dominantColor={dominantColor}
                    isSpotifyConnected={isSpotifyConnected}
                    artistAlbums={artistAlbums}
                    queueItems={queue.items}
                    coverSize={coverSize}
                    sideCoverSize={sideCoverSize}
                    maxLeft={4}
                    maxRight={3}
                    showReflection={true}
                    showGhostSlots={true}
                    coverGlowRef={coverGlowRef}
                    onOpenAlbum={handleOpenCollection}
                    onPlayUri={playUri}
                    className="w-full"
                  />
                </div>

                {/* Layer 4: Track Info + Like heart */}
                <div className="mt-4 flex w-full max-w-[620px] flex-col items-center text-center">
                  <div className="flex w-full items-center justify-center gap-2.5">
                    <div
                      ref={titleContainerRef}
                      className={`min-w-0 overflow-hidden ${titleOverflowPx > 0 ? 'player-title-marquee' : ''}`}
                      style={
                        {
                          '--marquee-offset': `-${titleOverflowPx + 12}px`,
                        } as React.CSSProperties
                      }
                      title={track.title}
                    >
                      <h1
                        ref={titleTextRef}
                        className={`player-title-inner inline-block whitespace-nowrap text-[25px] font-semibold leading-tight tracking-[-0.02em] text-white ${
                          titleOverflowPx === 0 ? 'max-w-full truncate' : ''
                        }`}
                      >
                        {track.title}
                      </h1>
                    </div>

                    {isSpotifyConnected && (
                      <button
                        type="button"
                        onClick={() => toggleLike()}
                        aria-label={playback.liked ? 'Retirer des favoris' : "J'aime"}
                        title={playback.liked ? 'Retirer des favoris' : "J'aime"}
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-200 hover:scale-110 hover:bg-white/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                        style={{
                          color: playback.liked ? dominantColor : 'rgba(255,255,255,0.5)',
                        }}
                      >
                        <HeartIcon size={17} filled={playback.liked} />
                      </button>
                    )}
                  </div>

                  <p className="mt-1 w-full truncate text-[14px] font-normal text-white/65">
                    {currentArtistId ? (
                      <button
                        type="button"
                        onClick={() => handleOpenArtist(currentArtistId)}
                        title={`Ouvrir la page de ${track.artist}`}
                        className="cursor-pointer underline-offset-2 transition-colors hover:text-white hover:underline decoration-white/50 focus-visible:outline-none focus-visible:underline"
                      >
                        {track.artist}
                      </button>
                    ) : (
                      <span>{track.artist}</span>
                    )}
                    {track.album ? ` · ${track.album}` : ''}
                  </p>
                </div>

                {/* Layer 5: Interactive Seekable Progress Bar (ALWAYS enabled, even without Spotify) */}
                <div className="mt-4 flex w-full max-w-[620px] items-center gap-3.5">
                  <span className="w-10 shrink-0 text-right text-[12px] tabular-nums text-white/55">
                    {formatTimeMs(elapsedSec * 1000)}
                  </span>

                  <div
                    ref={seekBarRef}
                    role="slider"
                    aria-label="Position de lecture"
                    aria-valuemin={0}
                    aria-valuemax={Math.round(durationMs / 1000)}
                    aria-valuenow={elapsedSec}
                    onPointerDown={handleSeekPointerDown}
                    onPointerMove={handleSeekPointerMove}
                    onPointerUp={handleSeekPointerUp}
                    onPointerLeave={handleSeekPointerLeave}
                    className="group relative flex h-6 flex-1 cursor-pointer touch-none items-center"
                  >
                    {/* Time tooltip on hover/drag */}
                    {hoverSeek && (
                      <div
                        className="pointer-events-none absolute -top-6 -translate-x-1/2 rounded-[6px] border border-white/15 bg-[#111216]/90 px-1.5 py-0.5 text-[10.5px] tabular-nums text-white/95 shadow-lg"
                        style={{ left: `${hoverSeek.pct}%` }}
                      >
                        {formatTimeMs(hoverSeek.timeMs)}
                      </div>
                    )}

                    {/* Track */}
                    <div className="relative h-[4px] w-full overflow-hidden rounded-full bg-white/15 transition-all duration-150 group-hover:h-[5px]">
                      <div
                        ref={progressFillRef}
                        className="h-full rounded-full transition-[background-color] duration-500 ease-out"
                        style={{
                          width: '0%',
                          backgroundColor: dominantColor,
                          boxShadow: `0 0 10px ${hexWithAlpha(dominantColor, 0.65)}`,
                        }}
                      />
                    </div>

                    {/* Small round handle on hover/drag */}
                    <div
                      ref={seekHandleRef}
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.6)] transition-opacity duration-150 ${
                        hoverSeek || isSeeking ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  </div>

                  <span className="w-10 shrink-0 text-left text-[12px] tabular-nums text-white/55">
                    {formatTimeMs(durationMs)}
                  </span>
                </div>

                {/* Layer 6: Transport Controls + Shuffle / Repeat / Volume (when Spotify connected) */}
                <div className="mt-4 mb-1.5 flex w-full max-w-[620px] items-center justify-between gap-4">
                  {/* Left spacer for true centering when volume + device picker are shown on the right */}
                  <div className={showRightControls ? 'hidden w-[152px] sm:block' : 'hidden'} />

                  <div className="mx-auto flex items-center justify-center gap-4 sm:gap-5">
                    {isSpotifyConnected && (
                      <button
                        type="button"
                        aria-label="Lecture aléatoire"
                        title="Lecture aléatoire"
                        aria-pressed={playback.shuffle}
                        onClick={() => setShuffle(!playback.shuffle)}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-all duration-200 hover:bg-white/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                        style={{
                          color: playback.shuffle ? dominantColor : 'rgba(255,255,255,0.55)',
                        }}
                      >
                        <ShuffleIcon size={16} />
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label="Morceau précédent"
                      onClick={() => sendCommand('previous')}
                      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-white/80 transition-all duration-200 ease-out hover:scale-[1.06] hover:bg-white/10 hover:text-white active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                    >
                      <PreviousIcon size={21} />
                    </button>

                    <button
                      type="button"
                      aria-label={playing ? 'Pause' : 'Lecture'}
                      onClick={() => sendCommand('toggle')}
                      className="relative flex h-16 w-16 cursor-pointer items-center justify-center rounded-full bg-white text-[#0b0c10] shadow-[0_10px_28px_rgba(0,0,0,0.45),0_0_0_0_rgba(255,255,255,0.1)] transition-all duration-200 ease-out hover:scale-[1.06] hover:shadow-[0_12px_32px_rgba(0,0,0,0.5),0_0_0_8px_rgba(255,255,255,0.1)] active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    >
                      <span
                        className={`absolute transition-all duration-250 ease-out ${
                          playing ? 'scale-100 rotate-0 opacity-100' : 'scale-75 -rotate-12 opacity-0'
                        }`}
                      >
                        <PauseIcon size={25} />
                      </span>
                      <span
                        className={`absolute translate-x-[1.5px] transition-all duration-250 ease-out ${
                          playing ? 'scale-75 rotate-12 opacity-0' : 'scale-100 rotate-0 opacity-100'
                        }`}
                      >
                        <PlayIcon size={25} />
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label="Morceau suivant"
                      onClick={() => sendCommand('next')}
                      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-white/80 transition-all duration-200 ease-out hover:scale-[1.06] hover:bg-white/10 hover:text-white active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                    >
                      <NextIcon size={21} />
                    </button>

                    {isSpotifyConnected && (
                      <button
                        type="button"
                        aria-label="Répéter"
                        title="Répéter"
                        onClick={cycleRepeat}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-all duration-200 hover:bg-white/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                        style={{
                          color:
                            playback.repeat !== 'off' ? dominantColor : 'rgba(255,255,255,0.55)',
                        }}
                      >
                        <RepeatIcon size={16} mode={playback.repeat} />
                      </button>
                    )}
                  </div>

                  {/* Volume slider (hidden only when unavailable) + Spotify device picker (Spotify-only) */}
                  {showRightControls && (
                    <div className="hidden w-[152px] shrink-0 items-center justify-end gap-2 sm:flex">
                      <VolumeSlider
                        value={volumeState.value}
                        muted={volumeState.muted}
                        available={volumeState.available}
                        dominantColor={dominantColor}
                        onChangeVolume={setVolume}
                        onToggleMuted={setVolumeMuted}
                        iconSize={15}
                        sliderWidthPx={89}
                        trackHeightClass="h-[3px]"
                        thumbSizeClass="h-2.5 w-2.5"
                        sliderContainerHeightClass="h-5"
                        gapClass="gap-2"
                        wrapperClassName="w-[112px]"
                        ariaLabel="Volume"
                      />
                      {isSpotifyConnected && <SpotifyDevicePicker dominantColor={dominantColor} />}
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>

          {/* Layer 7: Right Side Panel (Paroles / File d'attente / Playlists / Récents + Album/Playlist Track Viewer) */}
          <aside
            aria-label="Panneau latéral"
            aria-hidden={!sideOpen}
            className={`relative shrink-0 overflow-hidden transition-[width,opacity] duration-[400ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
              sideOpen ? 'w-[320px] opacity-100' : 'pointer-events-none w-0 opacity-0'
            }`}
          >
            <div
              className="flex h-full w-[320px] flex-col border-l border-white/[0.08]"
              style={{
                backgroundColor: isNativeGlass
                  ? 'rgba(0, 0, 0, 0.18)'
                  : 'rgba(255, 255, 255, 0.035)',
                transform: sideOpen ? 'translateX(0)' : 'translateX(28px)',
                transition: 'transform 400ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <SidePanelContent
                open={sideOpen}
                activeTab={activeTab}
                onChangeTab={setActiveTab}
                dominantColor={dominantColor}
                onOpenSettings={handleOpenSettings}
                onOpenCollection={handleOpenCollection}
                currentLyricIdx={currentLyricIdx}
              />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
