import React from 'react';
import type { SourceItem, SourcesState } from '../engine/types';
import { formatSourceApp } from '../utils/format';
import { GlobeIcon, MusicNoteIcon, SpotifyIcon } from './icons';

export type SourceOption = {
  value: string;
  label: string;
  subtitle?: string | null;
  isActive: boolean;
  isClosed: boolean;
  kind?: string;
};

export function getActiveSourceItem(sources: SourcesState): SourceItem | null {
  if (!sources.active) return null;
  return sources.items.find((item) => item.id === sources.active) ?? null;
}

export function formatSourceNowPlaying(item: SourceItem): string | null {
  const title = item.title?.trim() ?? '';
  const artist = item.artist?.trim() ?? '';
  if (title && artist) return `${title} · ${artist}`;
  if (title) return title;
  if (artist) return artist;
  return null;
}

export function buildSourceOptions(sources: SourcesState, preferred: string): SourceOption[] {
  const activeItem = getActiveSourceItem(sources);
  const currentPref = preferred.trim() || 'auto';

  const options: SourceOption[] = [
    {
      value: 'auto',
      label: 'Automatique',
      subtitle: "Celui qui joue, Spotify d'abord",
      isActive: false,
      isClosed: false,
    },
    {
      value: 'spotify',
      label: 'Spotify seulement',
      subtitle: null,
      isActive: activeItem?.kind === 'spotify',
      isClosed: false,
      kind: 'spotify',
    },
    {
      value: 'browser',
      label: 'Navigateur (YouTube Music, SoundCloud…)',
      subtitle: null,
      isActive: false,
      isClosed: false,
      kind: 'browser',
    },
  ];

  const dynamicItems = sources.items.filter(
    (item) => item.kind === 'app' || item.kind === 'browser'
  );
  for (const item of dynamicItems) {
    options.push({
      value: item.id,
      label: item.name,
      subtitle: formatSourceNowPlaying(item),
      isActive: item.id === sources.active,
      isClosed: false,
      kind: item.kind,
    });
  }

  const isBuiltin =
    currentPref === 'auto' || currentPref === 'spotify' || currentPref === 'browser';
  const existsInItems = sources.items.some((item) => item.id === currentPref);

  if (!isBuiltin && !existsInItems) {
    options.push({
      value: currentPref,
      label: formatSourceApp(currentPref),
      subtitle: null,
      isActive: false,
      isClosed: true,
    });
  }

  return options;
}

export const SourceActiveIcon: React.FC<{
  sources: SourcesState;
  fallbackSource?: string | null;
  size?: number;
  className?: string;
}> = ({ sources, fallbackSource, size = 15, className = '' }) => {
  const activeItem = getActiveSourceItem(sources);
  const kind = activeItem?.kind;

  if (kind === 'spotify') {
    return <SpotifyIcon size={size} className={className} />;
  }
  if (kind === 'browser') {
    return <GlobeIcon size={size} className={className} />;
  }
  if (kind === 'app') {
    return <MusicNoteIcon size={size} className={className} />;
  }

  if (fallbackSource && fallbackSource.toLowerCase().includes('spotify')) {
    return <SpotifyIcon size={size} className={className} />;
  }
  return <MusicNoteIcon size={size} className={className} />;
};
