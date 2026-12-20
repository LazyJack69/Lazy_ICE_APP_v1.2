import { normalizeSettingsWithMigration } from './settingsStorage';
import type {
  ConnectionState,
  EngineIncomingMessage,
  EngineOutgoingMessage,
  LyricsCandidate,
  LyricsLine,
  RepeatMode,
  SourceItem,
  SpotifyAlbum,
  SpotifyArtist,
  SpotifyBestMatch,
  SpotifyDevice,
  SpotifyItem,
  SpotifyPlaylist,
  VideoStatus,
} from './types';

export const ENGINE_WS_URL = 'ws://127.0.0.1:47800';
const RECONNECT_DELAY_MS = 2000;

export type EngineMessageMeta = {
  settingsMigrated?: boolean;
};

export type EngineClientHandlers = {
  onMessage: (msg: EngineIncomingMessage, meta?: EngineMessageMeta) => void;
  onStatusChange: (status: ConnectionState) => void;
};

function clamp01(val: unknown): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return 0;
  return Math.min(1, Math.max(0, val));
}

function asObj(val: unknown): Record<string, unknown> | null {
  return typeof val === 'object' && val !== null ? (val as Record<string, unknown>) : null;
}

function strOrNull(val: unknown): string | null {
  return typeof val === 'string' ? val : null;
}

function numOrNull(val: unknown): number | null {
  return typeof val === 'number' && !Number.isNaN(val) ? val : null;
}

function boolOrNull(val: unknown): boolean | null {
  return typeof val === 'boolean' ? val : null;
}

function parseRepeat(val: unknown): RepeatMode {
  if (val === 'track' || val === 'context' || val === 'off') {
    return val;
  }
  return 'off';
}

function parseItem(val: unknown): SpotifyItem | null {
  const o = asObj(val);
  if (!o) return null;
  return {
    kind: 'track',
    uri: strOrNull(o.uri),
    id: strOrNull(o.id),
    title: strOrNull(o.title),
    artist: strOrNull(o.artist),
    artistId: strOrNull(o.artistId),
    album: strOrNull(o.album),
    albumUri: strOrNull(o.albumUri),
    cover: strOrNull(o.cover),
    durationMs: numOrNull(o.durationMs),
    explicit: boolOrNull(o.explicit),
  };
}

function parseAlbum(val: unknown): SpotifyAlbum | null {
  const o = asObj(val);
  if (!o) return null;
  const year = typeof o.year === 'string' || typeof o.year === 'number' ? o.year : null;
  return {
    kind: 'album',
    id: strOrNull(o.id),
    name: strOrNull(o.name),
    artist: strOrNull(o.artist),
    year,
    cover: strOrNull(o.cover),
    uri: strOrNull(o.uri),
    totalTracks: numOrNull(o.totalTracks),
    current: boolOrNull(o.current),
  };
}

function parseArtist(val: unknown): SpotifyArtist | null {
  const o = asObj(val);
  if (!o) return null;
  return {
    kind: 'artist',
    id: strOrNull(o.id),
    name: strOrNull(o.name),
    image: strOrNull(o.image),
    uri: strOrNull(o.uri),
  };
}

function parsePlaylist(val: unknown): SpotifyPlaylist | null {
  const o = asObj(val);
  if (!o) return null;
  return {
    kind: 'playlist',
    id: strOrNull(o.id),
    name: strOrNull(o.name),
    owner: strOrNull(o.owner),
    cover: strOrNull(o.cover),
    trackCount: numOrNull(o.trackCount),
    uri: strOrNull(o.uri),
  };
}

function parseBestMatch(val: unknown): SpotifyBestMatch {
  const o = asObj(val);
  if (!o) return null;
  switch (o.kind) {
    case 'track':
      return parseItem(o);
    case 'album':
      return parseAlbum(o);
    case 'artist':
      return parseArtist(o);
    case 'playlist':
      return parsePlaylist(o);
    default:
      return null;
  }
}

function parseSourceItem(val: unknown): SourceItem | null {
  const o = asObj(val);
  if (!o || typeof o.id !== 'string' || typeof o.name !== 'string') {
    return null;
  }
  const id = o.id.trim();
  const name = o.name.trim();
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: typeof o.kind === 'string' && o.kind.trim().length > 0 ? o.kind.trim() : 'app',
    playing: Boolean(o.playing),
    title: strOrNull(o.title),
    artist: strOrNull(o.artist),
  };
}

