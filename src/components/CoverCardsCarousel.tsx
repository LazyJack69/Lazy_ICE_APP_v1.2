import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MusicNoteIcon, PauseIcon, PlayIcon } from './icons';
import type {
  AppView,
  SpotifyItem,
  SpotifyPlaybackState,
  SpotifyTracksMessage,
  TrackInfo,
} from '../engine/types';
import { hexWithAlpha } from '../utils/color';
import {
  LIKED_TRACKS_URI,
  canonicalContextUri,
  isLikedTracksUri,
  isSameContextUri,
  isSameTrack,
} from '../utils/format';
import type { ResolvedLayout } from '../utils/layout';

const MAX_CONTEXT_TRACKS = 200;
const AUTO_RETURN_MS = 6000;
const WHEEL_COOLDOWN_MS = 140;
const DRAG_THRESHOLD_PX = 40;
const MAX_DOTS = 9;
const BROWSE_TRANSITION_MS = 350;
const TRACK_CHANGE_TRANSITION_MS = 600;

interface CarouselCard {
  key: string;
  title: string;
  artist: string;
  cover: string | null;
  uri: string | null;
  contextUri: string | null;
  fromContext: boolean;
  isCurrent: boolean;
  isHistory: boolean;
}

export interface CoverCardsCarouselProps {
  track: TrackInfo;
  history: TrackInfo[];
  trackChangeSeq: number;
  playing: boolean;
  dominantColor: string;
  isSpotifyConnected: boolean;
  playback: SpotifyPlaybackState;
  queueItems: SpotifyItem[];
  contextTracks: SpotifyTracksMessage | null;
  contextTracksLoading: boolean;
  view: AppView;
  layoutBox?: ResolvedLayout['carousel'];
  virtualHeight?: number;
  disablePositionTransition?: boolean;
  coverGlowRef?: React.RefObject<HTMLDivElement | null>;
  onLoadContextTracks: (uri: string, offset?: number) => void;
  onClearContextTracks: () => void;
  onPlayUri: (uri: string, contextUri?: string) => void;
  onTogglePlay: () => void;
  onOpenLyricsVersions: () => void;
}

function getCardOffsetTransform(
  offset: number,
  cardWidth: number,
  sideCardCount: 1 | 2 = 2
): {
  x: number;
  scale: number;
  rotateY: number;
  opacity: number;
  zIndex: number;
  pointerEvents: 'auto' | 'none';
} {
  const abs = Math.abs(offset);
  const sign = offset < 0 ? -1 : 1;

  if (abs === 0) {
    return {
      x: 0,
      scale: 1,
      rotateY: 0,
      opacity: 1,
      zIndex: 30,
      pointerEvents: 'auto',
    };
  }
  if (abs === 1) {
    return {
      x: sign * cardWidth * 0.66,
      scale: 0.84,
      rotateY: -sign * 26,
      opacity: 0.85,
      zIndex: 20,
      pointerEvents: 'auto',
    };
  }
  if (abs === 2 && sideCardCount >= 2) {
    return {
      x: sign * cardWidth * 1.16,
      scale: 0.7,
      rotateY: -sign * 26,
      opacity: 0.55,
      zIndex: 10,
      pointerEvents: 'auto',
    };
  }
  return {
    x: sign * cardWidth * (sideCardCount === 1 ? 1.05 : 1.56),
    scale: sideCardCount === 1 ? 0.68 : 0.62,
    rotateY: -sign * 26,
    opacity: 0,
    zIndex: 1,
    pointerEvents: 'none',
  };
}

