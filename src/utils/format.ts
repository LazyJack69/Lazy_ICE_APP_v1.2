import type { TrackInfo } from '../engine/types';

export function formatTimeMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function formatSourceApp(source: string | undefined | null): string {
  if (!source) return 'En attente';
  const raw = source.trim();
  if (!raw) return 'En attente';

  if (raw.toLowerCase().includes('spotify')) {
    return 'Spotify';
  }

  const bangIndex = raw.lastIndexOf('!');
  const afterBang = bangIndex >= 0 ? raw.slice(bangIndex + 1) : raw;

  const cleaned = afterBang
    .replace(/\.exe$/i, '')
    .replace(/[-_]?demo$/i, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return 'En attente';

  const formatted = cleaned
    .split(' ')
    .map((word) => {
      if (word.length > 1 && word === word.toUpperCase()) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');

  if (formatted.length > 16) {
    return `${formatted.slice(0, 15).trimEnd()}…`;
  }
  return formatted;
}

export function isSameTrack(a: TrackInfo | null | undefined, b: TrackInfo | null | undefined): boolean {
  if (!a || !b) return false;
  return a.title === b.title && a.artist === b.artist && a.album === b.album;
}

export const LIKED_TRACKS_URI = 'spotify:collection:tracks';

export function isLikedTracksUri(uri: string | null | undefined): boolean {
  if (!uri) return false;
  const v = uri.trim();
  return v === LIKED_TRACKS_URI || /^spotify:user:[^:]+:collection$/i.test(v);
}

export function canonicalContextUri(uri: string | null | undefined): string | null {
  if (!uri) return null;
  const v = uri.trim();
  if (!v) return null;
  return isLikedTracksUri(v) ? LIKED_TRACKS_URI : v;
}

export function isSameContextUri(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  const ca = canonicalContextUri(a);
  const cb = canonicalContextUri(b);
  return Boolean(ca && cb && ca === cb);
}
