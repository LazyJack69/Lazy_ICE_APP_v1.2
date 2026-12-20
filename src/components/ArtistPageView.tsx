import React, { useEffect, useState } from 'react';
import { useEngine } from '../engine/EngineProvider';
import { hexWithAlpha } from '../utils/color';
import { formatTimeMs } from '../utils/format';
import { BackIcon, MusicNoteIcon, PlayIcon, PlusIcon, ShuffleIcon } from './icons';

export interface ArtistPageViewProps {
  dominantColor: string;
  onBack: () => void;
  onOpenSettings: () => void;
  onOpenCollection: (uri: string) => void;
}

function getInitials(name: string | null | undefined): string {
  const cleaned = (name ?? '').trim();
  if (!cleaned) return 'A';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export const ArtistPageView: React.FC<ArtistPageViewProps> = ({
  dominantColor,
  onBack,
  onOpenSettings,
  onOpenCollection,
}) => {
  const {
    palette,
    spotifyAuth,
    artistPage,
    artistPageId,
    artistPageLoading,
    artistPageError,
    loadArtist,
    playUri,
    addToQueue,
  } = useEngine();

  const [avatarFailed, setAvatarFailed] = useState(false);
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setAvatarFailed(false);
  }, [artistPage?.artist?.image, artistPage?.artist?.id]);

  const markCoverFailed = (key: string) => {
    setFailedCovers((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const c0 = palette[0] ?? dominantColor;
  const c1 = palette[1] ?? c0;

  const renderBackBar = () => (
    <div className="flex shrink-0 items-center gap-1.5 border-b border-white/[0.07] px-3 py-2.5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[12px] font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white"
      >
        <BackIcon size={15} />
        <span>Retour</span>
      </button>
    </div>
  );

  if (!spotifyAuth.connected) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {renderBackBar()}
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-8 text-center">
          <p className="text-[13px] leading-relaxed text-white/55">
            Ouvre la page d&apos;un artiste, ses titres populaires et ses albums.
          </p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="mt-3.5 cursor-pointer rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[12px] font-medium text-white/90 transition-colors hover:bg-white/[0.14]"
          >
            Connecte Spotify dans les réglages
          </button>
        </div>
      </div>
    );
  }

  if (artistPageLoading && !artistPage) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {renderBackBar()}
        <div className="lazyice-scroll flex-1 overflow-y-auto px-4 py-5">
          {/* Shimmer header */}
          <div className="flex flex-col items-center pb-5">
            <div className="lazyice-shimmer-1 h-[140px] w-[140px] rounded-full bg-white/10" />
            <div className="lazyice-shimmer-2 mt-4 h-6 w-40 rounded-full bg-white/12" />
            <div className="mt-2.5 flex items-center gap-1.5">
              <div className="lazyice-shimmer-3 h-4 w-16 rounded-full bg-white/10" />
              <div className="lazyice-shimmer-1 h-4 w-14 rounded-full bg-white/10" />
            </div>
            <div className="mt-4 flex items-center gap-2">
              <div className="lazyice-shimmer-2 h-8 w-24 rounded-full bg-white/12" />
              <div className="lazyice-shimmer-3 h-8 w-24 rounded-full bg-white/10" />
            </div>
          </div>

          {/* 5 shimmer rows */}
          <div className="space-y-2 pt-2">
            <div className="lazyice-shimmer-1 h-12 rounded-[10px] bg-white/10" />
            <div className="lazyice-shimmer-2 h-12 rounded-[10px] bg-white/10" />
            <div className="lazyice-shimmer-3 h-12 rounded-[10px] bg-white/10" />
            <div className="lazyice-shimmer-1 h-12 rounded-[10px] bg-white/10" />
            <div className="lazyice-shimmer-2 h-12 rounded-[10px] bg-white/10" />
          </div>
        </div>
      </div>
    );
  }

  if (artistPageError && !artistPage) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {renderBackBar()}
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-8 text-center">
          <p className="text-[13.5px] font-medium text-white/75">
            Impossible d&apos;ouvrir cet artiste
          </p>
          {artistPageId && (
            <button
              type="button"
              onClick={() => loadArtist(artistPageId)}
              className="mt-2.5 cursor-pointer text-[12.5px] font-medium underline underline-offset-4 transition-opacity hover:opacity-80"
              style={{ color: dominantColor }}
            >
              Réessayer
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!artistPage) {
    return null;
  }

  const { artist, genres, topTracks, albums } = artistPage;
  const artistUri = artist.uri || (artist.id ? `spotify:artist:${artist.id}` : '');
  const visibleGenres = genres.slice(0, 3);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {renderBackBar()}

      <div className="lazyice-scroll flex-1 overflow-y-auto px-4 pb-5 pt-4">
        {/* Header: round photo (140px), name (24px/700), genres (max 3), Lecture & Aléatoire */}
        <div className="flex flex-col items-center text-center">
          <div
            className="h-[140px] w-[140px] shrink-0 overflow-hidden rounded-full border border-white/15"
            style={{
              boxShadow: `0 0 42px ${hexWithAlpha(dominantColor, 0.35)}, 0 12px 28px rgba(0, 0, 0, 0.45)`,
              backgroundImage: `linear-gradient(135deg, ${c0}, ${c1})`,
            }}
          >
            {artist.image && !avatarFailed ? (
              <img
                src={artist.image}
                alt={artist.name ?? 'Artiste'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[42px] font-bold tracking-tight text-white/95 drop-shadow">
                {getInitials(artist.name)}
              </div>
            )}
          </div>

          <h2 className="mt-4 max-w-full break-words text-[24px] font-bold leading-tight tracking-[-0.02em] text-white">
            {artist.name ?? 'Artiste'}
          </h2>

          {visibleGenres.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
              {visibleGenres.map((genre) => (
                <span
                  key={genre}
                  className="rounded-full border border-white/12 bg-white/[0.07] px-2.5 py-0.5 text-[10.5px] font-medium capitalize text-white/75"
                >
                  {genre}
                </span>
              ))}
            </div>
          )}

          {artistUri && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => playUri(artistUri)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-[12.5px] font-semibold text-[#050608] shadow-[0_6px_18px_rgba(0,0,0,0.35)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97]"
              >
                <PlayIcon size={13} className="translate-x-[0.5px]" />
                <span>Lecture</span>
              </button>
              <button
                type="button"
                onClick={() => playUri(artistUri, undefined, true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-4 py-1.5 text-[12.5px] font-medium text-white/90 transition-colors hover:bg-white/[0.15] active:scale-[0.97]"
              >
                <ShuffleIcon size={13} />
                <span>Aléatoire</span>
              </button>
            </div>
          )}
        </div>

        {/* Titres populaires */}
        {topTracks.length > 0 && (
          <section className="mt-6">
            <h3 className="mb-2 px-1 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
              Titres populaires
            </h3>
            <div className="space-y-0.5">
              {topTracks.map((item, idx) => {
                const coverKey = `artist-track-${item.id ?? item.uri ?? idx}-${idx}`;
                return (
                  <div
                    key={coverKey}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (item.uri) playUri(item.uri);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && item.uri) {
                        playUri(item.uri);
                      }
                    }}
                    className="group flex cursor-pointer items-center gap-2.5 rounded-[10px] px-1.5 py-1.5 transition-colors hover:bg-white/[0.08]"
                  >
                    <span className="w-4 shrink-0 text-right text-[11px] tabular-nums text-white/35">
                      {idx + 1}
                    </span>

                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[8px] border border-white/10 bg-white/[0.06]">
                      {item.cover && !failedCovers[coverKey] ? (
                        <img
                          src={item.cover}
                          alt={item.title ?? ''}
                          referrerPolicy="no-referrer"
                          onError={() => markCoverFailed(coverKey)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <MusicNoteIcon size={15} className="text-white/45" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-medium leading-tight text-white/92">
                        {item.title ?? 'Sans titre'}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] leading-tight text-white/50">
                        {item.album ?? ''}
                      </div>
                    </div>

                    {item.durationMs != null && item.durationMs > 0 && (
                      <span className="shrink-0 text-[11px] tabular-nums text-white/40">
                        {formatTimeMs(item.durationMs)}
                      </span>
                    )}

                    {item.uri && (
                      <button
                        type="button"
                        aria-label="Ajouter à la file d'attente"
                        title="Ajouter à la file"
                        onClick={(e) => {
                          e.stopPropagation();
                          addToQueue(item.uri!);
                        }}
                        className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/50 opacity-80 transition-all hover:bg-white/15 hover:text-white group-hover:opacity-100"
                      >
                        <PlusIcon size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Albums et singles */}
        {albums.length > 0 && (
          <section className="mt-6">
            <h3 className="mb-2.5 px-1 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
              Albums et singles
            </h3>
            <div className="lazyice-scroll -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-2">
              {albums.map((album, idx) => {
                const coverKey = `artist-album-${album.id ?? album.uri ?? idx}-${idx}`;
                return (
                  <button
                    key={coverKey}
                    type="button"
                    title="Clic : ouvrir · Double-clic : lire"
                    onClick={() => {
                      if (album.uri) onOpenCollection(album.uri);
                    }}
                    onDoubleClick={() => {
                      if (album.uri) playUri(album.uri);
                    }}
                    className="group w-[104px] shrink-0 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    <div className="h-[104px] w-[104px] overflow-hidden rounded-[10px] border border-white/10 bg-white/[0.06] shadow-md transition-transform duration-200 group-hover:scale-[1.03]">
                      {album.cover && !failedCovers[coverKey] ? (
                        <img
                          src={album.cover}
                          alt={album.name ?? 'Album'}
                          referrerPolicy="no-referrer"
                          onError={() => markCoverFailed(coverKey)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <MusicNoteIcon size={20} className="text-white/45" />
                        </div>
                      )}
                    </div>
                    <div className="mt-1.5 truncate text-[12px] font-medium leading-tight text-white/90">
                      {album.name ?? 'Album'}
                    </div>
                    {album.year != null && String(album.year).length > 0 && (
                      <div className="mt-0.5 truncate text-[11px] leading-tight text-white/45">
                        {album.year}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
