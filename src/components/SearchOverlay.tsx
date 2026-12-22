import React from 'react';
import { useEngine } from '../engine/EngineProvider';
import type {
  SpotifyAlbum,
  SpotifyArtist,
  SpotifyBestMatch,
  SpotifyItem,
  SpotifyPlaylist,
} from '../engine/types';
import { hexWithAlpha } from '../utils/color';
import { CloseIcon, MusicNoteIcon, PlayIcon, PlusIcon, SearchIcon } from './icons';

type SearchOverlayProps = {
  open: boolean;
  query: string;
  accentColor: string;
  onClose: () => void;
  onOpenCollection: (uri: string) => void;
  onOpenArtist: (artistId: string) => void;
  onOpenSettings: () => void;
  className?: string;
  style?: React.CSSProperties;
};

function extractArtistId(artist: SpotifyArtist): string | null {
  if (artist.id && artist.id.trim().length > 0) return artist.id.trim();
  if (artist.uri && artist.uri.startsWith('spotify:artist:')) {
    const id = artist.uri.slice('spotify:artist:'.length).trim();
    return id.length > 0 ? id : null;
  }
  return null;
}

function formatDuration(ms: number | null): string {
  if (!ms || ms <= 0) return '';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const SearchOverlay: React.FC<SearchOverlayProps> = ({
  open,
  query,
  accentColor,
  onClose,
  onOpenCollection,
  onOpenArtist,
  onOpenSettings,
  className = 'inset-x-0 top-[52px] bottom-0 items-start p-5',
  style,
}) => {
  const { spotifyAuth, searchResults, searchLoading, playUri, addToQueue } = useEngine();

  if (!open) return null;

  const trimmed = query.trim();

  const handleBestMatchAction = (best: SpotifyBestMatch) => {
    if (!best) return;
    if (best.kind === 'track' && best.uri) {
      playUri(best.uri, best.albumUri ?? undefined);
      onClose();
    } else if (best.kind === 'album' && best.uri) {
      onOpenCollection(best.uri);
      onClose();
    } else if (best.kind === 'playlist' && best.uri) {
      onOpenCollection(best.uri);
      onClose();
    } else if (best.kind === 'artist') {
      const artistId = extractArtistId(best);
      if (artistId) {
        onOpenArtist(artistId);
        onClose();
      } else if (best.uri) {
        playUri(best.uri);
        onClose();
      }
    }
  };

  const renderThumb = (src: string | null | undefined, alt: string, rounded = 'rounded-[10px]') => (
    <div className={`h-10 w-10 shrink-0 overflow-hidden border border-white/10 bg-white/[0.06] ${rounded}`}>
      {src ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <MusicNoteIcon size={16} className="text-white/45" />
        </div>
      )}
    </div>
  );

  const renderBestMatch = (best: SpotifyBestMatch) => {
    if (!best) return null;

    let image: string | null = null;
    let title = '';
    let subtitle = '';
    let badge = '';
    let thumbRound = 'rounded-[14px]';

    if (best.kind === 'track') {
      image = best.cover;
      title = best.title ?? 'Titre';
      subtitle = [best.artist, best.album].filter(Boolean).join(' · ');
      badge = 'Titre';
    } else if (best.kind === 'album') {
      image = best.cover;
      title = best.name ?? 'Album';
      subtitle = [best.artist, best.year].filter(Boolean).join(' · ');
      badge = 'Album';
    } else if (best.kind === 'artist') {
      image = best.image;
      title = best.name ?? 'Artiste';
      subtitle = 'Artiste';
      badge = 'Artiste';
      thumbRound = 'rounded-full';
    } else if (best.kind === 'playlist') {
      image = best.cover;
      title = best.name ?? 'Playlist';
      subtitle = [best.owner, best.trackCount != null ? `${best.trackCount} titres` : null]
        .filter(Boolean)
        .join(' · ');
      badge = 'Playlist';
    }

    return (
      <section className="mb-5">
        <h3 className="mb-2 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
          Meilleur résultat
        </h3>
        <div
          role="button"
          tabIndex={0}
          onClick={() => handleBestMatchAction(best)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleBestMatchAction(best);
            }
          }}
          className="group flex cursor-pointer items-center gap-4 rounded-[18px] border border-white/10 bg-white/[0.06] p-3.5 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.09]"
          style={{
            backgroundImage: `linear-gradient(125deg, ${hexWithAlpha(accentColor, 0.14)} 0%, transparent 65%)`,
          }}
        >
          <div
            className={`h-16 w-16 shrink-0 overflow-hidden border border-white/10 bg-white/[0.06] shadow-lg ${thumbRound}`}
          >
            {image ? (
              <img
                src={image}
                alt={title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <MusicNoteIcon size={24} className="text-white/50" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[18px] font-semibold tracking-tight text-white">
              {title}
            </div>
            <div className="mt-0.5 truncate text-[13px] text-white/65">
              {badge}
              {subtitle ? ` · ${subtitle}` : ''}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {best.kind === 'track' && best.uri && (
              <button
                type="button"
                aria-label="Ajouter à la file d'attente"
                title="Ajouter à la file"
                onClick={(e) => {
                  e.stopPropagation();
                  addToQueue(best.uri!);
                }}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white/80 transition-all hover:bg-white/15 hover:text-white"
              >
                <PlusIcon size={15} />
              </button>
            )}
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#050608] shadow-md transition-transform duration-200 group-hover:scale-105"
              style={{ backgroundColor: accentColor }}
            >
              <PlayIcon size={17} className="translate-x-[1px]" />
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderTrackRow = (item: SpotifyItem, i: number) => (
    <div
      key={`${item.id ?? item.uri ?? i}-${i}`}
      role="button"
      tabIndex={0}
      onClick={() => {
        if (item.uri) {
          playUri(item.uri, item.albumUri ?? undefined);
          onClose();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && item.uri) {
          playUri(item.uri, item.albumUri ?? undefined);
          onClose();
        }
      }}
      className="group flex cursor-pointer items-center gap-3 rounded-[12px] px-2.5 py-2 transition-colors hover:bg-white/[0.08]"
    >
      {renderThumb(item.cover, item.title ?? 'Titre')}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13.5px] font-medium text-white/95">
          {item.title ?? 'Sans titre'}
        </div>
        <div className="truncate text-[12px] text-white/55">
          {[item.artist, item.album].filter(Boolean).join(' · ')}
        </div>
      </div>
      <span className="hidden text-[11.5px] tabular-nums text-white/40 sm:inline">
        {formatDuration(item.durationMs)}
      </span>
      {item.uri && (
        <button
          type="button"
          aria-label="Ajouter à la file d'attente"
          title="Ajouter à la file"
          onClick={(e) => {
            e.stopPropagation();
            addToQueue(item.uri!);
          }}
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/55 opacity-80 transition-all hover:bg-white/15 hover:text-white group-hover:opacity-100"
        >
          <PlusIcon size={14} />
        </button>
      )}
    </div>
  );

  const renderAlbumRow = (album: SpotifyAlbum, i: number) => (
    <button
      key={`${album.id ?? album.uri ?? i}-${i}`}
      type="button"
      onClick={() => {
        if (album.uri) {
          onOpenCollection(album.uri);
          onClose();
        }
      }}
      className="flex w-full cursor-pointer items-center gap-3 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08]"
    >
      {renderThumb(album.cover, album.name ?? 'Album')}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13.5px] font-medium text-white/95">
          {album.name ?? 'Album'}
        </div>
        <div className="truncate text-[12px] text-white/55">
          {[album.artist, album.year].filter(Boolean).join(' · ')}
        </div>
      </div>
    </button>
  );

  const renderArtistRow = (artist: SpotifyArtist, i: number) => (
    <button
      key={`${artist.id ?? artist.uri ?? i}-${i}`}
      type="button"
      onClick={() => {
        const artistId = extractArtistId(artist);
        if (artistId) {
          onOpenArtist(artistId);
          onClose();
        } else if (artist.uri) {
          playUri(artist.uri);
          onClose();
        }
      }}
      className="flex w-full cursor-pointer items-center gap-3 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08]"
    >
      {renderThumb(artist.image, artist.name ?? 'Artiste', 'rounded-full')}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13.5px] font-medium text-white/95">
          {artist.name ?? 'Artiste'}
        </div>
        <div className="truncate text-[12px] text-white/50">Artiste</div>
      </div>
    </button>
  );

  const renderPlaylistRow = (pl: SpotifyPlaylist, i: number) => (
    <button
      key={`${pl.id ?? pl.uri ?? i}-${i}`}
      type="button"
      onClick={() => {
        if (pl.uri) {
          onOpenCollection(pl.uri);
          onClose();
        }
      }}
      className="flex w-full cursor-pointer items-center gap-3 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08]"
    >
      {renderThumb(pl.cover, pl.name ?? 'Playlist')}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13.5px] font-medium text-white/95">
          {pl.name ?? 'Playlist'}
        </div>
        <div className="truncate text-[12px] text-white/55">
          {[pl.owner, pl.trackCount != null ? `${pl.trackCount} titres` : null]
            .filter(Boolean)
            .join(' · ')}
        </div>
      </div>
    </button>
  );

  const hasAnyResult =
    searchResults &&
    (searchResults.bestMatch ||
      searchResults.tracks.length > 0 ||
      searchResults.albums.length > 0 ||
      searchResults.artists.length > 0 ||
      searchResults.playlists.length > 0);

  return (
    <div
      className={`absolute z-40 flex justify-center bg-black/45 backdrop-blur-md animate-[fadeSlideIn_200ms_ease-out] ${className}`}
      style={style}
      onClick={onClose}
    >
      <div
        className="lazyice-glass flex max-h-full w-full max-w-[820px] flex-col overflow-hidden"
        style={{ backgroundColor: 'rgba(18, 18, 24, 0.82)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.07] px-5 py-3">
          <div className="flex items-center gap-2 text-[13px] text-white/75">
            <SearchIcon size={14} className="text-white/50" />
            <span>
              {trimmed.length >= 2
                ? `Résultats pour « ${trimmed} »`
                : 'Recherche Spotify'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la recherche"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/10 hover:text-white"
          >
            <CloseIcon size={14} />
          </button>
        </div>

        {/* Body */}
        <div className="lazyice-scroll flex-1 overflow-y-auto px-5 py-4">
          {!spotifyAuth.connected ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <p className="text-[14px] text-white/70">
                Connecte Spotify dans les réglages pour rechercher des titres, albums, artistes et playlists.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="mt-4 cursor-pointer rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-white/18"
              >
                Ouvrir les réglages
              </button>
            </div>
          ) : trimmed.length < 2 ? (
            <div className="py-12 text-center text-[13.5px] text-white/45">
              Tape au moins 2 caractères pour lancer une recherche…
            </div>
          ) : searchLoading && !searchResults ? (
            <div className="space-y-3 py-6">
              <div className="lazyice-shimmer-1 h-14 w-full rounded-[14px] bg-white/10" />
              <div className="lazyice-shimmer-2 h-11 w-full rounded-[12px] bg-white/10" />
              <div className="lazyice-shimmer-3 h-11 w-full rounded-[12px] bg-white/10" />
            </div>
          ) : !hasAnyResult ? (
            <div className="py-12 text-center text-[13.5px] text-white/45">
              Aucun résultat trouvé pour « {trimmed} ».
            </div>
          ) : (
            <div>
              {renderBestMatch(searchResults.bestMatch)}

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {searchResults.tracks.length > 0 && (
                  <section>
                    <h3 className="mb-1.5 px-2.5 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Titres
                    </h3>
                    <div className="space-y-0.5">{searchResults.tracks.map(renderTrackRow)}</div>
                  </section>
                )}

                {searchResults.albums.length > 0 && (
                  <section>
                    <h3 className="mb-1.5 px-2.5 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Albums
                    </h3>
                    <div className="space-y-0.5">{searchResults.albums.map(renderAlbumRow)}</div>
                  </section>
                )}

                {searchResults.artists.length > 0 && (
                  <section>
                    <h3 className="mb-1.5 px-2.5 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Artistes
                    </h3>
                    <div className="space-y-0.5">{searchResults.artists.map(renderArtistRow)}</div>
                  </section>
                )}

                {searchResults.playlists.length > 0 && (
                  <section>
                    <h3 className="mb-1.5 px-2.5 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Playlists
                    </h3>
                    <div className="space-y-0.5">{searchResults.playlists.map(renderPlaylistRow)}</div>
                  </section>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
