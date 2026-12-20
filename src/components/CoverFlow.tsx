import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MusicNoteIcon } from './icons';
import type { SpotifyAlbum, SpotifyArtistAlbumsState, SpotifyItem, TrackInfo } from '../engine/types';
import { hexWithAlpha } from '../utils/color';
import { isSameTrack } from '../utils/format';

export interface CoverFlowProps {
  track: TrackInfo | null;
  history: TrackInfo[];
  trackChangeSeq: number;
  dominantColor: string;
  isSpotifyConnected: boolean;
  artistAlbums: SpotifyArtistAlbumsState | null;
  queueItems: SpotifyItem[];
  coverSize: number;
  sideCoverSize: number;
  maxLeft?: number;
  maxRight?: number;
  showReflection?: boolean;
  showGhostSlots?: boolean;
  /** Optional ref for beat-reactive bass glow behind the center cover */
  coverGlowRef?: React.RefObject<HTMLDivElement | null>;
  onOpenAlbum?: (uri: string) => void;
  onPlayUri?: (uri: string, contextUri?: string) => void;
  className?: string;
}

export const CoverFlow: React.FC<CoverFlowProps> = ({
  track,
  history,
  trackChangeSeq,
  dominantColor,
  isSpotifyConnected,
  artistAlbums,
  queueItems,
  coverSize,
  sideCoverSize,
  maxLeft = 4,
  maxRight = 3,
  showReflection = true,
  showGhostSlots = true,
  coverGlowRef,
  onOpenAlbum,
  onPlayUri,
  className = '',
}) => {
  const prevTrackRef = useRef<TrackInfo | null>(null);
  const [exitingCover, setExitingCover] = useState<{ key: number; cover: string | null } | null>(null);
  const [coverAnimKey, setCoverAnimKey] = useState<number>(0);
  const [bouncingKey, setBouncingKey] = useState<string | null>(null);
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [focusedAlbumId, setFocusedAlbumId] = useState<string | null>(null);

  const usingArtistAlbums = Boolean(
    isSpotifyConnected && artistAlbums && artistAlbums.albums.length > 0
  );

  // Reset focused album to the one marked current:true whenever artistAlbums changes
  useEffect(() => {
    if (artistAlbums && artistAlbums.albums.length > 0) {
      const curr = artistAlbums.albums.find((a) => a.current) ?? artistAlbums.albums[0];
      setFocusedAlbumId(curr.id ?? curr.uri ?? null);
    } else {
      setFocusedAlbumId(null);
    }
  }, [artistAlbums]);

  const activeAlbum: SpotifyAlbum | null = useMemo(() => {
    if (!usingArtistAlbums || !artistAlbums) return null;
    return (
      artistAlbums.albums.find((a) => (a.id ?? a.uri) === focusedAlbumId) ??
      artistAlbums.albums.find((a) => a.current) ??
      artistAlbums.albums[0] ??
      null
    );
  }, [usingArtistAlbums, artistAlbums, focusedAlbumId]);

  const leftAlbums: SpotifyAlbum[] = useMemo(() => {
    if (!usingArtistAlbums || !artistAlbums || !activeAlbum) return [];
    const activeKey = activeAlbum.id ?? activeAlbum.uri;
    return artistAlbums.albums.filter((a) => (a.id ?? a.uri) !== activeKey).slice(0, maxLeft);
  }, [usingArtistAlbums, artistAlbums, activeAlbum, maxLeft]);

  useEffect(() => {
    const prev = prevTrackRef.current;
    if (track && prev && !isSameTrack(prev, track)) {
      setExitingCover({ key: trackChangeSeq, cover: prev.cover });
      setCoverAnimKey(trackChangeSeq);
    } else if (track && !prev) {
      setCoverAnimKey(trackChangeSeq);
    }
    prevTrackRef.current = track;
  }, [track, trackChangeSeq]);

  useEffect(() => {
    if (!exitingCover) return;
    const t = window.setTimeout(() => setExitingCover(null), 620);
    return () => window.clearTimeout(t);
  }, [exitingCover]);

  const previousTracks = useMemo(() => {
    if (!track) return history.slice(0, maxLeft);
    const filtered = isSameTrack(history[0] ?? null, track) ? history.slice(1) : history;
    return filtered.slice(0, maxLeft);
  }, [history, track, maxLeft]);

  const nextQueueItems: SpotifyItem[] = useMemo(() => {
    if (!isSpotifyConnected) return [];
    return queueItems.slice(0, maxRight);
  }, [isSpotifyConnected, queueItems, maxRight]);

  const triggerPastBounce = (id: string) => {
    setBouncingKey(null);
    window.requestAnimationFrame(() => {
      setBouncingKey(id);
      window.setTimeout(() => {
        setBouncingKey((curr) => (curr === id ? null : curr));
      }, 450);
    });
  };

  const markCoverFailed = (id: string) => {
    setFailedCovers((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const centerCoverSrc = usingArtistAlbums
    ? activeAlbum?.cover ?? track?.cover ?? null
    : track?.cover ?? null;
  const centerCoverAlt = usingArtistAlbums
    ? activeAlbum?.name ?? track?.title ?? 'Pochette'
    : track?.title ?? 'Pochette';

  const rightSlotIndices = Array.from({ length: maxRight }, (_, i) => i);

  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      style={{
        height: `${coverSize + (showReflection ? Math.round(coverSize * 0.14) : 10)}px`,
        perspective: '1200px',
        transformStyle: 'preserve-3d',
      }}
    >
      {/* LEFT STACK: Artist albums (Spotify) OR Session history */}
      {usingArtistAlbums
        ? leftAlbums.map((album, idx) => {
            const dist = idx + 1;
            const offsetX = -(coverSize * 0.52 + dist * sideCoverSize * 0.35);
            const zDepth = -80 - dist * 58;
            const scale = Math.max(0.62, 0.9 - idx * 0.08);
            const opacity = Math.max(0.24, 0.68 - idx * 0.14);
            const albumKey = album.id ?? album.uri ?? `alb-${idx}`;

            return (
              <button
                key={albumKey}
                type="button"
                title={`${album.name ?? 'Album'}${album.year ? ` (${album.year})` : ''} · Double-clic pour lire`}
                onClick={() => {
                  setFocusedAlbumId(albumKey);
                  if (album.uri && onOpenAlbum) onOpenAlbum(album.uri);
                }}
                onDoubleClick={() => {
                  if (album.uri && onPlayUri) onPlayUri(album.uri);
                }}
                className="group absolute cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                style={{
                  width: `${sideCoverSize}px`,
                  height: `${sideCoverSize}px`,
                  transform: `translate3d(${offsetX}px, 0, ${zDepth}px) rotateY(50deg) scale(${scale})`,
                  opacity,
                  zIndex: 10 - idx,
                  transition:
                    'transform 600ms cubic-bezier(0.16, 1, 0.3, 1), opacity 400ms ease-out',
                }}
              >
                <div className="h-full w-full overflow-hidden rounded-[14px] border border-white/15 bg-white/[0.06] shadow-[0_18px_38px_rgba(0,0,0,0.52)] transition-transform duration-300 group-hover:scale-[1.04]">
                  {album.cover && !failedCovers[albumKey] ? (
                    <img
                      src={album.cover}
                      alt={album.name ?? 'Album'}
                      referrerPolicy="no-referrer"
                      onError={() => markCoverFailed(albumKey)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-white/[0.05]">
                      <MusicNoteIcon size={Math.max(14, Math.round(sideCoverSize * 0.22))} className="text-white/45" />
                    </div>
                  )}
                </div>
              </button>
            );
          })
        : previousTracks.map((item, idx) => {
            const dist = idx + 1;
            const offsetX = -(coverSize * 0.52 + dist * sideCoverSize * 0.35);
            const zDepth = -80 - dist * 58;
            const scale = Math.max(0.62, 0.9 - idx * 0.08);
            const opacity = Math.max(0.16, 0.56 - idx * 0.13);
            const coverId = `past-${item.title}-${item.artist}-${idx}`;
            const isBouncing = bouncingKey === coverId;

            return (
              <button
                key={coverId}
                type="button"
                onClick={() => triggerPastBounce(coverId)}
                aria-label={`Morceau précédent : ${item.title}`}
                className="absolute cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                style={{
                  width: `${sideCoverSize}px`,
                  height: `${sideCoverSize}px`,
                  transform: `translate3d(${offsetX}px, 0, ${zDepth}px) rotateY(50deg) scale(${scale})`,
                  opacity,
                  zIndex: 10 - idx,
                  transition:
                    'transform 600ms cubic-bezier(0.16, 1, 0.3, 1), opacity 600ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                <div
                  className={`h-full w-full overflow-hidden rounded-[14px] border border-white/10 bg-white/[0.06] shadow-[0_18px_38px_rgba(0,0,0,0.5)] ${
                    isBouncing ? 'lazyice-cover-bounce' : ''
                  }`}
                >
                  {item.cover && !failedCovers[coverId] ? (
                    <img
                      src={item.cover}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      onError={() => markCoverFailed(coverId)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-white/[0.05]">
                      <MusicNoteIcon size={Math.max(14, Math.round(sideCoverSize * 0.22))} className="text-white/40" />
                    </div>
                  )}
                </div>
              </button>
            );
          })}

      {/* RIGHT STACK: Next queue tracks (clickable) OR empty frosted ghost slots */}
      {rightSlotIndices.map((idx) => {
        const qItem = nextQueueItems[idx];
        const dist = idx + 1;
        const offsetX = coverSize * 0.52 + dist * sideCoverSize * 0.35;
        const zDepth = -80 - dist * 58;
        const scale = Math.max(0.66, 0.88 - idx * 0.08);
        const opacity = qItem
          ? Math.max(0.28, 0.68 - idx * 0.16)
          : Math.max(0.08, 0.24 - idx * 0.065);

        if (qItem) {
          const qKey = `q-slot-${qItem.id ?? qItem.uri ?? idx}-${idx}`;
          return (
            <button
              key={qKey}
              type="button"
              title={`Suivant : ${qItem.title ?? ''}${qItem.artist ? ` — ${qItem.artist}` : ''}`}
              onClick={() => {
                if (qItem.uri && onPlayUri) onPlayUri(qItem.uri, qItem.albumUri ?? undefined);
              }}
              className="group absolute cursor-pointer overflow-hidden rounded-[14px] border border-white/15 bg-white/[0.06] p-0 shadow-[0_18px_38px_rgba(0,0,0,0.48)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              style={{
                width: `${sideCoverSize}px`,
                height: `${sideCoverSize}px`,
                transform: `translate3d(${offsetX}px, 0, ${zDepth}px) rotateY(-50deg) scale(${scale})`,
                opacity,
                zIndex: 10 - idx,
                transition:
                  'transform 600ms cubic-bezier(0.16, 1, 0.3, 1), opacity 400ms ease-out',
              }}
            >
              {qItem.cover && !failedCovers[qKey] ? (
                <img
                  src={qItem.cover}
                  alt={qItem.title ?? 'À suivre'}
                  referrerPolicy="no-referrer"
                  onError={() => markCoverFailed(qKey)}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.05]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <MusicNoteIcon size={Math.max(14, Math.round(sideCoverSize * 0.22))} className="text-white/45" />
                </div>
              )}
            </button>
          );
        }

        if (!showGhostSlots) return null;

        return (
          <div
            key={`ghost-${idx}`}
            aria-hidden="true"
            className="pointer-events-none absolute rounded-[14px] border border-white/15 bg-white/[0.05]"
            style={{
              width: `${sideCoverSize}px`,
              height: `${sideCoverSize}px`,
              transform: `translate3d(${offsetX}px, 0, ${zDepth}px) rotateY(-50deg) scale(${scale})`,
              opacity,
              zIndex: 10 - idx,
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.1)',
            }}
          />
        );
      })}

      {/* Exiting old cover */}
      {exitingCover && (
        <div
          key={`exit-${exitingCover.key}`}
          aria-hidden="true"
          className="lazyice-cover-exit pointer-events-none absolute z-20 overflow-hidden rounded-[18px] border border-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
          style={{
            width: `${coverSize}px`,
            height: `${coverSize}px`,
          }}
        >
          {exitingCover.cover ? (
            <img
              src={exitingCover.cover}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-white/[0.06]">
              <MusicNoteIcon size={Math.round(coverSize * 0.16)} className="text-white/50" />
            </div>
          )}
        </div>
      )}

      {/* CENTER ACTIVE COVER + Optional Reflection + Bass Glow */}
      <div
        className="relative z-30 flex flex-col items-center"
        style={{
          width: `${coverSize}px`,
          height: `${coverSize}px`,
        }}
      >
        <div
          ref={coverGlowRef}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-5 rounded-[34px] blur-2xl transition-[background-color] duration-700"
          style={{
            backgroundColor: dominantColor,
            opacity: 0.28,
            willChange: 'transform, opacity',
          }}
        />

        <div
          key={`active-${coverAnimKey}-${activeAlbum?.id ?? ''}`}
          onDoubleClick={() => {
            if (usingArtistAlbums && activeAlbum?.uri && onPlayUri) {
              onPlayUri(activeAlbum.uri);
            }
          }}
          title={
            usingArtistAlbums && activeAlbum
              ? `${activeAlbum.name ?? 'Album'} · Double-clic pour lire`
              : undefined
          }
          className={`lazyice-cover-arrive relative h-full w-full overflow-hidden rounded-[18px] border border-white/15 bg-white/[0.06] shadow-[0_28px_68px_rgba(0,0,0,0.72),0_8px_22px_rgba(0,0,0,0.45)] ${
            usingArtistAlbums && activeAlbum ? 'cursor-pointer' : ''
          }`}
        >
          {centerCoverSrc && !failedCovers[`active-${coverAnimKey}-${activeAlbum?.id ?? ''}`] ? (
            <img
              src={centerCoverSrc}
              alt={centerCoverAlt}
              referrerPolicy="no-referrer"
              onError={() => markCoverFailed(`active-${coverAnimKey}-${activeAlbum?.id ?? ''}`)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${hexWithAlpha(dominantColor, 0.35)}, rgba(20,20,24,0.85))`,
              }}
            >
              <MusicNoteIcon size={Math.round(coverSize * 0.24)} className="text-white/70" />
            </div>
          )}
        </div>

        {/* Faint mirrored reflection underneath */}
        {showReflection && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 overflow-hidden rounded-[18px]"
            style={{
              top: 'calc(100% + 6px)',
              height: '25%',
              opacity: 0.22,
              transform: 'scaleY(-1)',
              maskImage: 'linear-gradient(to top, rgba(0,0,0,0.75) 0%, transparent 92%)',
              WebkitMaskImage:
                'linear-gradient(to top, rgba(0,0,0,0.75) 0%, transparent 92%)',
            }}
          >
            {centerCoverSrc && (
              <img
                src={centerCoverSrc}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full object-cover object-bottom"
                style={{ height: `${coverSize}px` }}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};