const VALID_VIDEO_STATUSES: ReadonlySet<VideoStatus> = new Set([
  'off',
  'not_configured',
  'searching',
  'found',
  'none',
  'quota',
  'error',
]);

function parseVideoStatus(val: unknown): VideoStatus {
  if (typeof val === 'string' && VALID_VIDEO_STATUSES.has(val as VideoStatus)) {
    return val as VideoStatus;
  }
  return 'off';
}

function parseLyricsCandidate(val: unknown): LyricsCandidate | null {
  const o = asObj(val);
  if (!o || typeof o.id !== 'number' || Number.isNaN(o.id)) {
    return null;
  }
  return {
    id: Math.round(o.id),
    title: typeof o.title === 'string' ? o.title : '',
    artist: typeof o.artist === 'string' ? o.artist : '',
    album: typeof o.album === 'string' ? o.album : '',
    durationMs: typeof o.durationMs === 'number' && o.durationMs >= 0 ? o.durationMs : 0,
    synced: Boolean(o.synced),
    instrumental: Boolean(o.instrumental),
    preview: typeof o.preview === 'string' ? o.preview : '',
  };
}

function parseDevice(val: unknown): SpotifyDevice | null {
  const o = asObj(val);
  if (!o || typeof o.id !== 'string' || typeof o.name !== 'string') {
    return null;
  }
  const volumeRaw = numOrNull(o.volume);
  return {
    id: o.id,
    name: o.name,
    deviceType: typeof o.deviceType === 'string' ? o.deviceType : 'Speaker',
    active: Boolean(o.active),
    volume: volumeRaw !== null ? Math.min(100, Math.max(0, Math.round(volumeRaw))) : null,
  };
}

