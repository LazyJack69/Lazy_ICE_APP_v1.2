import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArtistPageView } from './ArtistPageView';
import {
  InstrumentalCountdownDots,
  LYRICS_LEAD_MS,
  findCountdownGap,
  formatLyricsOffset,
} from './InstrumentalCountdown';
import {
  OFFSET_FINE_MAX_INDEX,
  OFFSET_FINE_MIN_INDEX,
  OFFSET_MAX_MS,
  OFFSET_MIN_MS,
  OFFSET_STEPS_MS,
  OFFSET_TICKS,
  OFFSET_ZERO_INDEX,
  nearestIndex,
  nextOffset,
} from '../utils/lyricsOffset';
import {
  BackIcon,
  CheckIcon,
  CloseIcon,
  HeartIcon,
  ListIcon,
  MusicNoteIcon,
  PlayIcon,
  PlusIcon,
} from './icons';
import { getInterpolatedPositionMs, useEngine } from '../engine/EngineProvider';
import { hexWithAlpha } from '../utils/color';
import {
  LIKED_TRACKS_URI,
  formatTimeMs,
  isLikedTracksUri,
  isSameTrack,
} from '../utils/format';

export type SidePanelTab = 'lyrics' | 'queue' | 'playlists' | 'recents';

const LYRICS_SHIMMER_MS = 3000;
const MANUAL_SCROLL_PAUSE_MS = 5000;

export interface SidePanelContentProps {
  open: boolean;
  activeTab: SidePanelTab;
  onChangeTab: (tab: SidePanelTab) => void;
  dominantColor: string;
  onOpenSettings: () => void;
  onOpenCollection: (uri: string) => void;
  /** Optional external lyric index if caller already tracks it inside its own rAF loop */
  currentLyricIdx?: number;
  /** Increment to open the "Autres versions" lyrics sub-panel from outside */
  openVersionsSeq?: number;
}

const SIDE_TABS: { id: SidePanelTab; label: string }[] = [
  { id: 'lyrics', label: 'Paroles' },
  { id: 'queue', label: "File d'attente" },
  { id: 'playlists', label: 'Playlists' },
  { id: 'recents', label: 'Récents' },
];

