import React, { useEffect, useRef, useState } from 'react';
import { getInterpolatedPositionMs, useEngine } from '../engine/EngineProvider';
import type { VideoStatus } from '../engine/types';
import { hexWithAlpha } from '../utils/color';

export const VIDEO_EMBED_ERROR_MESSAGE = 'Le clip ne peut pas être lu ici';

export function getVideoStatusMessage(
  status: VideoStatus,
  embedError = false
): string {
  if (embedError) {
    return VIDEO_EMBED_ERROR_MESSAGE;
  }
  switch (status) {
    case 'not_configured':
      return 'Clip : ajoute ta clé YouTube dans Réglages → Clips';
    case 'searching':
      return 'Recherche du clip…';
    case 'none':
      return 'Pas de clip officiel pour ce morceau';
    case 'quota':
      return 'Quota YouTube du jour épuisé';
    case 'error':
      return 'YouTube ne répond pas';
    case 'off':
      return 'Clip désactivé';
    default:
      return '';
  }
}

type AmbientLayer = {
  key: number;
  cover: string | null;
  palette: string[];
};

export interface ArtworkBackgroundProps {
  /** Pauses the slow drift animation (e.g. when playback is paused on #/desktop). */
  paused?: boolean;
  /** Whether to draw the dark base color (#030304) behind the radial fallback gradient. */
  opaqueBase?: boolean;
}

/**
 * Shared animated blurred-cover background with 1.2s crossfade on track/palette change.
 * Reused by #/app and #/desktop (and the Preview fake screen via #/desktop).
 */