function parseIncomingMessage(raw: string): EngineIncomingMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  const obj = asObj(parsed);
  if (!obj || typeof obj.type !== 'string') {
    return null;
  }

  switch (obj.type) {
    case 'track': {
      if (typeof obj.title !== 'string' || typeof obj.artist !== 'string') {
        return null;
      }
      return {
        type: 'track',
        title: obj.title,
        artist: obj.artist,
        album: typeof obj.album === 'string' ? obj.album : '',
        cover: typeof obj.cover === 'string' ? obj.cover : null,
        durationMs: typeof obj.durationMs === 'number' && obj.durationMs > 0 ? obj.durationMs : 0,
        source: typeof obj.source === 'string' ? obj.source : 'spotify',
      };
    }
    case 'state': {
      return {
        type: 'state',
        playing: Boolean(obj.playing),
        positionMs: typeof obj.positionMs === 'number' && obj.positionMs >= 0 ? obj.positionMs : 0,
      };
    }
    case 'palette': {
      const colors = Array.isArray(obj.colors)
        ? obj.colors.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
        : [];
      const source =
        obj.source === 'artwork' || obj.source === 'custom' ? obj.source : undefined;
      return source !== undefined
        ? { type: 'palette', colors, source }
        : { type: 'palette', colors };
    }
    case 'beat': {
      return {
        type: 'beat',
        energy: clamp01(obj.energy),
        bass: clamp01(obj.bass),
        onset: Boolean(obj.onset),
      };
    }
    case 'lyrics': {
      const synced = Boolean(obj.synced);
      const lines: LyricsLine[] = Array.isArray(obj.lines)
        ? obj.lines
            .filter(
              (item): item is { timeMs: unknown; text: unknown } =>
                typeof item === 'object' && item !== null && 'text' in item
            )
            .map((item) => ({
              timeMs: typeof item.timeMs === 'number' ? item.timeMs : -1,
              text: typeof item.text === 'string' ? item.text : '',
            }))
            .filter((l) => l.text.length > 0 || (synced && l.timeMs >= 0))
        : [];
      const offsetMs =
        typeof obj.offsetMs === 'number' && !Number.isNaN(obj.offsetMs)
          ? Math.round(obj.offsetMs)
          : 0;
      const lrclibId =
        typeof obj.lrclibId === 'number' && !Number.isNaN(obj.lrclibId)
          ? Math.round(obj.lrclibId)
          : null;
      return {
        type: 'lyrics',
        synced,
        instrumental: Boolean(obj.instrumental),
        offsetMs,
        lrclibId,
        custom: Boolean(obj.custom),
        lines,
      };
    }
    case 'lyricsResults': {
      const items = Array.isArray(obj.items)
        ? obj.items.map(parseLyricsCandidate).filter((c): c is LyricsCandidate => c !== null)
        : [];
      return {
        type: 'lyricsResults',
        requestId: strOrNull(obj.requestId),
        query: typeof obj.query === 'string' ? obj.query : '',
        items,
      };
    }
    case 'devices': {
      const items = Array.isArray(obj.items)
        ? obj.items.map(parseDevice).filter((d): d is SpotifyDevice => d !== null)
        : [];
      return {
        type: 'devices',
        requestId: strOrNull(obj.requestId),
        items,
      };
    }
    case 'idle': {
      return { type: 'idle' };
    }
    case 'settings': {
      const { settings } = normalizeSettingsWithMigration(obj.settings);
      return {
        type: 'settings',
        settings,
      };
    }
    case 'spotifyAuth': {
      return {
        type: 'spotifyAuth',
        connected: Boolean(obj.connected),
        user: strOrNull(obj.user),
        userImage: strOrNull(obj.userImage),
        premium: boolOrNull(obj.premium),
        configured: Boolean(obj.configured),
        redirectUri: strOrNull(obj.redirectUri),
        error: strOrNull(obj.error),
      };
    }
    case 'playback': {
      return {
        type: 'playback',
        shuffle: Boolean(obj.shuffle),
        repeat: parseRepeat(obj.repeat),
        liked: Boolean(obj.liked),
        uri: strOrNull(obj.uri),
        contextUri: strOrNull(obj.contextUri),
      };
    }
    case 'queue': {
      const items = Array.isArray(obj.items)
        ? obj.items.map(parseItem).filter((i): i is SpotifyItem => i !== null)
        : [];
      return {
        type: 'queue',
        items,
        current: parseItem(obj.current),
      };
    }
    case 'artistAlbums': {
      const albums = Array.isArray(obj.albums)
        ? obj.albums.map(parseAlbum).filter((a): a is SpotifyAlbum => a !== null).slice(0, 10)
        : [];
      return {
        type: 'artistAlbums',
        artist: strOrNull(obj.artist),
        artistId: strOrNull(obj.artistId),
        albums,
      };
    }
    case 'searchResults': {
      const tracks = Array.isArray(obj.tracks)
        ? obj.tracks.map(parseItem).filter((i): i is SpotifyItem => i !== null).slice(0, 10)
        : [];
      const albums = Array.isArray(obj.albums)
        ? obj.albums.map(parseAlbum).filter((a): a is SpotifyAlbum => a !== null).slice(0, 10)
        : [];
      const artists = Array.isArray(obj.artists)
        ? obj.artists.map(parseArtist).filter((a): a is SpotifyArtist => a !== null).slice(0, 10)
        : [];
      const playlists = Array.isArray(obj.playlists)
        ? obj.playlists.map(parsePlaylist).filter((p): p is SpotifyPlaylist => p !== null).slice(0, 10)
        : [];
      return {
        type: 'searchResults',
        requestId: strOrNull(obj.requestId),
        query: typeof obj.query === 'string' ? obj.query : '',
        tracks,
        albums,
        artists,
        playlists,
        bestMatch: parseBestMatch(obj.bestMatch),
      };
    }
    case 'playlists': {
      const items = Array.isArray(obj.items)
        ? obj.items.map(parsePlaylist).filter((p): p is SpotifyPlaylist => p !== null)
        : [];
      return {
        type: 'playlists',
        requestId: strOrNull(obj.requestId),
        items,
      };
    }
    case 'tracks': {
      const items = Array.isArray(obj.items)
        ? obj.items.map(parseItem).filter((i): i is SpotifyItem => i !== null)
        : [];
      return {
        type: 'tracks',
        requestId: strOrNull(obj.requestId),
        uri: strOrNull(obj.uri),
        title: strOrNull(obj.title),
        subtitle: strOrNull(obj.subtitle),
        cover: strOrNull(obj.cover),
        items,
        total: typeof obj.total === 'number' ? obj.total : items.length,
        offset: typeof obj.offset === 'number' ? obj.offset : 0,
        hasMore: Boolean(obj.hasMore),
      };
    }
    case 'recent': {
      const items = Array.isArray(obj.items)
        ? obj.items.map(parseItem).filter((i): i is SpotifyItem => i !== null).slice(0, 30)
        : [];
      return {
        type: 'recent',
        requestId: strOrNull(obj.requestId),
        items,
      };
    }
    case 'artistPage': {
      const artist = parseArtist(obj.artist);
      if (!artist) return null;
      const genres = Array.isArray(obj.genres)
        ? obj.genres.filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
        : [];
      const topTracks = Array.isArray(obj.topTracks)
        ? obj.topTracks.map(parseItem).filter((i): i is SpotifyItem => i !== null).slice(0, 10)
        : [];
      const albums = Array.isArray(obj.albums)
        ? obj.albums.map(parseAlbum).filter((a): a is SpotifyAlbum => a !== null).slice(0, 10)
        : [];
      return {
        type: 'artistPage',
        requestId: strOrNull(obj.requestId),
        artist,
        genres,
        topTracks,
        albums,
      };
    }
    case 'sources': {
      const items = Array.isArray(obj.items)
        ? obj.items.map(parseSourceItem).filter((s): s is SourceItem => s !== null)
        : [];
      return {
        type: 'sources',
        items,
        active: strOrNull(obj.active),
        preference:
          typeof obj.preference === 'string' && obj.preference.trim().length > 0
            ? obj.preference.trim()
            : 'auto',
      };
    }
    case 'youtubeStatus': {
      return {
        type: 'youtubeStatus',
        configured: Boolean(obj.configured),
        error: strOrNull(obj.error),
      };
    }
    case 'video': {
      const match =
        obj.match === 'track' || obj.match === 'artist' ? obj.match : null;
      return {
        type: 'video',
        status: parseVideoStatus(obj.status),
        videoId: strOrNull(obj.videoId),
        title: strOrNull(obj.title),
        channel: strOrNull(obj.channel),
        artist: strOrNull(obj.artist),
        track: strOrNull(obj.track),
        embedUrl: strOrNull(obj.embedUrl),
        match,
      };
    }
    case 'volume': {
      const rawVal = numOrNull(obj.value);
      return {
        type: 'volume',
        value: rawVal !== null ? Math.min(100, Math.max(0, Math.round(rawVal))) : null,
        muted: Boolean(obj.muted),
        available: Boolean(obj.available),
        app: strOrNull(obj.app),
      };
    }
    case 'spotifyDone': {
      return {
        type: 'spotifyDone',
        action: strOrNull(obj.action),
        requestId: strOrNull(obj.requestId),
      };
    }
    case 'error': {
      return {
        type: 'error',
        message: typeof obj.message === 'string' && obj.message ? obj.message : 'Une erreur est survenue.',
        code: strOrNull(obj.code),
        action: strOrNull(obj.action) ?? strOrNull(obj.requestAction),
        requestId: strOrNull(obj.requestId),
      };
    }
    default:
      return null;
  }
}

