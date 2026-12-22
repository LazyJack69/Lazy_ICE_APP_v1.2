import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppPanel,
  AppPanelSize,
  BeatSnapshot,
  ClockPosition,
  SpotifyItem,
  SpotifyPlaybackState,
  SpotifyTracksMessage,
  TrackInfo,
} from '../engine/types';
import {
  LIKED_TRACKS_URI,
  isLikedTracksUri,
  isSameContextUri,
} from '../utils/format';
import type { ResolvedLayout } from '../utils/layout';
import { ChevronDownIcon, EyeIcon, MusicNoteIcon, RefreshIcon } from './icons';

const REFRESH_THROTTLE_MS = 2000;

const PANEL_SIZE_CONFIG: Record<
  AppPanelSize,
  {
    width: number;
    rowCoverPx: number;
    miniCoverPx: number;
    miniOverlapClass: string;
    titleFontPx: number;
    subtitleFontPx: number;
    rowTitleFontPx: number;
    rowArtistFontPx: number;
    rowIconPx: number;
    miniIconPx: number;
    emptyFontPx: number;
    miniRadiusPx: number;
    rowRadiusPx: number;
  }
> = {
  small: {
    width: 240,
    rowCoverPx: 30,
    miniCoverPx: 24,
    miniOverlapClass: '-ml-2',
    titleFontPx: 13,
    subtitleFontPx: 11,
    rowTitleFontPx: 12,
    rowArtistFontPx: 10.5,
    rowIconPx: 12,
    miniIconPx: 10,
    emptyFontPx: 12,
    miniRadiusPx: 6,
    rowRadiusPx: 6,
  },
  medium: {
    width: 300,
    rowCoverPx: 36,
    miniCoverPx: 28,
    miniOverlapClass: '-ml-2.5',
    titleFontPx: 15,
    subtitleFontPx: 12,
    rowTitleFontPx: 13.5,
    rowArtistFontPx: 11.5,
    rowIconPx: 14,
    miniIconPx: 12,
    emptyFontPx: 13,
    miniRadiusPx: 7,
    rowRadiusPx: 7,
  },
  large: {
    width: 360,
    rowCoverPx: 42,
    miniCoverPx: 32,
    miniOverlapClass: '-ml-3',
    titleFontPx: 17,
    subtitleFontPx: 13.5,
    rowTitleFontPx: 15,
    rowArtistFontPx: 12.5,
    rowIconPx: 16,
    miniIconPx: 14,
    emptyFontPx: 14,
    miniRadiusPx: 8,
    rowRadiusPx: 8,
  },
};

export interface EqualizerBarsProps {
  color: string;
  playing: boolean;
  beatRef: React.MutableRefObject<BeatSnapshot>;
}