export const ArtworkBackground: React.FC<ArtworkBackgroundProps> = ({
  paused = false,
  opaqueBase = true,
}) => {
  const { track, palette } = useEngine();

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
    }, 1250);
    return () => window.clearTimeout(t);
  }, [ambientLayers.curr.key, ambientLayers.prev]);

  const renderLayer = (layer: AmbientLayer, isFadingOut: boolean) => {
    const c0 = layer.palette[0] ?? '#7FD3FF';
    const c1 = layer.palette[1] ?? c0;
    const c2 = layer.palette[2] ?? c1;
    const motionStyle: React.CSSProperties = {
      animationPlayState: paused ? 'paused' : 'running',
    };

    return (
      <div
        key={`${layer.key}-${isFadingOut ? 'out' : 'in'}`}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden ${
          isFadingOut ? 'z-10' : 'z-0'
        }`}
        style={
          isFadingOut
            ? { animation: 'lazyice-app-bg-fade-out 1200ms ease-out forwards' }
            : undefined
        }
      >
        {layer.cover ? (
          <img
            src={layer.cover}
            alt=""
            referrerPolicy="no-referrer"
            className="lazyice-ambient-motion h-full w-full object-cover"
            style={{
              ...motionStyle,
              transform: 'scale(1.15)',
              filter: 'blur(28px) saturate(140%) brightness(0.55)',
            }}
          />
        ) : (
          <div
            className="lazyice-ambient-motion h-full w-full"
            style={{
              ...motionStyle,
              background: `
                radial-gradient(ellipse 70% 65% at 28% 28%, ${hexWithAlpha(c0, 0.34)} 0%, transparent 65%),
                radial-gradient(ellipse 65% 60% at 72% 72%, ${hexWithAlpha(c1, 0.28)} 0%, transparent 65%),
                radial-gradient(circle at 50% 50%, ${hexWithAlpha(c2, 0.14)} 0%, transparent 60%)${
                  opaqueBase ? ', #030304' : ''
                }
              `,
            }}
          />
        )}
      </div>
    );
  };

  return (
    <>
      {renderLayer(ambientLayers.curr, false)}
      {ambientLayers.prev && renderLayer(ambientLayers.prev, true)}
    </>
  );
};

export interface VideoClipBackgroundProps {
  /** Whether the video background is currently requested (and allowed to embed). */
  enabled: boolean;
  /** Optional callback notified whenever an active iframe source is mounted/unmounted. */
  onActiveChange?: (active: boolean) => void;
  /** Optional callback notified when the iframe reports a playback error for the current video. */
  onEmbedErrorChange?: (failed: boolean) => void;
}

/**
 * Shared YouTube music-video iframe background with play/pause/seek sync and readability gradient.
 * Reused by #/app and #/desktop (never mounted in the Preview fake screen).
 */
export const VideoClipBackground: React.FC<VideoClipBackgroundProps> = ({
  enabled,
  onActiveChange,
  onEmbedErrorChange,
}) => {
  const { track, playing, playbackRef, video } = useEngine();
  const durationMs = track?.durationMs ?? 0;

  const videoIframeRef = useRef<HTMLIFrameElement | null>(null);
  const [activeVideoSrc, setActiveVideoSrc] = useState<{ videoId: string; src: string } | null>(
    null
  );
  const activeVideoIdRef = useRef<string | null>(null);
  const [videoReady, setVideoReady] = useState<boolean>(false);
  const videoReadyRef = useRef<boolean>(false);
  videoReadyRef.current = videoReady;
  const [videoFailedId, setVideoFailedId] = useState<string | null>(null);
  const lastExpectedVideoPosRef = useRef<number>(0);

  const isArtistVideo = video.status === 'found' && video.match === 'artist';
  const isArtistVideoRef = useRef<boolean>(isArtistVideo);
  isArtistVideoRef.current = isArtistVideo;

  const canShowVideoIframe =
    enabled &&
    video.status === 'found' &&
    Boolean(video.videoId) &&
    Boolean(video.embedUrl) &&
    videoFailedId !== video.videoId &&
    /^https?:\/\//i.test(video.embedUrl ?? '');

  // Reset failed id if a new videoId arrives
  useEffect(() => {
    if (videoFailedId && video.videoId !== videoFailedId) {
      setVideoFailedId(null);
    }
  }, [video.videoId, videoFailedId]);

  // Notify parent when embed error state changes for the active video
  useEffect(() => {
    const failed = Boolean(enabled && video.videoId && videoFailedId === video.videoId);
    onEmbedErrorChange?.(failed);
  }, [enabled, video.videoId, videoFailedId, onEmbedErrorChange]);

  useEffect(() => {
    return () => {
      onEmbedErrorChange?.(false);
    };
  }, [onEmbedErrorChange]);

  // Create iframe src only when videoId changes (never reload on position ticks)
  useEffect(() => {
    if (!canShowVideoIframe || !video.videoId || !video.embedUrl) {
      activeVideoIdRef.current = null;
      setActiveVideoSrc(null);
      setVideoReady(false);
      return;
    }
    const nextKey = `${video.videoId}:${isArtistVideo ? 'artist' : 'track'}`;
    if (activeVideoIdRef.current === nextKey) {
      return;
    }
    activeVideoIdRef.current = nextKey;
    setVideoReady(false);
    if (isArtistVideo) {
      setActiveVideoSrc({
        videoId: video.videoId,
        src: video.embedUrl,
      });
    } else {
      const startSec = Math.floor(getInterpolatedPositionMs(playbackRef.current, durationMs) / 1000);
      const sep = video.embedUrl.includes('?') ? '&' : '?';
      setActiveVideoSrc({
        videoId: video.videoId,
        src: `${video.embedUrl}${sep}start=${startSec}`,
      });
    }
  }, [canShowVideoIframe, video.videoId, video.embedUrl, isArtistVideo, playbackRef, durationMs]);

  useEffect(() => {
    onActiveChange?.(Boolean(activeVideoSrc));
  }, [activeVideoSrc, onActiveChange]);

  // Listen to iframe postMessage events (ready / error)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { lazyice?: string; event?: string } | null;
      if (!data || typeof data !== 'object' || data.lazyice !== 'video') return;
      if (data.event === 'ready') {
        setVideoReady(true);
        const currentPos = getInterpolatedPositionMs(playbackRef.current, durationMs);
        lastExpectedVideoPosRef.current = currentPos;
        const win = videoIframeRef.current?.contentWindow;
        if (win) {
          const cmd = playbackRef.current.playing ? 'play' : 'pause';
          win.postMessage(
            isArtistVideoRef.current
              ? { lazyice: 'video', cmd }
              : { lazyice: 'video', cmd, ms: Math.round(currentPos) },
            '*'
          );
        }
      } else if (data.event === 'error') {
        setVideoReady(false);
        if (video.videoId) {
          setVideoFailedId(video.videoId);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [video.videoId, playbackRef, durationMs]);

  // Sync play / pause with the iframe
  useEffect(() => {
    if (!videoReady || !activeVideoSrc) return;
    const win = videoIframeRef.current?.contentWindow;
    if (!win) return;
    const posMs = getInterpolatedPositionMs(playbackRef.current, durationMs);
    lastExpectedVideoPosRef.current = posMs;
    win.postMessage(
      isArtistVideo
        ? { lazyice: 'video', cmd: playing ? 'play' : 'pause' }
        : { lazyice: 'video', cmd: playing ? 'play' : 'pause', ms: Math.round(posMs) },
      '*'
    );
  }, [playing, videoReady, activeVideoSrc, isArtistVideo, playbackRef, durationMs]);

  // Sync seek jumps (> 3s) with the iframe (never for artist looping videos)
  useEffect(() => {
    if (!videoReady || !activeVideoSrc || isArtistVideo) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const win = videoIframeRef.current?.contentWindow;
      if (!win) return;
      const posMs = getInterpolatedPositionMs(playbackRef.current, durationMs);
      const expected = lastExpectedVideoPosRef.current + (playing ? dt * 1000 : 0);
      if (Math.abs(posMs - expected) > 3000) {
        win.postMessage(
          {
            lazyice: 'video',
            cmd: 'seek',
            ms: Math.round(posMs),
          },
          '*'
        );
      }
      lastExpectedVideoPosRef.current = posMs;
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [videoReady, activeVideoSrc, isArtistVideo, playing, playbackRef, durationMs]);

  if (!activeVideoSrc) {
    return null;
  }

  return (
    <>
      <iframe
        key={activeVideoSrc.videoId}
        ref={videoIframeRef}
        src={activeVideoSrc.src}
        title={video.title ?? 'Clip officiel'}
        allow="autoplay"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full border-0 transition-opacity duration-[800ms] ease-out"
        style={{ opacity: videoReady ? 1 : 0 }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-30 transition-opacity duration-[800ms] ease-out"
        style={{
          opacity: videoReady ? 1 : 0,
          background:
            'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.10) 40%, rgba(0,0,0,0.10) 60%, rgba(0,0,0,0.45) 100%)',
        }}
      />
    </>
  );
};