export const SidePanelContent: React.FC<SidePanelContentProps> = ({
  open,
  activeTab,
  onChangeTab,
  dominantColor,
  onOpenSettings,
  onOpenCollection,
  currentLyricIdx: externalLyricIdx,
  openVersionsSeq,
}) => {
  const {
    track,
    history,
    lyrics,
    lyricsResults,
    lyricsSearchLoading,
    lyricsSearchError,
    playing,
    playbackRef,
    beatRef,
    spotifyAuth,
    queue,
    playlists,
    playlistsLoading,
    playlistsError,
    trackList,
    trackListLoading,
    artistPage,
    artistPageLoading,
    artistPageError,
    loadPlaylists,
    loadTracks,
    clearTrackList,
    clearArtistPage,
    refreshQueue,
    playUri,
    addToQueue,
    seekTo,
    setLyricsOffset,
    searchLyricsVersions,
    clearLyricsResults,
    pickLyricsVersion,
    resetLyricsVersion,
  } = useEngine();

  const isSpotifyConnected = spotifyAuth.connected;
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [internalLyricIdx, setInternalLyricIdx] = useState(-1);
  const currentLyricIdx = externalLyricIdx !== undefined ? externalLyricIdx : internalLyricIdx;

  // Countdown gap tracking (only updates state when entering/exiting a gap)
  const [countdownAfterIdx, setCountdownAfterIdx] = useState<number | null>(null);

  // Lyrics offset debounced UI state (always synced back to lyrics.offsetMs from engine)
  const [pendingOffsetMs, setPendingOffsetMs] = useState<number | null>(null);
  const pendingOffsetRef = useRef<number | null>(null);
  const offsetDebounceTimerRef = useRef<number | null>(null);
  const displayedOffsetMs = pendingOffsetMs !== null ? pendingOffsetMs : lyrics.offsetMs;

  useEffect(() => {
    if (offsetDebounceTimerRef.current === null) {
      pendingOffsetRef.current = null;
      setPendingOffsetMs(null);
    }
  }, [lyrics.offsetMs]);

  useEffect(() => {
    return () => {
      if (offsetDebounceTimerRef.current !== null) {
        window.clearTimeout(offsetDebounceTimerRef.current);
      }
    };
  }, []);

  // Reset pending offset on track change
  useEffect(() => {
    if (offsetDebounceTimerRef.current !== null) {
      window.clearTimeout(offsetDebounceTimerRef.current);
      offsetDebounceTimerRef.current = null;
    }
    pendingOffsetRef.current = null;
    setPendingOffsetMs(null);
  }, [track?.title]);

  const scheduleAbsoluteOffset = useCallback(
    (rawMs: number) => {
      const next = Math.round(rawMs);
      pendingOffsetRef.current = next;
      setPendingOffsetMs(next);
      if (offsetDebounceTimerRef.current !== null) {
        window.clearTimeout(offsetDebounceTimerRef.current);
      }
      offsetDebounceTimerRef.current = window.setTimeout(() => {
        offsetDebounceTimerRef.current = null;
        setLyricsOffset(next);
        pendingOffsetRef.current = null;
        setPendingOffsetMs(null);
      }, 250);
    },
    [setLyricsOffset]
  );

  const scheduleOffsetStep = useCallback(
    (dir: 1 | -1) => {
      const base = pendingOffsetRef.current !== null ? pendingOffsetRef.current : lyrics.offsetMs;
      scheduleAbsoluteOffset(nextOffset(base, dir));
    },
    [lyrics.offsetMs, scheduleAbsoluteOffset]
  );

  const resetOffsetImmediate = useCallback(() => {
    if (offsetDebounceTimerRef.current !== null) {
      window.clearTimeout(offsetDebounceTimerRef.current);
      offsetDebounceTimerRef.current = null;
    }
    pendingOffsetRef.current = 0;
    setPendingOffsetMs(0);
    setLyricsOffset(0);
    window.setTimeout(() => {
      if (offsetDebounceTimerRef.current === null) {
        pendingOffsetRef.current = null;
        setPendingOffsetMs(null);
      }
    }, 260);
  }, [setLyricsOffset]);

  // "Autres versions" glass sub-panel state
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versionsQuery, setVersionsQuery] = useState('');
  const versionsInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (lyricsResults && versionsOpen) {
      setVersionsQuery(lyricsResults.query);
    }
  }, [lyricsResults, versionsOpen]);

  useEffect(() => {
    setVersionsOpen(false);
    clearLyricsResults();
  }, [track?.title, clearLyricsResults]);

  const openVersionsPanel = () => {
    if (versionsOpen) {
      setVersionsOpen(false);
      return;
    }
    setVersionsOpen(true);
    setVersionsQuery(track ? `${track.artist} ${track.title}` : '');
    searchLyricsVersions();
    window.requestAnimationFrame(() => versionsInputRef.current?.focus());
  };

  const lastOpenVersionsSeqRef = useRef<number>(0);
  useEffect(() => {
    if (!openVersionsSeq || openVersionsSeq === lastOpenVersionsSeqRef.current) return;
    lastOpenVersionsSeqRef.current = openVersionsSeq;
    clearTrackList();
    clearArtistPage();
    setVersionsOpen(true);
    setVersionsQuery(track ? `${track.artist} ${track.title}` : '');
    searchLyricsVersions();
    window.requestAnimationFrame(() => versionsInputRef.current?.focus());
  }, [openVersionsSeq, track, clearTrackList, clearArtistPage, searchLyricsVersions]);

  // Shimmer grace window on track change while lyrics are empty (up to 3s, skipped when instrumental)
  const [inLyricsGraceWindow, setInLyricsGraceWindow] = useState(false);
  useEffect(() => {
    if (!track || lyrics.instrumental || lyrics.lines.length > 0) {
      setInLyricsGraceWindow(false);
      return;
    }
    setInLyricsGraceWindow(true);
    const t = window.setTimeout(() => setInLyricsGraceWindow(false), LYRICS_SHIMMER_MS);
    return () => window.clearTimeout(t);
  }, [track?.title, lyrics.instrumental, lyrics.lines.length]);

  // rAF loop: tracks current synced lyric line (when caller doesn't pass externalLyricIdx)
  // and instrumental >= 6s countdown slot (state updates only on transitions)
  useEffect(() => {
    if (
      !open ||
      activeTab !== 'lyrics' ||
      !track ||
      !lyrics.synced ||
      lyrics.instrumental ||
      lyrics.lines.length === 0
    ) {
      if (externalLyricIdx === undefined) setInternalLyricIdx(-1);
      setCountdownAfterIdx(null);
      return;
    }

    let rafId = 0;
    let lastIdx = -99;
    let lastGapAfter: number | null = -99;
    const tick = () => {
      rafId = window.requestAnimationFrame(tick);
      const posMs = getInterpolatedPositionMs(playbackRef.current, track.durationMs);

      if (externalLyricIdx === undefined) {
        const leadPosMs = posMs + LYRICS_LEAD_MS;
        let idx = -1;
        for (let i = 0; i < lyrics.lines.length; i++) {
          if (lyrics.lines[i].timeMs <= leadPosMs) {
            idx = i;
          } else {
            break;
          }
        }
        if (idx !== lastIdx) {
          lastIdx = idx;
          setInternalLyricIdx(idx);
        }
      }

      const gap = findCountdownGap(lyrics.lines, posMs);
      const gapAfter = gap && gap.active ? gap.afterIndex : null;
      if (gapAfter !== lastGapAfter) {
        lastGapAfter = gapAfter;
        setCountdownAfterIdx(gapAfter);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [externalLyricIdx, open, activeTab, track, lyrics, playing, playbackRef]);

  // Load playlists/queue at most once per tab opening (never auto-retry on failure)
  const playlistsAttemptedRef = useRef<boolean>(false);
  const queueAttemptedRef = useRef<boolean>(false);
  const playlistsCountRef = useRef<number>(playlists.length);
  playlistsCountRef.current = playlists.length;

  useEffect(() => {
    if (!isSpotifyConnected || !open) {
      playlistsAttemptedRef.current = false;
      queueAttemptedRef.current = false;
      return;
    }
    if (activeTab !== 'playlists') {
      playlistsAttemptedRef.current = false;
    }
    if (activeTab !== 'queue') {
      queueAttemptedRef.current = false;
    }
    if (activeTab === 'playlists') {
      if (!playlistsAttemptedRef.current && playlistsCountRef.current === 0) {
        playlistsAttemptedRef.current = true;
        loadPlaylists();
      }
    } else if (activeTab === 'queue') {
      if (!queueAttemptedRef.current) {
        queueAttemptedRef.current = true;
        refreshQueue();
      }
    }
  }, [activeTab, isSpotifyConnected, open, loadPlaylists, refreshQueue]);

  const handleRetryPlaylists = useCallback(() => {
    playlistsAttemptedRef.current = true;
    loadPlaylists();
  }, [loadPlaylists]);

  // Smooth auto-scroll to keep active lyric line at ~40% height (pauses 5s on manual scroll)
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const manualScrollUntilRef = useRef<number>(0);

  const handleLyricsUserScroll = useCallback(() => {
    manualScrollUntilRef.current = performance.now() + MANUAL_SCROLL_PAUSE_MS;
  }, []);

  useEffect(() => {
    if (!open || activeTab !== 'lyrics' || trackList || !lyrics.synced || currentLyricIdx < 0) {
      return;
    }
    if (performance.now() < manualScrollUntilRef.current) return;

    const container = lyricsScrollRef.current;
    const activeEl = lineRefs.current[currentLyricIdx];
    if (!container || !activeEl) return;

    const targetScrollTop =
      activeEl.offsetTop - container.clientHeight * 0.4 + activeEl.offsetHeight * 0.5;
    container.scrollTo({
      top: Math.max(0, targetScrollTop),
      behavior: 'smooth',
    });
  }, [currentLyricIdx, open, activeTab, trackList, lyrics.synced]);

  const markCoverFailed = (id: string) => {
    setFailedCovers((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const renderConnectSpotifyCta = (label: string) => (
    <div className="flex h-full flex-col items-center justify-center px-5 py-8 text-center">
      <p className="text-[13px] leading-relaxed text-white/55">{label}</p>
      <button
        type="button"
        onClick={onOpenSettings}
        className="mt-3.5 cursor-pointer rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[12px] font-medium text-white/90 transition-colors hover:bg-white/[0.14]"
      >
        Connecte Spotify dans les réglages
      </button>
    </div>
  );

  return (
    <>
      {/* Tabs header */}
      <div className="flex shrink-0 items-center gap-0.5 border-b border-white/[0.07] px-2.5 py-2.5">
        {SIDE_TABS.map((t) => {
          const isArtistOpen = Boolean(artistPage || artistPageLoading || artistPageError);
          const active = !trackList && !trackListLoading && !isArtistOpen && activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                clearTrackList();
                clearArtistPage();
                onChangeTab(t.id);
              }}
              className={`cursor-pointer whitespace-nowrap rounded-[9px] px-2 py-1.5 text-[11px] font-medium transition-all duration-200 ${
                active
                  ? 'bg-white/14 text-white'
                  : 'text-white/50 hover:bg-white/[0.05] hover:text-white/85'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Detail View: Album / Playlist Tracks */}
      {trackList || trackListLoading ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center gap-2.5 border-b border-white/[0.07] px-3 py-3">
            <button
              type="button"
              aria-label="Retour"
              onClick={clearTrackList}
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/65 transition-colors hover:bg-white/10 hover:text-white"
            >
              <BackIcon size={15} />
            </button>
            {trackList?.cover ? (
              <img
                src={trackList.cover}
                alt={trackList.title ?? ''}
                referrerPolicy="no-referrer"
                className="h-10 w-10 shrink-0 rounded-[8px] border border-white/10 object-cover"
              />
            ) : isLikedTracksUri(trackList?.uri) ? (
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-white/15"
                style={{
                  background: `linear-gradient(135deg, ${dominantColor} 0%, ${hexWithAlpha(
                    dominantColor,
                    0.35
                  )} 58%, rgba(16,18,28,0.92) 100%)`,
                }}
              >
                <HeartIcon size={17} filled className="text-white" />
              </div>
            ) : null}
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-white">
                {trackList?.title ?? 'Chargement…'}
              </div>
              {trackList?.subtitle && (
                <div className="truncate text-[11.5px] text-white/50">
                  {trackList.subtitle}
                </div>
              )}
            </div>
            {trackList?.uri && (
              <button
                type="button"
                aria-label="Lire tout"
                title="Lire tout"
                onClick={() =>
                  playUri(
                    isLikedTracksUri(trackList.uri) ? LIKED_TRACKS_URI : trackList.uri!
                  )
                }
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#050608] transition-transform hover:scale-105"
                style={{ backgroundColor: dominantColor }}
              >
                <PlayIcon size={14} className="translate-x-[1px]" />
              </button>
            )}
          </div>

          <div className="lazyice-scroll flex-1 overflow-y-auto px-2.5 py-2.5">
            {trackListLoading && !trackList ? (
              <div className="space-y-2.5 p-2">
                <div className="lazyice-shimmer-1 h-10 rounded-[10px] bg-white/10" />
                <div className="lazyice-shimmer-2 h-10 rounded-[10px] bg-white/10" />
                <div className="lazyice-shimmer-3 h-10 rounded-[10px] bg-white/10" />
              </div>
            ) : (
              <div className="space-y-0.5">
                {trackList?.items.map((item, idx) => (
                  <div
                    key={`${item.id ?? item.uri ?? idx}-${idx}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (item.uri) {
                        const ctxUri = trackList.uri
                          ? isLikedTracksUri(trackList.uri)
                            ? LIKED_TRACKS_URI
                            : trackList.uri
                          : undefined;
                        playUri(item.uri, ctxUri);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && item.uri) {
                        const ctxUri = trackList.uri
                          ? isLikedTracksUri(trackList.uri)
                            ? LIKED_TRACKS_URI
                            : trackList.uri
                          : undefined;
                        playUri(item.uri, ctxUri);
                      }
                    }}
                    className="group flex cursor-pointer items-center gap-2.5 rounded-[10px] px-2 py-1.5 transition-colors hover:bg-white/[0.08]"
                  >
                    <span className="w-5 shrink-0 text-right text-[11px] tabular-nums text-white/35">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-medium text-white/90">
                        {item.title ?? 'Sans titre'}
                      </div>
                      <div className="truncate text-[11px] text-white/50">
                        {item.artist ?? ''}
                      </div>
                    </div>
                    {item.uri && (
                      <button
                        type="button"
                        aria-label="Ajouter à la file"
                        title="Ajouter à la file"
                        onClick={(e) => {
                          e.stopPropagation();
                          addToQueue(item.uri!);
                        }}
                        className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/45 opacity-0 transition-all hover:bg-white/15 hover:text-white group-hover:opacity-100"
                      >
                        <PlusIcon size={13} />
                      </button>
                    )}
                  </div>
                ))}

                {trackList?.hasMore && trackList.uri && (
                  <div className="pt-2 pb-1 text-center">
                    <button
                      type="button"
                      disabled={trackListLoading}
                      onClick={() => loadTracks(trackList.uri!, trackList.items.length)}
                      className="cursor-pointer rounded-full border border-white/12 bg-white/[0.06] px-4 py-1.5 text-[12px] font-medium text-white/85 transition-colors hover:bg-white/[0.12] disabled:opacity-50"
                    >
                      {trackListLoading ? 'Chargement…' : 'Afficher plus'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : artistPage || artistPageLoading || artistPageError ? (
        <ArtistPageView
          dominantColor={dominantColor}
          onBack={clearArtistPage}
          onOpenSettings={onOpenSettings}
          onOpenCollection={onOpenCollection}
        />
      ) : activeTab === 'lyrics' ? (
        <div className="relative flex min-h-0 flex-1 flex-col">
          {/* Pinned glass toolbar (only while a track plays) */}
          {track && (
            <div className="flex shrink-0 flex-col border-b border-white/[0.07] bg-white/[0.03] backdrop-blur-md">
              <div className="flex h-8 items-center justify-between gap-1.5 px-2.5">
                {lyrics.synced && !lyrics.instrumental && lyrics.lines.length > 0 ? (
                  <div
                    className="flex shrink-0 items-center gap-1.5"
                    title="Si les paroles arrivent trop tôt, appuie sur +"
                  >
                    <span className="text-[10.5px] font-medium text-white/55">Décalage</span>
                    <button
                      type="button"
                      disabled={displayedOffsetMs === 0}
                      onClick={resetOffsetImmediate}
                      title="Remettre le décalage à 0,0 s"
                      className={`rounded-[5px] px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                        displayedOffsetMs !== 0
                          ? 'cursor-pointer text-white/75 hover:bg-white/10 hover:text-white'
                          : 'cursor-default text-white/25'
                      }`}
                    >
                      Réinitialiser
                    </button>
                  </div>
                ) : (
                  <div className="min-w-0 flex-1" />
                )}

              <div className="flex min-w-0 items-center gap-1">
                {lyrics.custom && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/[0.08] py-0.5 pl-2 pr-1 text-[10px] font-medium text-white/85">
                    <span className="whitespace-nowrap">Version choisie</span>
                    <button
                      type="button"
                      aria-label="Revenir à la version automatique"
                      title="Revenir à la version automatique"
                      onClick={resetLyricsVersion}
                      className="flex h-3.5 w-3.5 cursor-pointer items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/15 hover:text-white"
                    >
                      <CloseIcon size={9} />
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  onClick={openVersionsPanel}
                  aria-label="Autres versions"
                  title="Autres versions"
                  className={`inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-[7px] px-1.5 text-[10.5px] font-medium transition-colors ${
                    versionsOpen
                      ? 'bg-white/15 text-white'
                      : 'text-white/65 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <ListIcon size={12} />
                  <span className="whitespace-nowrap">Autres versions</span>
                </button>
                </div>
              </div>

              {lyrics.synced && !lyrics.instrumental && lyrics.lines.length > 0 && (() => {
                const maxIdx = OFFSET_STEPS_MS.length - 1;
                const sliderIdx = nearestIndex(displayedOffsetMs);
                const sliderPct = (sliderIdx / maxIdx) * 100;
                const zeroPct = (OFFSET_ZERO_INDEX / maxIdx) * 100;
                const fineLeftPct = (OFFSET_FINE_MIN_INDEX / maxIdx) * 100;
                const fineWidthPct =
                  ((OFFSET_FINE_MAX_INDEX - OFFSET_FINE_MIN_INDEX) / maxIdx) * 100;
                const fillLeftPct = Math.min(zeroPct, sliderPct);
                const fillWidthPct = Math.abs(sliderPct - zeroPct);
                const atMin = displayedOffsetMs <= OFFSET_MIN_MS;
                const atMax = displayedOffsetMs >= OFFSET_MAX_MS;
                return (
                  <div
                    className="flex flex-col gap-1.5 border-t border-white/[0.05] px-2.5 pb-2 pt-1.5"
                    title="Si les paroles arrivent trop tôt, appuie sur +"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        aria-label="Plus tôt"
                        title="Plus tôt"
                        disabled={atMin}
                        onClick={() => scheduleOffsetStep(-1)}
                        className={`flex h-6 min-w-[32px] shrink-0 items-center justify-center rounded-[6px] border border-white/[0.08] bg-white/[0.05] px-2 text-[13px] font-medium leading-none transition-colors ${
                          atMin
                            ? 'cursor-not-allowed text-white/25 opacity-60'
                            : 'cursor-pointer text-white/80 hover:bg-white/[0.12] hover:text-white'
                        }`}
                      >
                        −
                      </button>
                      <span
                        onDoubleClick={resetOffsetImmediate}
                        title="Double-clique pour remettre à 0,0 s"
                        className="min-w-[54px] cursor-pointer select-none text-center text-[12px] font-semibold tabular-nums transition-colors"
                        style={{
                          color: displayedOffsetMs !== 0 ? dominantColor : 'rgba(255,255,255,0.78)',
                        }}
                      >
                        {formatLyricsOffset(displayedOffsetMs)}
                      </span>
                      <button
                        type="button"
                        aria-label="Plus tard"
                        title="Plus tard"
                        disabled={atMax}
                        onClick={() => scheduleOffsetStep(1)}
                        className={`flex h-6 min-w-[32px] shrink-0 items-center justify-center rounded-[6px] border border-white/[0.08] bg-white/[0.05] px-2 text-[13px] font-medium leading-none transition-colors ${
                          atMax
                            ? 'cursor-not-allowed text-white/25 opacity-60'
                            : 'cursor-pointer text-white/80 hover:bg-white/[0.12] hover:text-white'
                        }`}
                      >
                        +
                      </button>
                    </div>

                    <div className="flex flex-col gap-0.5">
                      <div className="app-no-drag relative flex h-4 items-center">
                        {/* Track background */}
                        <div className="pointer-events-none absolute inset-x-0 h-[3px] rounded-full bg-white/12" />
                        {/* Fine 0,1 s zone highlight (−1 s to +1 s) */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute h-[3px] rounded-full bg-white/30"
                          style={{
                            left: `${fineLeftPct}%`,
                            width: `${fineWidthPct}%`,
                          }}
                        />
                        {/* Active delta bar from 0 */}
                        {fillWidthPct > 0 && (
                          <div
                            className="pointer-events-none absolute h-[3px] rounded-full"
                            style={{
                              left: `${fillLeftPct}%`,
                              width: `${fillWidthPct}%`,
                              backgroundColor: dominantColor,
                            }}
                          />
                        )}
                        {/* Ticks at −5, −1, 0, +1, +5 */}
                        {OFFSET_TICKS.map((tick) => {
                          const pct = (tick.index / maxIdx) * 100;
                          const isZero = tick.ms === 0;
                          return (
                            <div
                              key={tick.ms}
                              aria-hidden="true"
                              className={`pointer-events-none absolute -translate-x-1/2 rounded-full ${
                                isZero ? 'h-2.5 w-[1.5px] bg-white/60' : 'h-2 w-px bg-white/40'
                              }`}
                              style={{ left: `${pct}%` }}
                            />
                          );
                        })}
                        {/* Round white thumb */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_1px_6px_rgba(0,0,0,0.5)]"
                          style={{ left: `${sliderPct}%` }}
                        />
                        {/* Native accessible range overlay (index 0..36) */}
                        <input
                          type="range"
                          aria-label="Décalage des paroles"
                          title="Si les paroles arrivent trop tôt, appuie sur +"
                          min={0}
                          max={maxIdx}
                          step={1}
                          value={sliderIdx}
                          onChange={(e) => {
                            const idx = Number(e.target.value);
                            if (idx >= 0 && idx < OFFSET_STEPS_MS.length) {
                              scheduleAbsoluteOffset(OFFSET_STEPS_MS[idx]);
                            }
                          }}
                          className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                        />
                      </div>

                      {/* Tick labels */}
                      <div aria-hidden="true" className="relative h-3 w-full">
                        {OFFSET_TICKS.map((tick) => {
                          const pct = (tick.index / maxIdx) * 100;
                          const isFirst = tick.index === 0;
                          const isLast = tick.index === maxIdx;
                          return (
                            <span
                              key={tick.ms}
                              className={`absolute top-0 select-none text-[9.5px] leading-none tabular-nums text-white/40 ${
                                isFirst ? 'left-0' : isLast ? 'right-0' : '-translate-x-1/2'
                              }`}
                              style={!isFirst && !isLast ? { left: `${pct}%` } : undefined}
                            >
                              {tick.label}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Lyrics content area (with overlaid glass sub-panel for Autres versions) */}
          <div className="relative min-h-0 flex-1">
            <div
              ref={lyricsScrollRef}
              onWheel={handleLyricsUserScroll}
              onTouchMove={handleLyricsUserScroll}
              className="lazyice-scroll relative h-full overflow-y-auto px-5 py-6"
              style={{
                maskImage:
                  'linear-gradient(to bottom, transparent 0%, black 10%, black 88%, transparent 100%)',
                WebkitMaskImage:
                  'linear-gradient(to bottom, transparent 0%, black 10%, black 88%, transparent 100%)',
              }}
            >
              {!track ? (
                <div className="flex h-full items-center justify-center text-center text-[13px] text-white/40">
                  Aucune lecture en cours
                </div>
              ) : lyrics.instrumental ? (
                <div className="flex h-full flex-col items-center justify-center gap-2.5 text-center text-[14px] text-white/60">
                  <MusicNoteIcon size={24} className="text-white/60" />
                  <span>Morceau instrumental</span>
                </div>
              ) : lyrics.lines.length === 0 ? (
                inLyricsGraceWindow ? (
                  <div className="space-y-4 pt-12" aria-label="Chargement des paroles">
                    <div className="lazyice-shimmer-1 h-4 w-[82%] rounded-full bg-white/20" />
                    <div className="lazyice-shimmer-2 h-4 w-[66%] rounded-full bg-white/20" />
                    <div className="lazyice-shimmer-3 h-4 w-[74%] rounded-full bg-white/20" />
                  </div>
                ) : (
                  <div className="flex h-full items-center justify-center text-center text-[14px] text-white/45">
                    Pas de paroles pour ce morceau
                  </div>
                )
              ) : !lyrics.synced ? (
                <div className="space-y-3.5 pb-12">
                  <p className="mb-4 text-[11px] uppercase tracking-[0.12em] text-white/40">
                    Paroles non synchronisées
                  </p>
                  {lyrics.lines.map((line, i) => (
                    <p
                      key={`${i}-${line.text.slice(0, 12)}`}
                      className="text-[15px] leading-relaxed text-white/70"
                    >
                      {line.text}
                    </p>
                  ))}
                </div>
              ) : (
                <div className="space-y-4 pb-[45%] pt-[28%]">
                  {/* Intro countdown before first line */}
                  {countdownAfterIdx === -1 && (
                    <div className="flex items-center justify-start py-1.5">
                      <InstrumentalCountdownDots
                        lines={lyrics.lines}
                        durationMs={track.durationMs}
                        playbackRef={playbackRef}
                        beatRef={beatRef}
                        dominantColor={dominantColor}
                        size="sm"
                      />
                    </div>
                  )}

                  {lyrics.lines.map((line, i) => {
                    const isEmpty = line.text.trim().length === 0;
                    const showCountdownHere = countdownAfterIdx === i;
                    const isCurrent = i === currentLyricIdx && !showCountdownHere;
                    const isPast = currentLyricIdx >= 0 && i < currentLyricIdx;

                    if (isEmpty) {
                      return showCountdownHere ? (
                        <div
                          key={`${i}-${line.timeMs}-gap`}
                          className="flex items-center justify-start py-1.5"
                        >
                          <InstrumentalCountdownDots
                            lines={lyrics.lines}
                            durationMs={track.durationMs}
                            playbackRef={playbackRef}
                            beatRef={beatRef}
                            dominantColor={dominantColor}
                            size="sm"
                          />
                        </div>
                      ) : null;
                    }

                    return (
                      <React.Fragment key={`${i}-${line.timeMs}`}>
                        <p
                          ref={(el) => {
                            lineRefs.current[i] = el;
                          }}
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            manualScrollUntilRef.current = 0;
                            seekTo(line.timeMs);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              manualScrollUntilRef.current = 0;
                              seekTo(line.timeMs);
                            }
                          }}
                          title="Aller à cette ligne"
                          className={`group relative cursor-pointer rounded-[8px] transition-all duration-300 ease-out hover:text-white/85 ${
                            isCurrent
                              ? 'text-[20px] font-semibold leading-snug text-white'
                              : isPast
                                ? 'text-[15px] font-normal leading-relaxed text-white/35'
                                : 'text-[15px] font-normal leading-relaxed text-white/55'
                          }`}
                          style={
                            isCurrent
                              ? {
                                  textShadow: `0 0 22px ${hexWithAlpha(dominantColor, 0.6)}`,
                                }
                              : undefined
                          }
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -left-3.5 top-1/2 -translate-y-1/2 text-white/75 opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                          >
                            <PlayIcon size={10} />
                          </span>
                          {line.text}
                        </p>

                        {showCountdownHere && (
                          <div className="flex items-center justify-start py-1.5">
                            <InstrumentalCountdownDots
                              lines={lyrics.lines}
                              durationMs={track.durationMs}
                              playbackRef={playbackRef}
                              beatRef={beatRef}
                              dominantColor={dominantColor}
                              size="sm"
                            />
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>

            {/* "Autres versions" glass sub-panel over the lyrics list */}
            {versionsOpen && track && (
              <div
                className="absolute inset-0 z-20 flex flex-col border-t border-white/[0.06]"
                style={{
                  backgroundColor: 'rgba(12, 13, 18, 0.86)',
                  backdropFilter: 'blur(26px) saturate(160%)',
                  WebkitBackdropFilter: 'blur(26px) saturate(160%)',
                }}
              >
                <div className="flex shrink-0 items-center gap-1.5 border-b border-white/[0.08] px-2.5 py-2">
                  <input
                    ref={versionsInputRef}
                    type="text"
                    value={versionsQuery}
                    placeholder="Rechercher sur LRCLIB…"
                    aria-label="Rechercher d'autres versions de paroles"
                    onChange={(e) => setVersionsQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        searchLyricsVersions(versionsQuery);
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        setVersionsOpen(false);
                      }
                    }}
                    className="min-w-0 flex-1 rounded-[8px] border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[12px] text-white placeholder:text-white/35 focus:border-white/25 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Fermer"
                    onClick={() => setVersionsOpen(false)}
                    className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <CloseIcon size={13} />
                  </button>
                </div>

                <div className="lazyice-scroll flex-1 overflow-y-auto px-2 py-2">
                  {lyricsSearchLoading ? (
                    <div className="space-y-2 p-1" aria-label="Recherche en cours">
                      <div className="lazyice-shimmer-1 h-[68px] rounded-[10px] bg-white/10" />
                      <div className="lazyice-shimmer-2 h-[68px] rounded-[10px] bg-white/10" />
                      <div className="lazyice-shimmer-3 h-[68px] rounded-[10px] bg-white/10" />
                      <div className="lazyice-shimmer-1 h-[68px] rounded-[10px] bg-white/10" />
                    </div>
                  ) : lyricsSearchError ? (
                    <div className="flex h-full flex-col items-center justify-center gap-2.5 px-4 text-center">
                      <p className="text-[13px] text-white/65">
                        {lyricsSearchError === 'network'
                          ? 'LRCLIB ne répond pas'
                          : 'Erreur lors de la recherche'}
                      </p>
                      <button
                        type="button"
                        onClick={() => searchLyricsVersions(versionsQuery || undefined)}
                        className="cursor-pointer rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1 text-[12px] font-medium text-white/90 transition-colors hover:bg-white/[0.15]"
                      >
                        Réessayer
                      </button>
                    </div>
                  ) : !lyricsResults || lyricsResults.items.length === 0 ? (
                    <div className="flex h-full items-center justify-center px-4 text-center text-[13px] text-white/45">
                      Aucune autre version
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {lyricsResults.items.map((item) => {
                        const isSelected = lyrics.lrclibId !== null && item.id === lyrics.lrclibId;
                        const diffSec =
                          track.durationMs > 0
                            ? Math.round((item.durationMs - track.durationMs) / 1000)
                            : 0;
                        const diffLabel =
                          diffSec === 0
                            ? '0 s'
                            : diffSec > 0
                              ? `+${diffSec} s`
                              : `−${Math.abs(diffSec)} s`;
                        const diffAmber = Math.abs(diffSec) > 3;
                        const badgeLabel = item.instrumental
                          ? 'Instrumental'
                          : item.synced
                            ? 'Synchronisées'
                            : 'Texte seul';

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              pickLyricsVersion(item.id);
                              setVersionsOpen(false);
                            }}
                            className={`w-full cursor-pointer rounded-[10px] border px-2.5 py-2 text-left transition-colors ${
                              isSelected
                                ? 'border-white/20 bg-white/[0.12]'
                                : 'border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.08]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[12.5px] font-medium text-white/95">
                                  {item.title || 'Sans titre'}
                                </div>
                                <div className="truncate text-[11px] text-white/60">
                                  {[item.artist, item.album].filter(Boolean).join(' · ')}
                                </div>
                              </div>
                              {isSelected && (
                                <CheckIcon
                                  size={14}
                                  className="mt-0.5 shrink-0 text-white"
                                />
                              )}
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                              <span className="tabular-nums text-white/70">
                                {formatTimeMs(item.durationMs)}
                              </span>
                              <span
                                className={`tabular-nums ${
                                  diffAmber ? 'text-amber-300' : 'text-white/50'
                                }`}
                              >
                                {diffLabel}
                              </span>
                              <span
                                className={`rounded-full border px-1.5 py-px text-[9.5px] font-medium ${
                                  item.synced && !item.instrumental
                                    ? 'border-white/15 bg-white/[0.08] text-white/85'
                                    : 'border-white/10 bg-white/[0.04] text-white/55'
                                }`}
                              >
                                {badgeLabel}
                              </span>
                            </div>

                            {item.preview && (
                              <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-white/50">
                                {item.preview}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'queue' ? (
        <div className="lazyice-scroll flex-1 overflow-y-auto px-3 py-3">
          {!isSpotifyConnected ? (
            renderConnectSpotifyCta("Affiche et pilote ta file d'attente Spotify.")
          ) : (
            <div className="space-y-4">
              {queue.current && (
                <div>
                  <div className="mb-1.5 px-2 text-[10.5px] uppercase tracking-[0.12em] text-white/40">
                    En cours
                  </div>
                  <div className="flex items-center gap-3 rounded-[12px] bg-white/[0.08] px-2.5 py-2">
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[9px] border border-white/10 bg-white/[0.06]">
                      {queue.current.cover ? (
                        <img
                          src={queue.current.cover}
                          alt={queue.current.title ?? ''}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <MusicNoteIcon size={15} className="text-white/50" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-white">
                        {queue.current.title ?? 'Sans titre'}
                      </div>
                      <div className="truncate text-[11.5px] text-white/55">
                        {queue.current.artist ?? ''}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1.5 px-2 text-[10.5px] uppercase tracking-[0.12em] text-white/40">
                  À suivre
                </div>
                {queue.items.length === 0 ? (
                  <div className="px-2 py-4 text-[12.5px] text-white/40">
                    File d’attente vide
                  </div>
                ) : (
                  <div className="space-y-1">
                    {queue.items.map((item, idx) => (
                      <button
                        key={`${item.id ?? item.uri ?? idx}-${idx}`}
                        type="button"
                        onClick={() => {
                          if (item.uri) playUri(item.uri, item.albumUri ?? undefined);
                        }}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.07]"
                      >
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[9px] border border-white/10 bg-white/[0.05]">
                          {item.cover ? (
                            <img
                              src={item.cover}
                              alt={item.title ?? ''}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <MusicNoteIcon size={15} className="text-white/45" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-medium text-white/88">
                            {item.title ?? 'Sans titre'}
                          </div>
                          <div className="truncate text-[11.5px] text-white/50">
                            {item.artist ?? ''}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'playlists' ? (
        <div className="lazyice-scroll flex-1 overflow-y-auto px-3 py-3">
          {!isSpotifyConnected ? (
            renderConnectSpotifyCta('Parcours et lance tes playlists Spotify.')
          ) : playlistsLoading && playlists.length === 0 ? (
            <div className="space-y-2.5 p-2">
              <div className="lazyice-shimmer-1 h-12 rounded-[12px] bg-white/10" />
              <div className="lazyice-shimmer-2 h-12 rounded-[12px] bg-white/10" />
              <div className="lazyice-shimmer-3 h-12 rounded-[12px] bg-white/10" />
            </div>
          ) : playlistsError && playlists.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-5 py-8 text-center">
              <p className="text-[13px] leading-relaxed text-white/55">
                Impossible de charger les playlists
              </p>
              <button
                type="button"
                onClick={handleRetryPlaylists}
                className="mt-3.5 cursor-pointer rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[12px] font-medium text-white/90 transition-colors hover:bg-white/[0.14]"
              >
                Réessayer
              </button>
            </div>
          ) : playlists.length === 0 ? (
            <div className="flex h-full items-center justify-center text-center text-[13px] text-white/40">
              Aucune playlist trouvée
            </div>
          ) : (
            <div className="space-y-1">
              {[...playlists]
                .sort((a, b) => {
                  const aLiked = isLikedTracksUri(a.uri) || a.id === 'liked';
                  const bLiked = isLikedTracksUri(b.uri) || b.id === 'liked';
                  if (aLiked === bLiked) return 0;
                  return aLiked ? -1 : 1;
                })
                .map((pl, idx) => {
                  const isLiked = isLikedTracksUri(pl.uri) || pl.id === 'liked';
                  const targetUri = isLiked ? LIKED_TRACKS_URI : pl.uri;
                  return (
                    <button
                      key={`${pl.id ?? pl.uri ?? idx}-${idx}`}
                      type="button"
                      onClick={() => {
                        if (targetUri) onOpenCollection(targetUri);
                      }}
                      onDoubleClick={() => {
                        if (targetUri) playUri(targetUri);
                      }}
                      title="Clic : ouvrir · Double-clic : lire"
                      className="flex w-full cursor-pointer items-center gap-3 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.07]"
                    >
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[9px] border border-white/10 bg-white/[0.05]">
                        {isLiked ? (
                          <div
                            className="flex h-full w-full items-center justify-center"
                            style={{
                              background: `linear-gradient(135deg, ${dominantColor} 0%, ${hexWithAlpha(
                                dominantColor,
                                0.35
                              )} 58%, rgba(16,18,28,0.92) 100%)`,
                            }}
                          >
                            <HeartIcon size={17} filled className="text-white" />
                          </div>
                        ) : pl.cover ? (
                          <img
                            src={pl.cover}
                            alt={pl.name ?? ''}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <MusicNoteIcon size={15} className="text-white/45" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium text-white/90">
                          {pl.name ?? (isLiked ? 'Titres likés' : 'Playlist')}
                        </div>
                        <div className="truncate text-[11.5px] text-white/50">
                          {[pl.owner, pl.trackCount != null ? `${pl.trackCount} titres` : null]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      ) : (
        <div className="lazyice-scroll flex-1 overflow-y-auto px-3 py-3">
          {history.length === 0 ? (
            <div className="flex h-full items-center justify-center text-center text-[13px] text-white/40">
              Aucun morceau récent
            </div>
          ) : (
            <div className="space-y-1">
              {history.map((item, idx) => {
                const id = `recent-${item.title}-${item.artist}-${idx}`;
                const active = isSameTrack(item, track);
                return (
                  <div
                    key={id}
                    className={`flex items-center gap-3 rounded-[12px] px-2.5 py-2 transition-colors duration-200 ${
                      active ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[9px] border border-white/10 bg-white/[0.05]">
                      {item.cover && !failedCovers[id] ? (
                        <img
                          src={item.cover}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          onError={() => markCoverFailed(id)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <MusicNoteIcon size={16} className="text-white/45" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`truncate text-[13px] leading-snug ${
                          active ? 'font-semibold text-white' : 'font-medium text-white/85'
                        }`}
                      >
                        {item.title}
                      </div>
                      <div className="truncate text-[12px] leading-snug text-white/50">
                        {item.artist}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
};