export const EqualizerBars: React.FC<EqualizerBarsProps> = ({ color, playing, beatRef }) => {
  const bar0Ref = useRef<HTMLSpanElement | null>(null);
  const bar1Ref = useRef<HTMLSpanElement | null>(null);
  const bar2Ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const bars = [bar0Ref.current, bar1Ref.current, bar2Ref.current];
    if (!playing) {
      if (bars[0]) bars[0].style.transform = 'scaleY(0.38)';
      if (bars[1]) bars[1].style.transform = 'scaleY(0.66)';
      if (bars[2]) bars[2].style.transform = 'scaleY(0.46)';
      return;
    }

    let rafId = 0;
    let smoothedBass = 0;
    let smoothedEnergy = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const beat = beatRef.current;
      const silent = beat.lastReceivedAt === 0 || now - beat.lastReceivedAt > 120;
      const targetBass = silent ? 0 : beat.bass;
      const targetEnergy = silent ? 0 : beat.energy;
      smoothedBass += (targetBass - smoothedBass) * (1 - Math.exp(-dt * 14));
      smoothedEnergy += (targetEnergy - smoothedEnergy) * (1 - Math.exp(-dt * 10));

      const t = now * 0.006;
      const pulse0 = 0.28 + 0.16 * (0.5 + 0.5 * Math.sin(t * 1.15)) + smoothedBass * 0.54;
      const pulse1 =
        0.4 + 0.2 * (0.5 + 0.5 * Math.sin(t * 1.45 + 1.8)) + smoothedEnergy * 0.42;
      const pulse2 =
        0.26 +
        0.18 * (0.5 + 0.5 * Math.sin(t * 1.28 + 3.4)) +
        smoothedBass * 0.36 +
        smoothedEnergy * 0.24;

      if (bars[0]) {
        bars[0].style.transform = `scaleY(${Math.min(1, Math.max(0.18, pulse0)).toFixed(3)})`;
      }
      if (bars[1]) {
        bars[1].style.transform = `scaleY(${Math.min(1, Math.max(0.22, pulse1)).toFixed(3)})`;
      }
      if (bars[2]) {
        bars[2].style.transform = `scaleY(${Math.min(1, Math.max(0.18, pulse2)).toFixed(3)})`;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, beatRef]);

  return (
    <span
      aria-hidden="true"
      className="flex h-[13px] w-[13px] shrink-0 items-end justify-between gap-[2px]"
    >
      <span
        ref={bar0Ref}
        className="h-full w-[3px] origin-bottom rounded-full"
        style={{ backgroundColor: color, transform: 'scaleY(0.38)' }}
      />
      <span
        ref={bar1Ref}
        className="h-full w-[3px] origin-bottom rounded-full"
        style={{ backgroundColor: color, transform: 'scaleY(0.66)' }}
      />
      <span
        ref={bar2Ref}
        className="h-full w-[3px] origin-bottom rounded-full"
        style={{ backgroundColor: color, transform: 'scaleY(0.46)' }}
      />
    </span>
  );
};

interface DisplayRow {
  key: string;
  uri: string | null;
  title: string;
  artist: string;
  cover: string | null;
  isCurrent: boolean;
  contextUri?: string;
}

const PANEL_OPTIONS: { id: AppPanel; label: string }[] = [
  { id: 'queue', label: "File d'attente" },
  { id: 'context', label: 'Playlist en cours' },
  { id: 'recent', label: 'Récents' },
];

function matchesCurrentTrack(
  item: { uri?: string | null; title?: string | null; artist?: string | null },
  playbackUri: string | null,
  track: TrackInfo | null
): boolean {
  const normItemTitle = (item.title ?? '').trim().toLowerCase();
  const normItemArtist = (item.artist ?? '').trim().toLowerCase();
  const normTrackTitle = (track?.title ?? '').trim().toLowerCase();
  const normTrackArtist = (track?.artist ?? '').trim().toLowerCase();

  if (
    track &&
    normItemTitle &&
    normItemArtist &&
    normItemTitle === normTrackTitle &&
    normItemArtist === normTrackArtist
  ) {
    return true;
  }
  if (playbackUri && item.uri && item.uri === playbackUri) {
    // Do not highlight a stale playback.uri row if live track title+artist clearly disagree
    if (track && normItemTitle && normItemArtist) {
      return false;
    }
    return true;
  }
  return false;
}

export interface FloatingListenListProps {
  open: boolean;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  size?: AppPanelSize;
  panel: AppPanel;
  onChangePanel: (panel: AppPanel) => void;
  clockPosition: ClockPosition | string;
  clockBottomPx?: number | null;
  layoutBox?: ResolvedLayout['floatingList'];
  disablePositionTransition?: boolean;
  controlsTransitionClass: string;
  dominantColor: string;
  playing: boolean;
  beatRef: React.MutableRefObject<BeatSnapshot>;
  track: TrackInfo | null;
  history: TrackInfo[];
  isSpotifyConnected: boolean;
  playback: SpotifyPlaybackState;
  queueItems: SpotifyItem[];
  contextTracks: SpotifyTracksMessage | null;
  contextTracksLoading: boolean;
  recentItems: SpotifyItem[];
  recentLoading: boolean;
  recentError: { code: string | null; message: string } | null;
  onRefreshQueue: () => void;
  onLoadContextTracks: (uri: string, offset?: number) => void;
  onLoadRecent: () => void;
  onPlayUri: (uri: string, contextUri?: string) => void;
  onOpenSpotifySettings: () => void;
  onMenuOpenChange?: (open: boolean) => void;
  onSetOpen?: (open: boolean) => void;
}