export const CoverCardsCarousel: React.FC<CoverCardsCarouselProps> = ({
  track,
  history,
  trackChangeSeq,
  playing,
  dominantColor,
  isSpotifyConnected,
  playback,
  queueItems,
  contextTracks,
  contextTracksLoading,
  view,
  layoutBox,
  virtualHeight,
  disablePositionTransition = false,
  coverGlowRef,
  onLoadContextTracks,
  onClearContextTracks,
  onPlayUri,
  onTogglePlay,
  onOpenLyricsVersions,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [measuredHeight, setMeasuredHeight] = useState<number>(() =>
    virtualHeight ?? (typeof window !== 'undefined' ? window.innerHeight : 900)
  );
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [centreCardHovered, setCentreCardHovered] = useState<boolean>(false);
  const [bounceState, setBounceState] = useState<{ key: string; seq: number } | null>(null);
  const bounceTimerRef = useRef<number | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [animDurationMs, setAnimDurationMs] = useState<number>(BROWSE_TRANSITION_MS);
  const [animEasing, setAnimEasing] = useState<string>('cubic-bezier(0.22, 1, 0.36, 1)');

  const autoReturnTimerRef = useRef<number | null>(null);
  const lastWheelAtRef = useRef<number>(0);
  const dragStartXRef = useRef<number | null>(null);
  const dragMovedRef = useRef<boolean>(false);
  const requestedContextUriRef = useRef<string | null>(null);
  const requestedOffsetsRef = useRef<Set<number>>(new Set());
  const prevTrackSeqRef = useRef<number>(trackChangeSeq);
  const prevContextUriRef = useRef<string | null>(playback.contextUri);
  const userBrowsingRef = useRef<boolean>(false);

  // Track viewport/stage height cleanly for clamp(200px, 24vh, 300px) / clamp(180px, 22vh, 260px)
  useEffect(() => {
    if (virtualHeight && virtualHeight > 0) {
      setMeasuredHeight(virtualHeight);
      return;
    }
    const update = () => {
      const h = stageRef.current?.clientHeight || window.innerHeight || 900;
      setMeasuredHeight(h);
    };
    update();
    if (typeof ResizeObserver !== 'undefined' && stageRef.current) {
      const ro = new ResizeObserver(update);
      ro.observe(stageRef.current);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [virtualHeight]);

  // Fetch context tracks once per context change (no automatic retry on failure)
  useEffect(() => {
    const contextUri = isSpotifyConnected ? playback.contextUri : null;
    if (!contextUri) {
      if (requestedContextUriRef.current !== null) {
        requestedContextUriRef.current = null;
        requestedOffsetsRef.current.clear();
        onClearContextTracks();
      }
      return;
    }
    if (!isSameContextUri(requestedContextUriRef.current, contextUri)) {
      requestedContextUriRef.current = contextUri;
      requestedOffsetsRef.current = new Set([0]);
      onLoadContextTracks(contextUri, 0);
    }
  }, [isSpotifyConnected, playback.contextUri, onLoadContextTracks, onClearContextTracks]);

  // Build ordered card sequence
  const { cards, currentIdx } = useMemo<{ cards: CarouselCard[]; currentIdx: number }>(() => {
    const activeContextUri = isSpotifyConnected ? playback.contextUri : null;
    const usingContext =
      Boolean(activeContextUri) &&
      contextTracks !== null &&
      isSameContextUri(contextTracks.uri, activeContextUri) &&
      contextTracks.items.length > 0;

    if (usingContext && contextTracks) {
      const capped = contextTracks.items.slice(0, MAX_CONTEXT_TRACKS);
      const normTrackTitle = track.title.trim().toLowerCase();
      const normTrackArtist = track.artist.trim().toLowerCase();
      const uriIdx = playback.uri
        ? capped.findIndex((item) => item.uri === playback.uri)
        : -1;
      const uriMatchesLiveTrack =
        uriIdx >= 0 &&
        (capped[uriIdx].title ?? '').trim().toLowerCase() === normTrackTitle &&
        (capped[uriIdx].artist ?? '').trim().toLowerCase() === normTrackArtist;
      const titleArtistIdx = capped.findIndex(
        (item) =>
          (item.title ?? '').trim().toLowerCase() === normTrackTitle &&
          (item.artist ?? '').trim().toLowerCase() === normTrackArtist
      );

      let foundIdx = 0;
      if (uriMatchesLiveTrack) {
        foundIdx = uriIdx;
      } else if (titleArtistIdx >= 0) {
        foundIdx = titleArtistIdx;
      } else if (uriIdx >= 0) {
        foundIdx = uriIdx;
      }

      const canonicalCtx = isLikedTracksUri(contextTracks.uri)
        ? LIKED_TRACKS_URI
        : contextTracks.uri;

      const list: CarouselCard[] = capped.map((item, idx) => {
        const isCurrent = idx === foundIdx;
        return {
          key: `ctx-${canonicalCtx}-${item.id ?? item.uri ?? idx}-${idx}`,
          title: isCurrent ? track.title : (item.title ?? 'Sans titre'),
          artist: isCurrent ? track.artist : (item.artist ?? ''),
          cover: isCurrent ? track.cover : item.cover,
          uri: item.uri,
          contextUri: canonicalCtx,
          fromContext: true,
          isCurrent,
          isHistory: false,
        };
      });
      return { cards: list, currentIdx: foundIdx };
    }

    // Fallback sequence: session history (oldest -> newest) + current + queue.items
    const pastItems = history
      .filter((item) => !isSameTrack(item, track))
      .reverse();

    const list: CarouselCard[] = pastItems.map((item, idx) => ({
      key: `hist-${item.title}-${item.artist}-${idx}`,
      title: item.title,
      artist: item.artist,
      cover: item.cover,
      uri: null,
      contextUri: null,
      fromContext: false,
      isCurrent: false,
      isHistory: true,
    }));

    const currIdx = list.length;
    list.push({
      key: `curr-${track.title}-${track.artist}-${trackChangeSeq}`,
      title: track.title,
      artist: track.artist,
      cover: track.cover,
      uri: isSpotifyConnected ? playback.uri : null,
      contextUri: null,
      fromContext: false,
      isCurrent: true,
      isHistory: false,
    });

    if (isSpotifyConnected && queueItems.length > 0) {
      queueItems.forEach((item, idx) => {
        list.push({
          key: `queue-${item.id ?? item.uri ?? idx}-${idx}`,
          title: item.title ?? 'Sans titre',
          artist: item.artist ?? '',
          cover: item.cover,
          uri: item.uri,
          contextUri: null,
          fromContext: false,
          isCurrent: false,
          isHistory: false,
        });
      });
    }

    return { cards: list, currentIdx: currIdx };
  }, [isSpotifyConnected, playback.contextUri, playback.uri, contextTracks, history, track, trackChangeSeq, queueItems]);

  const clearAutoReturn = useCallback(() => {
    if (autoReturnTimerRef.current !== null) {
      window.clearTimeout(autoReturnTimerRef.current);
      autoReturnTimerRef.current = null;
    }
  }, []);

  const scheduleAutoReturn = useCallback(
    (targetCurrentIdx: number) => {
      clearAutoReturn();
      autoReturnTimerRef.current = window.setTimeout(() => {
        autoReturnTimerRef.current = null;
        userBrowsingRef.current = false;
        setAnimDurationMs(TRACK_CHANGE_TRANSITION_MS);
        setAnimEasing('ease-out');
        setSelectedIdx(targetCurrentIdx);
      }, AUTO_RETURN_MS);
    },
    [clearAutoReturn]
  );

  useEffect(() => {
    return () => {
      clearAutoReturn();
      if (bounceTimerRef.current !== null) {
        window.clearTimeout(bounceTimerRef.current);
      }
    };
  }, [clearAutoReturn]);

  // Animate to the new current track (600ms ease-out) on track or context change
  useEffect(() => {
    const trackChanged = prevTrackSeqRef.current !== trackChangeSeq;
    const contextChanged =
      canonicalContextUri(prevContextUriRef.current) !== canonicalContextUri(playback.contextUri);
    prevTrackSeqRef.current = trackChangeSeq;
    prevContextUriRef.current = playback.contextUri;

    if (trackChanged || contextChanged || !userBrowsingRef.current) {
      clearAutoReturn();
      userBrowsingRef.current = false;
      setAnimDurationMs(TRACK_CHANGE_TRANSITION_MS);
      setAnimEasing('ease-out');
      setSelectedIdx(currentIdx);
    } else {
      setSelectedIdx((prev) => Math.min(Math.max(0, prev), Math.max(0, cards.length - 1)));
    }
  }, [trackChangeSeq, playback.contextUri, currentIdx, cards.length, clearAutoReturn]);

  // When switching back to 'covers' layout, center on current track
  useEffect(() => {
    if (view === 'lyrics') {
      clearAutoReturn();
      userBrowsingRef.current = false;
      setSelectedIdx(currentIdx);
    }
  }, [view, currentIdx, clearAutoReturn]);

  // Page next context tracks when browsing near the end (max 200)
  useEffect(() => {
    if (!isSpotifyConnected || !playback.contextUri || !contextTracks) return;
    if (!isSameContextUri(contextTracks.uri, playback.contextUri)) return;
    if (!contextTracks.hasMore || contextTracksLoading) return;
    if (contextTracks.items.length >= MAX_CONTEXT_TRACKS) return;
    if (selectedIdx < cards.length - 5) return;

    const nextOffset = contextTracks.items.length;
    if (requestedOffsetsRef.current.has(nextOffset)) return;
    requestedOffsetsRef.current.add(nextOffset);
    onLoadContextTracks(playback.contextUri, nextOffset);
  }, [
    isSpotifyConnected,
    playback.contextUri,
    contextTracks,
    contextTracksLoading,
    selectedIdx,
    cards.length,
    onLoadContextTracks,
  ]);

  const browseTo = useCallback(
    (nextIdx: number) => {
      if (cards.length === 0) return;
      const clamped = Math.min(cards.length - 1, Math.max(0, nextIdx));
      if (clamped === selectedIdx) return;
      userBrowsingRef.current = clamped !== currentIdx;
      setAnimDurationMs(BROWSE_TRANSITION_MS);
      setAnimEasing('cubic-bezier(0.22, 1, 0.36, 1)');
      setSelectedIdx(clamped);
      if (clamped !== currentIdx) {
        scheduleAutoReturn(currentIdx);
      } else {
        clearAutoReturn();
      }
    },
    [cards.length, selectedIdx, currentIdx, scheduleAutoReturn, clearAutoReturn]
  );

  const stepSelection = useCallback(
    (delta: number) => {
      browseTo(selectedIdx + delta);
    },
    [browseTo, selectedIdx]
  );

  const triggerBounce = useCallback((key: string) => {
    if (bounceTimerRef.current !== null) {
      window.clearTimeout(bounceTimerRef.current);
    }
    setBounceState((prev) => ({ key, seq: (prev?.seq ?? 0) + 1 }));
    bounceTimerRef.current = window.setTimeout(() => {
      bounceTimerRef.current = null;
      setBounceState(null);
    }, 440);
  }, []);

  const attemptPlayCard = useCallback(
    (card: CarouselCard) => {
      if (!isSpotifyConnected) {
        if (card.isHistory) {
          triggerBounce(card.key);
        }
        return;
      }
      if (!card.uri) {
        if (card.isHistory) {
          triggerBounce(card.key);
        }
        return;
      }
      onPlayUri(card.uri, card.fromContext && card.contextUri ? card.contextUri : undefined);
    },
    [isSpotifyConnected, onPlayUri, triggerBounce]
  );

  // Mouse wheel browsing (vertical or horizontal, 1 card at a time)
  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (view !== 'covers' || cards.length <= 1) return;
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      const dominant = absX > absY ? e.deltaX : e.deltaY;
      if (Math.abs(dominant) < 6) return;

      e.preventDefault();
      const now = performance.now();
      if (now - lastWheelAtRef.current < WHEEL_COOLDOWN_MS) return;
      lastWheelAtRef.current = now;
      stepSelection(dominant > 0 ? 1 : -1);
    },
    [view, cards.length, stepSelection]
  );

  // Click-drag / swipe browsing
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (view !== 'covers' || cards.length <= 1) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragStartXRef.current = e.clientX;
      dragMovedRef.current = false;
    },
    [view, cards.length]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    if (Math.abs(e.clientX - dragStartXRef.current) > 10) {
      dragMovedRef.current = true;
    }
  }, []);

  const finishDrag = useCallback(
    (clientX: number) => {
      if (dragStartXRef.current === null) return;
      const dx = clientX - dragStartXRef.current;
      dragStartXRef.current = null;
      if (Math.abs(dx) >= DRAG_THRESHOLD_PX) {
        dragMovedRef.current = true;
        stepSelection(dx < 0 ? 1 : -1);
      }
    },
    [stepSelection]
  );

  // Arrow keys while pointer is over the carousel
  useEffect(() => {
    if (view !== 'covers' || !isHovered || cards.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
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
      if (e.key === 'ArrowLeft' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        stepSelection(-1);
      } else if (e.key === 'ArrowRight' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        stepSelection(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, isHovered, cards.length, stepSelection]);

  const markCoverFailed = (key: string) => {
    setFailedCovers((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  // Card dimensions from shared layout resolver (fallback to clamp(200px, 24vh, 300px) / clamp(180px, 22vh, 260px))
  const coversCardWidth =
    layoutBox && view === 'covers'
      ? layoutBox.cardWidth
      : Math.min(300, Math.max(200, Math.round(measuredHeight * 0.24)));
  const lyricsCardWidth =
    layoutBox && view === 'lyrics'
      ? layoutBox.cardWidth
      : Math.min(260, Math.max(180, Math.round(measuredHeight * 0.22)));
  const activeCardWidth = layoutBox ? layoutBox.cardWidth : view === 'lyrics' ? lyricsCardWidth : coversCardWidth;
  // Total card height = 10px top pad + square cover (width - 20px) + 10px gap + ~40px text + 10px bottom pad
  const activeCardHeight = layoutBox ? layoutBox.cardHeight : activeCardWidth + 50;

  // Strictly at most 7 cards in the DOM in 'covers' layout (offsets -3..+3), 1 card in 'lyrics'
  const visibleEntries = useMemo(() => {
    if (cards.length === 0) return [];
    if (view === 'lyrics') {
      const curr = cards[currentIdx];
      return curr ? [{ card: curr, idx: currentIdx, offset: 0 }] : [];
    }
    const start = Math.max(0, selectedIdx - 3);
    const end = Math.min(cards.length - 1, selectedIdx + 3);
    const entries: { card: CarouselCard; idx: number; offset: number }[] = [];
    for (let i = start; i <= end; i++) {
      entries.push({ card: cards[i], idx: i, offset: i - selectedIdx });
    }
    return entries;
  }, [cards, view, currentIdx, selectedIdx]);

  // Pagination dots (6px, gap 8px, max 9, proportional when > 9 cards)
  const dotCount = Math.min(MAX_DOTS, cards.length);
  const activeDotIdx =
    cards.length <= 1
      ? 0
      : cards.length <= MAX_DOTS
        ? selectedIdx
        : Math.round((selectedIdx / (cards.length - 1)) * (MAX_DOTS - 1));

  const sideCardCount: 1 | 2 = layoutBox?.sideCardCount ?? 2;

  const renderCard = (card: CarouselCard, idx: number, offset: number) => {
    const isCentre = offset === 0;
    const isLyricsSingle = view === 'lyrics';
    const placement = isLyricsSingle
      ? { x: 0, scale: 1, rotateY: 0, opacity: 1, zIndex: 30, pointerEvents: 'auto' as const }
      : getCardOffsetTransform(offset, coversCardWidth, sideCardCount);
    const isBouncing = bounceState?.key === card.key;
    const showHoverPlay = isCentre && card.isCurrent && centreCardHovered;

    const cardBoxShadow = card.isCurrent
      ? `0 0 42px ${hexWithAlpha(dominantColor, 0.36)}, 0 24px 60px rgba(0,0,0,0.58), inset 0 1px 0 rgba(255,255,255,0.08)`
      : '0 24px 60px rgba(0,0,0,0.52), inset 0 1px 0 rgba(255,255,255,0.06)';

    return (
      <div
        key={card.key}
        className="absolute left-1/2 top-1/2 will-change-[transform,opacity]"
        style={{
          width: `${activeCardWidth}px`,
          zIndex: placement.zIndex,
          opacity: placement.opacity,
          pointerEvents: placement.pointerEvents,
          transform: `translate(-50%, -50%) translate3d(${placement.x.toFixed(1)}px, 0, 0) rotateY(${placement.rotateY}deg) scale(${placement.scale})`,
          transition: disablePositionTransition
            ? `opacity ${animDurationMs}ms ease-out`
            : `transform ${animDurationMs}ms ${animEasing}, opacity ${animDurationMs}ms ease-out, width 450ms ease-out`,
        }}
        onMouseEnter={() => {
          if (isCentre) setCentreCardHovered(true);
        }}
        onMouseLeave={() => {
          if (isCentre) setCentreCardHovered(false);
        }}
      >
        <div
          key={isBouncing ? `bounce-${bounceState?.seq}` : undefined}
          role="button"
          tabIndex={Math.abs(offset) <= sideCardCount ? 0 : -1}
          aria-label={
            card.isCurrent
              ? `${card.title} — ${card.artist} (en lecture)`
              : `${card.title} — ${card.artist}`
          }
          onClick={(e) => {
            if (dragMovedRef.current) {
              dragMovedRef.current = false;
              e.preventDefault();
              return;
            }
            if (isLyricsSingle) return;
            if (!isCentre) {
              if (!isSpotifyConnected && card.isHistory) {
                browseTo(idx);
                triggerBounce(card.key);
                return;
              }
              browseTo(idx);
              return;
            }
            if (!card.isCurrent) {
              attemptPlayCard(card);
            }
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (isLyricsSingle && card.isCurrent) {
              onTogglePlay();
              return;
            }
            attemptPlayCard(card);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (!isCentre && !isLyricsSingle) {
                browseTo(idx);
              } else if (card.isCurrent) {
                onTogglePlay();
              } else {
                attemptPlayCard(card);
              }
            }
          }}
          className={`lazyice-glass relative flex cursor-pointer flex-col select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45 ${
            isBouncing ? 'lazyice-cover-bounce' : ''
          }`}
          style={{
            borderRadius: '22px',
            padding: '10px',
            boxShadow: cardBoxShadow,
            borderColor: card.isCurrent ? hexWithAlpha(dominantColor, 0.34) : 'rgba(255,255,255,0.10)',
          }}
        >
          {/* Beat-reactive glow layer behind the current card */}
          {card.isCurrent && coverGlowRef && (
            <div
              ref={coverGlowRef}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 -z-10 rounded-[32px] will-change-[transform,opacity]"
              style={{
                background: `radial-gradient(ellipse 68% 68% at 50% 45%, ${hexWithAlpha(
                  dominantColor,
                  0.62
                )} 0%, transparent 72%)`,
                opacity: 0.24,
              }}
            />
          )}

          {/* Square cover (radius 14px, lazy-loaded) */}
          <div className="relative aspect-square w-full overflow-hidden rounded-[14px] border border-white/10 bg-white/[0.06]">
            {card.cover && !failedCovers[`${card.key}:${card.cover}`] ? (
              <img
                src={card.cover}
                alt={card.title}
                loading="lazy"
                draggable={false}
                referrerPolicy="no-referrer"
                onError={() => markCoverFailed(`${card.key}:${card.cover}`)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center"
                style={{
                  background: `linear-gradient(135deg, ${hexWithAlpha(
                    dominantColor,
                    0.3
                  )} 0%, rgba(16,18,24,0.92) 100%)`,
                }}
              >
                <MusicNoteIcon size={36} className="text-white/45" />
              </div>
            )}

            {/* Hover play/pause round button on the current centre card */}
            {isCentre && card.isCurrent && (
              <div
                className={`absolute inset-0 flex items-center justify-center bg-black/28 transition-opacity duration-200 ${
                  showHoverPlay ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              >
                <button
                  type="button"
                  aria-label={playing ? 'Pause' : 'Lecture'}
                  title={playing ? 'Pause' : 'Lecture'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePlay();
                  }}
                  onDoubleClick={(e) => e.stopPropagation()}
                  className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-[rgba(20,20,24,0.68)] text-white shadow-[0_10px_28px_rgba(0,0,0,0.5)] backdrop-blur-md transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  {playing ? (
                    <PauseIcon size={20} />
                  ) : (
                    <PlayIcon size={20} className="translate-x-[1px]" />
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Title (15px, 600) & Artist (12.5px, 60% white), centred, ellipsis */}
          <div className="mt-2.5 px-1 pb-0.5 text-center">
            <div
              className="truncate text-[15px] font-semibold leading-snug text-white"
              title={card.title}
            >
              {card.title}
            </div>
            <div
              className="mt-0.5 truncate text-[12.5px] leading-snug text-white/60"
              title={card.artist}
            >
              {card.artist || '\u00A0'}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={stageRef}
      className="pointer-events-none absolute inset-0"
      aria-label="Carrousel de pochettes"
    >
      <div
        className="pointer-events-auto absolute flex flex-col items-center justify-center"
        style={{
          left: layoutBox ? layoutBox.leftCss : view === 'lyrics' ? '34%' : '50%',
          top: layoutBox ? layoutBox.topCss : view === 'lyrics' ? '50%' : '44%',
          transform: 'translate(-50%, -50%)',
          transition: disablePositionTransition ? 'none' : 'left 450ms ease-out, top 450ms ease-out',
          perspective: '1400px',
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => {
          setIsHovered(false);
          setCentreCardHovered(false);
          dragStartXRef.current = null;
        }}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishDrag(e.clientX)}
        onPointerCancel={(e) => finishDrag(e.clientX)}
      >
        {/* Cards track container */}
        <div
          className="relative"
          style={{
            width: layoutBox
              ? `${layoutBox.width}px`
              : view === 'lyrics'
                ? `${activeCardWidth}px`
                : `${Math.round(coversCardWidth * 3.15)}px`,
            height: `${activeCardHeight}px`,
            transformStyle: 'preserve-3d',
            transition: disablePositionTransition
              ? 'none'
              : 'width 450ms ease-out, height 450ms ease-out',
          }}
        >
          {visibleEntries.map(({ card, idx, offset }) => renderCard(card, idx, offset))}
        </div>

        {/* Under-carousel area: Dots in 'covers', « Autres paroles » pill in 'lyrics' */}
        {view === 'lyrics' ? (
          <button
            type="button"
            onClick={onOpenLyricsVersions}
            className="mt-4 cursor-pointer rounded-full border border-white/14 bg-[rgba(20,20,24,0.55)] px-3.5 py-1.5 text-[12px] font-medium text-white/80 shadow-[0_10px_28px_rgba(0,0,0,0.4)] backdrop-blur-xl transition-colors duration-200 hover:border-white/25 hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            Autres paroles
          </button>
        ) : (
          dotCount > 1 && (
            <div
              role="tablist"
              aria-label="Position dans la liste"
              className="mt-4 flex items-center justify-center gap-[8px]"
            >
              {Array.from({ length: dotCount }, (_, dotIdx) => {
                const isSelected = dotIdx === activeDotIdx;
                return (
                  <button
                    key={dotIdx}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-label={`Pochette ${dotIdx + 1}`}
                    onClick={() => {
                      if (cards.length <= MAX_DOTS) {
                        browseTo(dotIdx);
                      } else {
                        const target = Math.round((dotIdx / (MAX_DOTS - 1)) * (cards.length - 1));
                        browseTo(target);
                      }
                    }}
                    className={`h-[6px] w-[6px] cursor-pointer rounded-full transition-[transform,opacity] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
                      isSelected ? 'scale-125 bg-white opacity-100' : 'bg-white/30 hover:bg-white/55'
                    }`}
                  />
                );
              })}
            </div>
          )
        )}
      </div>
    </div>
  );
};