export class EngineClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private destroyed = false;
  private status: ConnectionState = 'disconnected';
  private handlers: EngineClientHandlers;

  constructor(handlers: EngineClientHandlers) {
    this.handlers = handlers;
  }

  public start(): void {
    this.destroyed = false;
    this.connect();
  }

  public stop(): void {
    this.destroyed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // Silent close
      }
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  public getStatus(): ConnectionState {
    return this.status;
  }

  public send(message: EngineOutgoingMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    try {
      this.ws.send(JSON.stringify(message));
      return true;
    } catch {
      return false;
    }
  }

  private setStatus(next: ConnectionState): void {
    if (this.status !== next) {
      this.status = next;
      this.handlers.onStatusChange(next);
    }
  }

  private connect(): void {
    if (this.destroyed) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.setStatus('connecting');

    let socket: WebSocket;
    try {
      socket = new WebSocket(ENGINE_WS_URL);
    } catch {
      this.setStatus('disconnected');
      this.scheduleReconnect();
      return;
    }

    this.ws = socket;

    socket.onopen = () => {
      if (this.destroyed) return;
      this.setStatus('connected');
    };

    socket.onmessage = (event) => {
      if (this.destroyed) return;
      if (typeof event.data !== 'string') return;
      let settingsMigrated = false;
      try {
        const raw = asObj(JSON.parse(event.data));
        if (raw && raw.type === 'settings') {
          settingsMigrated = normalizeSettingsWithMigration(raw.settings).migrated;
        }
      } catch {
        return;
      }
      const msg = parseIncomingMessage(event.data);
      if (msg) {
        this.handlers.onMessage(msg, settingsMigrated ? { settingsMigrated: true } : undefined);
      }
    };

    socket.onerror = () => {
      // Silently handled by onclose reconnect
    };

    socket.onclose = () => {
      if (this.ws === socket) {
        this.ws = null;
      }
      if (this.destroyed) return;
      this.setStatus('disconnected');
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (this.destroyed || this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, RECONNECT_DELAY_MS);
  }
}