export const FloatingListenList: React.FC<FloatingListenListProps> = ({
  open,
  collapsed = false,
  onToggleCollapsed,
  size = 'medium',
  panel,
  onChangePanel,
  clockPosition,
  clockBottomPx = null,
  layoutBox,
  disablePositionTransition = false,
  controlsTransitionClass,
  dominantColor,
  playing,
  beatRef,
  track,
  history,
  isSpotifyConnected,
  playback,
  queueItems,
  contextTracks,
  contextTracksLoading,
  recentItems,
  recentLoading,
  recentError,
  onRefreshQueue,
  onLoadContextTracks,
  onLoadRecent,
  onPlayUri,
  onOpenSpotifySettings,
  onMenuOpenChange,
  onSetOpen,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [refreshCooling, setRefreshCooling] = useState(false);

  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeRowRef = useRef<HTMLElement | null>(null);
  const lastRefreshAtRef = useRef<number>(0);
  const cooldownTimerRef = useRef<number | null>(null);

  // Track single-shot requests per panel opening to avoid spamming Spotify or auto-retrying
  const wasOpenRef = useRef(false);
  const lastPanelRef = useRef<AppPanel>(panel);
  const requestedQueueForOpenRef = useRef(false);
  const requestedRecentForOpenRef = useRef(false);
  const requestedContextUriRef = useRef<string | null>(null);

  useEffect(() => {
    onMenuOpenChange?.(menuOpen);
  }, [menuOpen, onMenuOpenChange]);

  useEffect(() => {
    if (!open && menuOpen) {
      setMenuOpen(false);
    }
  }, [open, menuOpen]);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, []);

  // Close menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [menuOpen]);

  // Trigger single-shot requests when opening or switching panel
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      requestedQueueForOpenRef.current = false;
      requestedRecentForOpenRef.current = false;
      requestedContextUriRef.current = null;
      return;
    }

    const justOpened = !wasOpenRef.current;
    const panelChanged = lastPanelRef.current !== panel;
    wasOpenRef.current = true;
    lastPanelRef.current = panel;

    if (!isSpotifyConnected) return;

    if (panel === 'queue' && (justOpened || panelChanged || !requestedQueueForOpenRef.current)) {
      if (!requestedQueueForOpenRef.current) {
        requestedQueueForOpenRef.current = true;
        onRefreshQueue();
      }
    } else if (panel === 'recent' && (justOpened || panelChanged || !requestedRecentForOpenRef.current)) {
      if (!requestedRecentForOpenRef.current) {
        requestedRecentForOpenRef.current = true;
        onLoadRecent();
      }
    } else if (panel === 'context') {
      const ctxUri = playback.contextUri;
      if (!ctxUri) {
        requestedContextUriRef.current = null;
        return;
      }
      if (isSameContextUri(contextTracks?.uri, ctxUri)) {
        requestedContextUriRef.current = ctxUri;
        return;
      }
      if (!isSameContextUri(requestedContextUriRef.current, ctxUri)) {
        requestedContextUriRef.current = ctxUri;
        onLoadContextTracks(ctxUri, 0);
      }
    }
  }, [
    open,
    panel,
    isSpotifyConnected,
    playback.contextUri,
    contextTracks?.uri,
    onRefreshQueue,
    onLoadRecent,
    onLoadContextTracks,
  ]);

  const handleManualRefresh = () => {
    if (!isSpotifyConnected) return;
    const now = performance.now();
    if (now - lastRefreshAtRef.current < REFRESH_THROTTLE_MS) return;
    lastRefreshAtRef.current = now;
    setRefreshCooling(true);
    if (cooldownTimerRef.current !== null) {
      window.clearTimeout(cooldownTimerRef.current);
    }
    cooldownTimerRef.current = window.setTimeout(() => {
      setRefreshCooling(false);
    }, REFRESH_THROTTLE_MS);

    if (panel === 'queue') {
      onRefreshQueue();
    } else if (panel === 'context') {
      if (playback.contextUri) {
        requestedContextUriRef.current = playback.contextUri;
        onLoadContextTracks(playback.contextUri, 0);
      }
    } else if (panel === 'recent') {
      onLoadRecent();
    }
  };

  const handleSelectPanel = (next: AppPanel) => {
    setMenuOpen(false);
    if (next === panel) return;
    if (next === 'queue') requestedQueueForOpenRef.current = false;
    if (next === 'recent') requestedRecentForOpenRef.current = false;
    if (next === 'context') requestedContextUriRef.current = null;
    onChangePanel(next);
  };

  const markCoverFailed = (key: string) => {
    setFailedCovers((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  // Build rows based on selected panel and connection/error state
  const historyRows: DisplayRow[] = useMemo(
    () =>
      history.map((item, idx) => ({
        key: `hist-${item.title}-${item.artist}-${idx}`,
        uri: null,
        title: item.title,
        artist: item.artist,
        cover: item.cover,
        isCurrent: matchesCurrentTrack(item, playback.uri, track),
      })),
    [history, playback.uri, track]
  );

  const hasMatchingContextTracks =
    Boolean(playback.contextUri) && isSameContextUri(contextTracks?.uri, playback.contextUri);

  const canonicalPlaybackContextUri = isLikedTracksUri(playback.contextUri)
    ? LIKED_TRACKS_URI
    : playback.contextUri;

  const rows: DisplayRow[] = useMemo(() => {
    const withLiveCover = (row: DisplayRow): DisplayRow =>
      row.isCurrent && track?.cover ? { ...row, cover: track.cover } : row;

    if (panel === 'queue') {
      if (!isSpotifyConnected) return [];
      return queueItems.map((item, idx) =>
        withLiveCover({
          key: `q-${item.id ?? item.uri ?? idx}-${idx}`,
          uri: item.uri,
          title: item.title ?? 'Titre inconnu',
          artist: item.artist ?? 'Artiste inconnu',
          cover: item.cover,
          isCurrent: matchesCurrentTrack(item, playback.uri, track),
        })
      );
    }

    if (panel === 'context') {
      if (!isSpotifyConnected || !playback.contextUri || !hasMatchingContextTracks || !contextTracks) {
        return [];
      }
      return contextTracks.items.map((item, idx) =>
        withLiveCover({
          key: `ctx-${item.id ?? item.uri ?? idx}-${idx}`,
          uri: item.uri,
          title: item.title ?? 'Titre inconnu',
          artist: item.artist ?? 'Artiste inconnu',
          cover: item.cover,
          isCurrent: matchesCurrentTrack(item, playback.uri, track),
          contextUri: canonicalPlaybackContextUri ?? undefined,
        })
      );
    }

    // recent
    if (!isSpotifyConnected) return historyRows;
    if (recentError?.code === 'forbidden' || recentError?.code === 'rate_limited') {
      return historyRows;
    }
    if (recentItems.length > 0) {
      return recentItems.map((item, idx) =>
        withLiveCover({
          key: `rc-${item.id ?? item.uri ?? idx}-${idx}`,
          uri: item.uri,
          title: item.title ?? 'Titre inconnu',
          artist: item.artist ?? 'Artiste inconnu',
          cover: item.cover,
          isCurrent: matchesCurrentTrack(item, playback.uri, track),
        })
      );
    }
    return historyRows;
  }, [
    panel,
    isSpotifyConnected,
    queueItems,
    playback.contextUri,
    canonicalPlaybackContextUri,
    playback.uri,
    hasMatchingContextTracks,
    contextTracks,
    recentItems,
    recentError,
    historyRows,
    track,
  ]);

  // Keep active row visible inside the list scroll container ONLY (never scrollIntoView)
  const activeKey = useMemo(() => rows.find((r) => r.isCurrent)?.key ?? null, [rows]);

  useEffect(() => {
    if (!open || collapsed || !activeKey) return;
    const container = scrollContainerRef.current;
    const rowEl = activeRowRef.current;
    if (!container || !rowEl) return;

    const cRect = container.getBoundingClientRect();
    const rRect = rowEl.getBoundingClientRect();
    const padding = 10;
    // Account for bottom fade mask (keep active row comfortably above the faded bottom)
    const bottomSafe = cRect.bottom - Math.min(44, cRect.height * 0.16);

    if (rRect.top < cRect.top + padding) {
      container.scrollTo({
        top: Math.max(0, container.scrollTop - (cRect.top + padding - rRect.top)),
        behavior: 'smooth',
      });
    } else if (rRect.bottom > bottomSafe) {
      container.scrollTo({
        top: container.scrollTop + (rRect.bottom - bottomSafe),
        behavior: 'smooth',
      });
    }
  }, [open, collapsed, activeKey, panel]);

  const panelTitle =
    panel === 'queue'
      ? "File d'attente"
      : panel === 'context'
        ? 'Playlist en cours'
        : 'Récents';

  const subtitle = useMemo(() => {
    if (panel === 'queue') return 'À suivre sur Spotify';
    if (panel === 'recent') return 'Écoutés récemment';
    if (!isSpotifyConnected) return 'Playlist en cours';
    if (!playback.contextUri) return 'Aucune playlist en cours';
    if (isLikedTracksUri(playback.contextUri)) return 'Titres likés';
    if (hasMatchingContextTracks && contextTracks?.title) return contextTracks.title;
    if (contextTracksLoading) return 'Chargement…';
    return 'Playlist en cours';
  }, [
    panel,
    isSpotifyConnected,
    playback.contextUri,
    hasMatchingContextTracks,
    contextTracks?.title,
    contextTracksLoading,
  ]);

  const miniCovers = useMemo(() => rows.slice(0, 3), [rows]);
  const isClockLeft = clockPosition === 'left';
  const isLoading =
    (panel === 'context' && contextTracksLoading) || (panel === 'recent' && recentLoading);

  const sizeConfig = PANEL_SIZE_CONFIG[size];
  const anchorTop = collapsed ? true : layoutBox ? layoutBox.anchorY === 'top' : isClockLeft;
  const containerStyle: React.CSSProperties = layoutBox
    ? {
        perspective: '1200px',
        left: layoutBox.leftCss,
        top: layoutBox.topCss,
        width: layoutBox.widthCss,
        height: `${Math.round(layoutBox.height)}px`,
        transition: disablePositionTransition
          ? 'none'
          : 'left 450ms ease-out, top 450ms ease-out, width 450ms ease-out, height 300ms ease-out',
      }
    : {
        perspective: '1200px',
        left: '28px',
        width: `${sizeConfig.width}px`,
        bottom: collapsed ? undefined : '112px',
        top: isClockLeft
          ? typeof clockBottomPx === 'number' && clockBottomPx > 0
            ? `${clockBottomPx + 12}px`
            : 'calc(10% + 14vh + 12px)'
          : '64px',
      };

  return (
    <div
      className={`pointer-events-none absolute z-[30] flex ${
        layoutBox ? '' : 'max-w-[calc(50%-160px)]'
      } ${anchorTop ? 'items-start' : 'items-center'} ${controlsTransitionClass}`}
      style={containerStyle}
    >
      {/* Restore pill when list is hidden */}
      {!open && onSetOpen && (
        <button
          type="button"
          onClick={() => onSetOpen(true)}
          aria-label="Afficher Continuer l'écoute"
          title="Continuer l'écoute"
          className="lazyice-glass pointer-events-auto absolute left-0 top-0 z-10 flex cursor-pointer items-center gap-2 whitespace-nowrap px-3 py-1.5 text-[12.5px] font-medium text-white/85 shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-colors duration-200 hover:border-white/25 hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          style={{ borderRadius: '999px' }}
        >
          <EyeIcon size={13} className="text-white/75" />
          <span>Continuer l&apos;écoute</span>
        </button>
      )}
      <aside
        aria-label="Continuer l'écoute"
        aria-hidden={!open}
        className={`flex max-h-full w-full flex-col transition-transform duration-[400ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          open ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        style={{
          transform: open
            ? 'rotateY(14deg) translateX(0px)'
            : `rotateY(14deg) translateX(-${sizeConfig.width + 48}px)`,
          transformOrigin: 'left center',
        }}
      >
        {/* Header: 3 overlapping mini covers, title + chevron menu, subtitle, collapse/refresh/eye round buttons */}
        <div
          className={`flex shrink-0 items-center gap-2.5 pr-1 transition-[margin-bottom] duration-300 ease-out ${
            collapsed ? 'mb-0' : 'mb-3'
          }`}
        >
          <div className="flex shrink-0 items-center" aria-hidden="true">
            {miniCovers.length > 0 ? (
              miniCovers.map((c, idx) => {
                const coverKey = `mini-${panel}-${c.key}:${c.cover ?? ''}`;
                return (
                  <div
                    key={coverKey}
                    className={`shrink-0 overflow-hidden border border-white/15 bg-white/[0.08] shadow-[0_4px_12px_rgba(0,0,0,0.45)] ${
                      idx > 0 ? sizeConfig.miniOverlapClass : ''
                    }`}
                    style={{
                      width: `${sizeConfig.miniCoverPx}px`,
                      height: `${sizeConfig.miniCoverPx}px`,
                      borderRadius: `${sizeConfig.miniRadiusPx}px`,
                      zIndex: 3 - idx,
                    }}
                  >
                    {c.cover && !failedCovers[coverKey] ? (
                      <img
                        src={c.cover}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={() => markCoverFailed(coverKey)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-white/[0.08]">
                        <MusicNoteIcon size={sizeConfig.miniIconPx} className="text-white/45" />
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div
                className="flex shrink-0 items-center justify-center border border-white/15 bg-white/[0.08]"
                style={{
                  width: `${sizeConfig.miniCoverPx}px`,
                  height: `${sizeConfig.miniCoverPx}px`,
                  borderRadius: `${sizeConfig.miniRadiusPx}px`,
                }}
              >
                <MusicNoteIcon size={sizeConfig.miniIconPx} className="text-white/45" />
              </div>
            )}
          </div>

          <div ref={menuContainerRef} className="relative min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="group flex max-w-full cursor-pointer items-center gap-1 rounded-lg px-1 py-0.5 text-left transition-colors hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35"
            >
              <span
                className="truncate font-semibold leading-tight text-white"
                style={{
                  fontSize: `${sizeConfig.titleFontPx}px`,
                  textShadow: '0 1px 10px rgba(0,0,0,0.65)',
                }}
              >
                {panelTitle}
              </span>
              <ChevronDownIcon
                size={14}
                className={`shrink-0 text-white/65 transition-transform duration-200 group-hover:text-white ${
                  menuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            <div
              className="truncate px-1 leading-tight text-white/60"
              style={{
                fontSize: `${sizeConfig.subtitleFontPx}px`,
                textShadow: '0 1px 8px rgba(0,0,0,0.65)',
              }}
            >
              {subtitle}
            </div>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Contenu de la liste"
                className="lazyice-glass absolute left-0 top-full z-50 mt-2 w-[196px] overflow-hidden p-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.5)]"
                style={{ borderRadius: '16px' }}
              >
                {PANEL_OPTIONS.map((opt) => {
                  const selected = opt.id === panel;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => handleSelectPanel(opt.id)}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-[11px] px-2.5 py-2 text-left text-[13px] transition-colors ${
                        selected
                          ? 'bg-white/[0.14] font-semibold text-white'
                          : 'text-white/75 hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: dominantColor }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onToggleCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapsed}
                aria-label={collapsed ? 'Agrandir' : 'Réduire'}
                title={collapsed ? 'Agrandir' : 'Réduire'}
                aria-expanded={!collapsed}
                className="flex h-[28px] w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white/75 backdrop-blur-md transition-all hover:bg-white/[0.14] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35"
              >
                <ChevronDownIcon
                  size={14}
                  className={`transition-transform duration-300 ease-out ${
                    collapsed ? 'rotate-0' : 'rotate-180'
                  }`}
                />
              </button>
            )}
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={!isSpotifyConnected || refreshCooling}
              aria-label="Actualiser la liste"
              title="Actualiser"
              className="flex h-[28px] w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white/75 backdrop-blur-md transition-all hover:bg-white/[0.14] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35 disabled:cursor-default disabled:opacity-40"
            >
              <RefreshIcon size={13} className={isLoading ? 'animate-spin' : ''} />
            </button>
            {onSetOpen && (
              <button
                type="button"
                onClick={() => onSetOpen(false)}
                aria-label="Masquer Continuer l'écoute"
                title="Masquer"
                className="flex h-[28px] w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white/75 backdrop-blur-md transition-all hover:bg-white/[0.14] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35"
              >
                <EyeIcon size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Rows fold/unfold wrapper (300ms smooth transition) */}
        <div
          aria-hidden={collapsed}
          className={`grid min-h-0 flex-1 transition-[grid-template-rows,opacity] duration-300 ease-out ${
            collapsed
              ? 'pointer-events-none grid-rows-[0fr] opacity-0'
              : 'grid-rows-[1fr] opacity-100'
          }`}
        >
          <div className="flex h-full min-h-0 flex-col overflow-hidden">
            {/* Floating scrollable list (no panel background, fades out at bottom 85% -> 100%) */}
            <div
              ref={scrollContainerRef}
              onScroll={(e) => {
                if (e.currentTarget.scrollLeft !== 0) {
                  e.currentTarget.scrollLeft = 0;
                }
              }}
              className="lazyice-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-6 pr-1"
              style={{
                maskImage: 'linear-gradient(to bottom, black 0%, black 85%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 85%, transparent 100%)',
              }}
            >
              {/* Spotify not connected message for queue / context */}
              {(panel === 'queue' || panel === 'context') && !isSpotifyConnected ? (
                <div
                  className="px-2 py-3 leading-snug text-white/75"
                  style={{
                    fontSize: `${sizeConfig.emptyFontPx}px`,
                    textShadow: '0 1px 10px rgba(0,0,0,0.7)',
                  }}
                >
                  <div>Connecte Spotify dans les réglages</div>
              <button
                type="button"
                onClick={onOpenSpotifySettings}
                className="mt-1.5 cursor-pointer text-[12.5px] font-medium underline underline-offset-2 transition-opacity hover:opacity-85"
                style={{ color: dominantColor }}
              >
                Réglages
              </button>
            </div>
          ) : panel === 'context' && !playback.contextUri ? (
            <div
              className="px-2 py-3 text-[13px] text-white/60"
              style={{ textShadow: '0 1px 10px rgba(0,0,0,0.7)' }}
            >
              Aucune playlist en cours
            </div>
          ) : (
            <>
              {/* Recent error banner (forbidden / rate_limited / generic) shown above session history */}
              {panel === 'recent' && isSpotifyConnected && recentError && (
                <div
                  className="mb-2.5 rounded-[12px] border border-amber-300/20 bg-amber-500/[0.08] px-3 py-2 text-[12px] leading-snug text-amber-300/95 backdrop-blur-md"
                  style={{ textShadow: '0 1px 6px rgba(0,0,0,0.45)' }}
                >
                  <div>{recentError.message}</div>
                  {recentError.code === 'forbidden' && (
                    <button
                      type="button"
                      onClick={onOpenSpotifySettings}
                      className="mt-1 cursor-pointer font-semibold text-amber-200 underline underline-offset-2 hover:text-white"
                    >
                      Réglages
                    </button>
                  )}
                </div>
              )}

              {rows.length === 0 ? (
                <div
                  className="px-2 py-3 text-[13px] text-white/55"
                  style={{ textShadow: '0 1px 10px rgba(0,0,0,0.7)' }}
                >
                  {isLoading
                    ? 'Chargement…'
                    : panel === 'queue'
                      ? "La file d'attente est vide"
                      : panel === 'context'
                        ? 'Aucun titre dans ce contexte'
                        : 'Aucun morceau récent'}
                </div>
              ) : (
                <div className="space-y-1">
                  {rows.map((row) => {
                    const coverKey = `${row.key}:${row.cover ?? ''}`;
                    const coverFailed = Boolean(failedCovers[coverKey]);
                    const clickable = Boolean(row.uri);
                    const rowClass = `flex w-full items-center gap-2.5 rounded-[14px] px-2 py-1.5 text-left transition-all duration-200 ${
                      row.isCurrent
                        ? 'lazyice-glass'
                        : clickable
                          ? 'hover:bg-white/[0.07]'
                          : 'hover:bg-white/[0.05]'
                    }`;

                    const content = (
                      <>
                        <div
                          className="shrink-0 overflow-hidden border border-white/10 bg-white/[0.07] shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
                          style={{
                            width: `${sizeConfig.rowCoverPx}px`,
                            height: `${sizeConfig.rowCoverPx}px`,
                            borderRadius: `${sizeConfig.rowRadiusPx}px`,
                          }}
                        >
                          {row.cover && !coverFailed ? (
                            <img
                              src={row.cover}
                              alt=""
                              referrerPolicy="no-referrer"
                              onError={() => markCoverFailed(coverKey)}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <MusicNoteIcon size={sizeConfig.rowIconPx} className="text-white/45" />
                            </div>
                          )}
                        </div>
                        <div
                          className="min-w-0 flex-1"
                          style={{ textShadow: '0 1px 10px rgba(0,0,0,0.68)' }}
                        >
                          <div
                            className={`truncate font-semibold leading-snug ${
                              row.isCurrent ? '' : 'text-white/90'
                            }`}
                            style={{
                              fontSize: `${sizeConfig.rowTitleFontPx}px`,
                              ...(row.isCurrent ? { color: dominantColor } : undefined),
                            }}
                          >
                            {row.title}
                          </div>
                          <div
                            className="truncate leading-snug text-white/55"
                            style={{ fontSize: `${sizeConfig.rowArtistFontPx}px` }}
                          >
                            {row.artist}
                          </div>
                        </div>
                        {row.isCurrent && (
                          <div className="shrink-0 pr-1">
                            <EqualizerBars
                              color={dominantColor}
                              playing={playing}
                              beatRef={beatRef}
                            />
                          </div>
                        )}
                      </>
                    );

                    if (clickable && row.uri) {
                      return (
                        <button
                          key={row.key}
                          ref={(el) => {
                            if (row.isCurrent) activeRowRef.current = el;
                          }}
                          type="button"
                          onClick={() => onPlayUri(row.uri!, row.contextUri)}
                          className={`${rowClass} cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35`}
                        >
                          {content}
                        </button>
                      );
                    }

                    return (
                      <div
                        key={row.key}
                        ref={(el) => {
                          if (row.isCurrent) activeRowRef.current = el;
                        }}
                        className={rowClass}
                      >
                        {content}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
