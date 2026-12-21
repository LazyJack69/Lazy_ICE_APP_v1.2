import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { EngineClient, type EngineMessageMeta } from './EngineClient';
import { MockEngine } from './MockEngine';
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  loadSettings,
  needsSettingsMigration,
  normalizeSettings,
  saveSettings,
} from './settingsStorage';
import type {
  ArtistPageMessage,
  BeatSnapshot,
  CommandAction,
  ConnectionState,
  EngineIncomingMessage,
  EngineMode,
  EngineOutgoingMessage,
  LyricsResultsMessage,
  LyricsState,
  PlaybackSnapshot,
  RepeatMode,
  Settings,
  SourcesState,
  SpotifyArtistAlbumsState,
  SpotifyAuthState,
  SpotifyDevice,
  SpotifyItem,
  SpotifyPlaybackState,
  SpotifyPlaylist,
  SpotifyQueueState,
  SpotifySearchResultsMessage,
  SpotifyTracksMessage,
  ToastItem,
  TrackInfo,
  VideoState,
  VolumeState,
  YoutubeStatusState,
} from './types';
import {
  LIKED_TRACKS_URI,
  canonicalContextUri,
  isLikedTracksUri,
  isSameContextUri,
} from '../utils/format';

export type EngineStatusDisplay = {
  kind: 'connected' | 'disconnected' | 'demo';
  label: string;
};

type EngineContextValue = {
  track: TrackInfo | null;
  history: TrackInfo[];
  trackChangeSeq: number;
  palette: string[];
  playing: boolean;
  playbackRef: React.MutableRefObject<PlaybackSnapshot>;
  beatRef: React.MutableRefObject<BeatSnapshot>;
  lyrics: LyricsState;
  settings: Settings;
  engineMode: EngineMode;
  activeSource: 'real' | 'demo';
  wsStatus: ConnectionState;
  statusDisplay: EngineStatusDisplay;
  // Spotify Premium state
  spotifyAuth: SpotifyAuthState;
  spotifyErrorEvent: { message: string; code: string | null; seq: number } | null;
  playback: SpotifyPlaybackState;
  queue: SpotifyQueueState;
  artistAlbums: SpotifyArtistAlbumsState | null;
  playlists: SpotifyPlaylist[];
  playlistsLoading: boolean;
  playlistsError: boolean;
  searchResults: SpotifySearchResultsMessage | null;
  searchLoading: boolean;
  trackList: SpotifyTracksMessage | null;
  trackListLoading: boolean;
  contextTracks: SpotifyTracksMessage | null;
  contextTracksLoading: boolean;
  recentItems: SpotifyItem[];
  recentLoading: boolean;
  recentError: { code: string | null; message: string } | null;
  artistPage: ArtistPageMessage | null;
  artistPageId: string | null;
  artistPageLoading: boolean;
  artistPageError: boolean;
  sources: SourcesState;
  youtubeStatus: YoutubeStatusState;
  youtubeSaving: boolean;
  video: VideoState;
  lyricsResults: LyricsResultsMessage | null;
  lyricsSearchLoading: boolean;
  lyricsSearchError: 'network' | 'generic' | null;
  devices: SpotifyDevice[];
  devicesLoading: boolean;
  transferringDeviceId: string | null;
  volume: number;
  volumeState: VolumeState;
  toasts: ToastItem[];
  // Actions
  setEngineMode: (mode: EngineMode) => void;
  sendCommand: (action: CommandAction) => void;
  updateSettings: (updater: Settings | ((prev: Settings) => Settings)) => void;
  spotifyLogin: (clientId?: string) => void;
  spotifyLogout: () => void;
  spotifyStatus: () => void;
  searchSpotify: (query: string) => void;
  clearSearch: () => void;
  loadPlaylists: () => void;
  loadTracks: (uri: string, offset?: number) => void;
  clearTrackList: () => void;
  loadContextTracks: (uri: string, offset?: number) => void;
  clearContextTracks: () => void;
  loadArtist: (artistId: string) => void;
  clearArtistPage: () => void;
  refreshQueue: () => void;
  loadRecent: () => void;
  loadArtistAlbums: (artistId: string) => void;
  playUri: (uri: string, contextUri?: string, shuffle?: boolean) => void;
  addToQueue: (uri: string) => void;
  seekTo: (positionMs: number) => void;
  setShuffle: (value: boolean) => void;
  setRepeat: (value: RepeatMode) => void;
  toggleLike: (uri?: string) => void;
  setVolume: (value: number) => void;
  setVolumeMuted: (muted: boolean) => void;
  youtubeSetKey: (key: string) => void;
  youtubeClearKey: () => void;
  youtubeRequestStatus: () => void;
  setLyricsOffset: (offsetMs: number) => void;
  searchLyricsVersions: (query?: string) => void;
  clearLyricsResults: () => void;
  pickLyricsVersion: (id: number) => void;
  resetLyricsVersion: () => void;
  loadDevices: () => void;
  transferDevice: (deviceId: string) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  setMockSpotifyConnected: (connected: boolean) => void;
  simulateMockError: () => void;
};

const MAX_HISTORY_LENGTH = 20;
const TOAST_DURATION_MS = 4000;
const SPOTIFY_REQUEST_THROTTLE_MS = 2000;

const DEFAULT_PALETTE = ['#7FD3FF', '#4FA8E8', '#B3EAFF'];

const DEFAULT_SPOTIFY_AUTH: SpotifyAuthState = {
  connected: false,
  user: null,
  userImage: null,
  premium: null,
  configured: false,
  builtInApp: false,
  redirectUri: null,
  error: null,
};

const DEFAULT_PLAYBACK: SpotifyPlaybackState = {
  shuffle: false,
  repeat: 'off',
  liked: false,
  uri: null,
  contextUri: null,
};

const DEFAULT_QUEUE: SpotifyQueueState = {
  items: [],
  current: null,
};

const DEFAULT_SOURCES: SourcesState = {
  items: [],
  active: null,
  preference: 'auto',
};

const DEFAULT_YOUTUBE_STATUS: YoutubeStatusState = {
  configured: false,
  builtIn: false,
  error: null,
};

const DEFAULT_VIDEO: VideoState = {
  status: 'off',
  videoId: null,
  title: null,
  channel: null,
  artist: null,
  track: null,
  embedUrl: null,
  match: null,
};

const DEFAULT_VOLUME_STATE: VolumeState = {
  value: null,
  muted: false,
  available: false,
  app: null,
};

const DEFAULT_LYRICS: LyricsState = {
  synced: true,
  instrumental: false,
  offsetMs: 0,
  lrclibId: null,
  custom: false,
  lines: [],
};

function isSameTrack(a: TrackInfo | null | undefined, b: TrackInfo): boolean {
  if (!a) return false;
  return a.title === b.title && a.artist === b.artist && a.album === b.album;
}

let reqSeq = 0;
function nextRequestId(prefix: string): string {
  reqSeq += 1;
  return `${prefix}-${Date.now()}-${reqSeq}`;
}

let artistReqSeq = 0;
function nextArtistRequestId(): string {
  artistReqSeq += 1;
  return `a${artistReqSeq}`;
}

let lyricsReqSeq = 0;
function nextLyricsRequestId(): string {
  lyricsReqSeq += 1;
  return `l${lyricsReqSeq}`;
}

let deviceReqSeq = 0;
function nextDeviceRequestId(): string {
  deviceReqSeq += 1;
  return `d${deviceReqSeq}`;
}

const EngineContext = createContext<EngineContextValue | null>(null);

export const EngineProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [track, setTrack] = useState<TrackInfo | null>(null);
  const [history, setHistory] = useState<TrackInfo[]>([]);
  const [trackChangeSeq, setTrackChangeSeq] = useState<number>(0);
  const [palette, setPalette] = useState<string[]>(DEFAULT_PALETTE);
  const [playing, setPlaying] = useState<boolean>(false);
  const [lyrics, setLyrics] = useState<LyricsState>(DEFAULT_LYRICS);
  const [settings, setSettings] = useState<Settings>(() => loadSettings());

  // Spotify Premium states
  const [spotifyAuth, setSpotifyAuth] = useState<SpotifyAuthState>(DEFAULT_SPOTIFY_AUTH);
  const [spotifyErrorEvent, setSpotifyErrorEvent] = useState<{
    message: string;
    code: string | null;
    seq: number;
  } | null>(null);
  const [playback, setPlayback] = useState<SpotifyPlaybackState>(DEFAULT_PLAYBACK);
  const [queue, setQueue] = useState<SpotifyQueueState>(DEFAULT_QUEUE);
  const [artistAlbums, setArtistAlbums] = useState<SpotifyArtistAlbumsState | null>(null);
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [playlistsLoading, setPlaylistsLoading] = useState<boolean>(false);
  const [playlistsError, setPlaylistsError] = useState<boolean>(false);
  const [searchResults, setSearchResults] = useState<SpotifySearchResultsMessage | null>(null);
  const [searchLoading, setSearchLoading] = useState<boolean>(false);
  const [trackList, setTrackList] = useState<SpotifyTracksMessage | null>(null);
  const [trackListLoading, setTrackListLoading] = useState<boolean>(false);
  const [contextTracks, setContextTracks] = useState<SpotifyTracksMessage | null>(null);
  const [contextTracksLoading, setContextTracksLoading] = useState<boolean>(false);
  const [recentItems, setRecentItems] = useState<SpotifyItem[]>([]);
  const [recentLoading, setRecentLoading] = useState<boolean>(false);
  const [recentError, setRecentError] = useState<{ code: string | null; message: string } | null>(null);
  const [artistPage, setArtistPage] = useState<ArtistPageMessage | null>(null);
  const [artistPageId, setArtistPageId] = useState<string | null>(null);
  const [artistPageLoading, setArtistPageLoading] = useState<boolean>(false);
  const [artistPageError, setArtistPageError] = useState<boolean>(false);
  const [sources, setSources] = useState<SourcesState>(DEFAULT_SOURCES);
  const [youtubeStatus, setYoutubeStatus] = useState<YoutubeStatusState>(DEFAULT_YOUTUBE_STATUS);
  const [youtubeSaving, setYoutubeSaving] = useState<boolean>(false);
  const [video, setVideo] = useState<VideoState>(DEFAULT_VIDEO);
  const [lyricsResults, setLyricsResults] = useState<LyricsResultsMessage | null>(null);
  const [lyricsSearchLoading, setLyricsSearchLoading] = useState<boolean>(false);
  const [lyricsSearchError, setLyricsSearchError] = useState<'network' | 'generic' | null>(null);
  const [devices, setDevices] = useState<SpotifyDevice[]>([]);
  const [devicesLoading, setDevicesLoading] = useState<boolean>(false);
  const [transferringDeviceId, setTransferringDeviceId] = useState<string | null>(null);
  const [volume, setVolumeState] = useState<number>(72);
  const [volumeState, setVolumeObjState] = useState<VolumeState>(DEFAULT_VOLUME_STATE);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [engineMode, setEngineModeState] = useState<EngineMode>('auto');
  const [wsStatus, setWsStatus] = useState<ConnectionState>('connecting');
  const [autoFallbackToDemo, setAutoFallbackToDemo] = useState<boolean>(false);

  // Track active requestIds to ignore stale responses
  const activeSearchReqIdRef = useRef<string | null>(null);
  const activePlaylistsReqIdRef = useRef<string | null>(null);
  const activeTracksReqIdRef = useRef<string | null>(null);
  const activeTracksAppendRef = useRef<boolean>(false);
  const activeContextTracksReqIdRef = useRef<string | null>(null);
  const activeContextTracksAppendRef = useRef<boolean>(false);
  const activeRecentReqIdRef = useRef<string | null>(null);
  const activeArtistReqIdRef = useRef<string | null>(null);
  const activeLyricsSearchReqIdRef = useRef<string | null>(null);
  const activeDevicesReqIdRef = useRef<string | null>(null);
  const activeTransferReqIdRef = useRef<string | null>(null);
  const activeLoginReqIdRef = useRef<string | null>(null);
  const spotifyErrorSeqRef = useRef<number>(0);
  const lastSpotifyReqAtRef = useRef<Map<string, number>>(new Map());
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  // High-frequency refs (60Hz beat + continuous position extrapolation)
  const playbackRef = useRef<PlaybackSnapshot>({
    playing: false,
    positionMs: 0,
    receivedAt: performance.now(),
  });
  const prevTrackRef = useRef<TrackInfo | null>(null);
  const trackDurationRef = useRef<number>(0);
  const trackJustChangedRef = useRef<boolean>(false);

  const beatRef = useRef<BeatSnapshot>({
    energy: 0,
    bass: 0,
    onset: false,
    lastReceivedAt: 0,
    onsetCounter: 0,
  });

  const realClientRef = useRef<EngineClient | null>(null);
  const mockEngineRef = useRef<MockEngine | null>(null);
  const hasMigratedEngineSettingsRef = useRef<boolean>(false);

  const activeSource: 'real' | 'demo' = useMemo(() => {
    if (engineMode === 'demo') return 'demo';
    if (engineMode === 'real') return 'real';
    return wsStatus === 'connected' ? 'real' : autoFallbackToDemo ? 'demo' : 'real';
  }, [engineMode, wsStatus, autoFallbackToDemo]);

  const activeSourceRef = useRef<'real' | 'demo'>(activeSource);
  activeSourceRef.current = activeSource;

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = nextRequestId('toast');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    const timer = window.setTimeout(() => {
      toastTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, TOAST_DURATION_MS);
    toastTimersRef.current.set(id, timer);
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
    };
  }, []);

  const sendMessage = useCallback((msg: EngineOutgoingMessage) => {
    if (activeSourceRef.current === 'real') {
      realClientRef.current?.send(msg);
    } else {
      mockEngineRef.current?.handleMessage(msg);
    }
  }, []);

  const handleIncomingMessage = useCallback(
    (source: 'real' | 'demo', msg: EngineIncomingMessage, meta?: EngineMessageMeta) => {
      if (source !== activeSourceRef.current) {
        return;
      }

      switch (msg.type) {
        case 'track': {
          const nextTrack: TrackInfo = {
            title: msg.title,
            artist: msg.artist,
            album: msg.album,
            cover: msg.cover,
            durationMs: msg.durationMs,
            source: msg.source,
          };
          const sameSong = isSameTrack(prevTrackRef.current, nextTrack);
          prevTrackRef.current = nextTrack;
          trackDurationRef.current = nextTrack.durationMs;
          setTrack(nextTrack);
          if (!sameSong) {
            trackJustChangedRef.current = true;
            setTrackChangeSeq((s) => s + 1);
          }
          setHistory((prev) => {
            if (isSameTrack(prev[0], nextTrack)) {
              if (prev[0].cover === nextTrack.cover) {
                return prev;
              }
              return [{ ...prev[0], cover: nextTrack.cover }, ...prev.slice(1)];
            }
            return [nextTrack, ...prev].slice(0, MAX_HISTORY_LENGTH);
          });
          break;
        }
        case 'state': {
          const now = performance.now();
          const prev = playbackRef.current;
          const duration = trackDurationRef.current;
          const trackChanged = trackJustChangedRef.current;
          trackJustChangedRef.current = false;

          if (msg.playing && prev.playing && !trackChanged) {
            const currentPos = getInterpolatedPositionMs(prev, duration);
            const diff = msg.positionMs - currentPos;
            if (Math.abs(diff) < 1500) {
              playbackRef.current = {
                playing: true,
                positionMs: currentPos,
                receivedAt: now,
                correctionMs: diff,
                correctionStartAt: now,
                correctionDurationMs: 800,
              };
            } else {
              playbackRef.current = {
                playing: msg.playing,
                positionMs: msg.positionMs,
                receivedAt: now,
                correctionMs: 0,
              };
            }
          } else {
            playbackRef.current = {
              playing: msg.playing,
              positionMs: msg.positionMs,
              receivedAt: now,
              correctionMs: 0,
            };
          }
          setPlaying(msg.playing);
          break;
        }
        case 'palette': {
          setPalette(msg.colors.length > 0 ? msg.colors : DEFAULT_PALETTE);
          break;
        }
        case 'beat': {
          const prev = beatRef.current;
          beatRef.current = {
            energy: msg.energy,
            bass: msg.bass,
            onset: msg.onset,
            lastReceivedAt: performance.now(),
            onsetCounter: msg.onset ? prev.onsetCounter + 1 : prev.onsetCounter,
          };
          break;
        }
        case 'lyrics': {
          setLyrics({
            synced: msg.synced,
            instrumental: msg.instrumental,
            offsetMs: msg.offsetMs,
            lrclibId: msg.lrclibId,
            custom: msg.custom,
            lines: msg.lines,
          });
          break;
        }
        case 'lyricsResults': {
          if (
            msg.requestId &&
            activeLyricsSearchReqIdRef.current &&
            msg.requestId !== activeLyricsSearchReqIdRef.current
          ) {
            return;
          }
          setLyricsResults(msg);
          setLyricsSearchLoading(false);
          setLyricsSearchError(null);
          break;
        }
        case 'idle': {
          setTrack(null);
          setPlaying(false);
          setLyrics(DEFAULT_LYRICS);
          activeLyricsSearchReqIdRef.current = null;
          setLyricsResults(null);
          setLyricsSearchLoading(false);
          setLyricsSearchError(null);
          prevTrackRef.current = null;
          trackDurationRef.current = 0;
          trackJustChangedRef.current = false;
          playbackRef.current = {
            playing: false,
            positionMs: 0,
            receivedAt: performance.now(),
            correctionMs: 0,
          };
          beatRef.current = {
            energy: 0,
            bass: 0,
            onset: false,
            lastReceivedAt: 0,
            onsetCounter: beatRef.current.onsetCounter,
          };
          break;
        }
        case 'settings': {
          const migrated = Boolean(meta?.settingsMigrated) || needsSettingsMigration(msg.settings);
          const normalized = normalizeSettings(msg.settings);
          setSettings(normalized);
          saveSettings(normalized);
          window.lazyIce?.settingsChanged?.(normalized);
          if (migrated && source === 'real' && !hasMigratedEngineSettingsRef.current) {
            hasMigratedEngineSettingsRef.current = true;
            realClientRef.current?.send({ type: 'settings', settings: normalized });
          } else if (migrated && source === 'demo') {
            mockEngineRef.current?.updateSettings(normalized);
          }
          break;
        }
        case 'spotifyAuth': {
          setSpotifyAuth({
            connected: msg.connected,
            user: msg.user,
            userImage: msg.userImage,
            premium: msg.premium,
            configured: msg.configured,
            builtInApp: Boolean(msg.builtInApp),
            redirectUri: msg.redirectUri,
            error: msg.error,
          });
          if (msg.connected) {
            activeLoginReqIdRef.current = null;
            setSpotifyErrorEvent(null);
          } else if (msg.error) {
            activeLoginReqIdRef.current = null;
            spotifyErrorSeqRef.current += 1;
            setSpotifyErrorEvent({
              message: msg.error,
              code: null,
              seq: spotifyErrorSeqRef.current,
            });
          }
          if (!msg.connected) {
            activePlaylistsReqIdRef.current = null;
            setPlaylists([]);
            setPlaylistsLoading(false);
            setPlaylistsError(false);
            setSearchResults(null);
            setTrackList(null);
            activeContextTracksReqIdRef.current = null;
            activeContextTracksAppendRef.current = false;
            setContextTracks(null);
            setContextTracksLoading(false);
            activeRecentReqIdRef.current = null;
            setRecentItems([]);
            setRecentLoading(false);
            setRecentError(null);
            activeArtistReqIdRef.current = null;
            setArtistPage(null);
            setArtistPageId(null);
            setArtistPageLoading(false);
            setArtistPageError(false);
            activeDevicesReqIdRef.current = null;
            activeTransferReqIdRef.current = null;
            setDevices([]);
            setDevicesLoading(false);
            setTransferringDeviceId(null);
            lastSpotifyReqAtRef.current.clear();
          }
          break;
        }
        case 'playback': {
          setPlayback({
            shuffle: msg.shuffle,
            repeat: msg.repeat,
            liked: msg.liked,
            uri: msg.uri,
            contextUri: msg.contextUri,
          });
          break;
        }
        case 'queue': {
          setQueue({
            items: msg.items,
            current: msg.current,
          });
          break;
        }
        case 'artistAlbums': {
          setArtistAlbums(
            msg.albums.length > 0
              ? {
                  artist: msg.artist,
                  artistId: msg.artistId,
                  albums: msg.albums,
                }
              : null
          );
          break;
        }
        case 'searchResults': {
          if (
            msg.requestId &&
            activeSearchReqIdRef.current &&
            msg.requestId !== activeSearchReqIdRef.current
          ) {
            return;
          }
          setSearchResults(msg);
          setSearchLoading(false);
          break;
        }
        case 'playlists': {
          if (
            msg.requestId &&
            activePlaylistsReqIdRef.current &&
            msg.requestId !== activePlaylistsReqIdRef.current
          ) {
            return;
          }
          setPlaylists(msg.items);
          setPlaylistsLoading(false);
          setPlaylistsError(false);
          break;
        }
        case 'tracks': {
          if (msg.requestId && msg.requestId === activeContextTracksReqIdRef.current) {
            const append = activeContextTracksAppendRef.current && msg.offset > 0;
            setContextTracks((prev) => {
              if (append && prev && isSameContextUri(prev.uri, msg.uri)) {
                const combined = [...prev.items, ...msg.items].slice(0, 200);
                return {
                  ...msg,
                  items: combined,
                  hasMore: msg.hasMore && combined.length < 200,
                };
              }
              const capped = msg.items.slice(0, 200);
              return {
                ...msg,
                items: capped,
                hasMore: msg.hasMore && capped.length < 200,
              };
            });
            setContextTracksLoading(false);
            break;
          }
          if (
            msg.requestId &&
            activeTracksReqIdRef.current &&
            msg.requestId !== activeTracksReqIdRef.current
          ) {
            return;
          }
          const append = activeTracksAppendRef.current && msg.offset > 0;
          setTrackList((prev) => {
            if (append && prev && isSameContextUri(prev.uri, msg.uri)) {
              return {
                ...msg,
                items: [...prev.items, ...msg.items],
              };
            }
            return msg;
          });
          setTrackListLoading(false);
          break;
        }
        case 'recent': {
          if (
            msg.requestId &&
            activeRecentReqIdRef.current &&
            msg.requestId !== activeRecentReqIdRef.current
          ) {
            return;
          }
          setRecentItems(msg.items.slice(0, 30));
          setRecentLoading(false);
          setRecentError(null);
          break;
        }
        case 'artistPage': {
          if (
            msg.requestId &&
            activeArtistReqIdRef.current &&
            msg.requestId !== activeArtistReqIdRef.current
          ) {
            return;
          }
          setArtistPage(msg);
          setArtistPageLoading(false);
          setArtistPageError(false);
          break;
        }
        case 'sources': {
          setSources({
            items: msg.items,
            active: msg.active,
            preference: msg.preference,
          });
          break;
        }
        case 'youtubeStatus': {
          setYoutubeStatus({
            configured: msg.configured,
            builtIn: Boolean(msg.builtIn),
            error: msg.error,
          });
          setYoutubeSaving(false);
          break;
        }
        case 'video': {
          setVideo({
            status: msg.status,
            videoId: msg.videoId,
            title: msg.title,
            channel: msg.channel,
            artist: msg.artist,
            track: msg.track,
            embedUrl: msg.embedUrl,
            match: msg.match ?? null,
          });
          break;
        }
        case 'volume': {
          const clamped =
            typeof msg.value === 'number' && !Number.isNaN(msg.value)
              ? Math.min(100, Math.max(0, Math.round(msg.value)))
              : null;
          setVolumeObjState({
            value: clamped,
            muted: Boolean(msg.muted),
            available: Boolean(msg.available),
            app: msg.app ?? null,
          });
          if (clamped !== null) {
            setVolumeState(clamped);
          }
          break;
        }
        case 'devices': {
          if (
            msg.requestId &&
            activeDevicesReqIdRef.current &&
            msg.requestId !== activeDevicesReqIdRef.current
          ) {
            return;
          }
          setDevices(msg.items);
          setDevicesLoading(false);
          setTransferringDeviceId(null);
          break;
        }
        case 'spotifyDone': {
          if (msg.action === 'addToQueue') {
            pushToast({
              kind: 'success',
              message: 'Ajouté à la file',
            });
          } else if (msg.action === 'transfer') {
            activeTransferReqIdRef.current = null;
            setTransferringDeviceId(null);
            const requestId = nextDeviceRequestId();
            activeDevicesReqIdRef.current = requestId;
            lastSpotifyReqAtRef.current.set('getDevices', performance.now());
            sendMessage({ type: 'getDevices', requestId });
          }
          break;
        }
        case 'error': {
          const hint =
            msg.code === 'no_device' ? 'Ouvre l’app Spotify sur ton PC' : undefined;
          pushToast({
            kind: 'error',
            message: msg.message,
            hint,
          });
          if (msg.requestId && msg.requestId === activeSearchReqIdRef.current) {
            setSearchLoading(false);
          }
          if (msg.requestId && msg.requestId === activePlaylistsReqIdRef.current) {
            setPlaylistsLoading(false);
            setPlaylistsError(true);
          }
          if (msg.requestId && msg.requestId === activeTracksReqIdRef.current) {
            setTrackListLoading(false);
          }
          if (msg.requestId && msg.requestId === activeContextTracksReqIdRef.current) {
            setContextTracksLoading(false);
          }
          if (
            (msg.requestId && msg.requestId === activeRecentReqIdRef.current) ||
            msg.action === 'getRecent'
          ) {
            setRecentLoading(false);
            setRecentError({ code: msg.code ?? null, message: msg.message });
          }
          if (msg.requestId && msg.requestId === activeArtistReqIdRef.current) {
            setArtistPageLoading(false);
            setArtistPageError(true);
          }
          if (msg.requestId && msg.requestId === activeLyricsSearchReqIdRef.current) {
            setLyricsSearchLoading(false);
            setLyricsSearchError(msg.code === 'network' ? 'network' : 'generic');
          }
          if (msg.requestId && msg.requestId === activeDevicesReqIdRef.current) {
            setDevicesLoading(false);
          }
          if (
            msg.action === 'transfer' ||
            (msg.requestId && msg.requestId === activeTransferReqIdRef.current)
          ) {
            activeTransferReqIdRef.current = null;
            setTransferringDeviceId(null);
          }
          if (msg.action === 'setKey') {
            setYoutubeSaving(false);
          }
          if (
            msg.code === 'not_allowed' ||
            msg.action === 'login' ||
            (msg.requestId && msg.requestId === activeLoginReqIdRef.current)
          ) {
            activeLoginReqIdRef.current = null;
            spotifyErrorSeqRef.current += 1;
            setSpotifyErrorEvent({
              message: msg.message,
              code: msg.code ?? null,
              seq: spotifyErrorSeqRef.current,
            });
          }
          break;
        }
      }
    },
    [pushToast, sendMessage]
  );

  // Real WebSocket client
  useEffect(() => {
    if (engineMode === 'demo') {
      setWsStatus('disconnected');
      return;
    }

    const client = new EngineClient({
      onMessage: (msg, meta) => handleIncomingMessage('real', msg, meta),
      onStatusChange: (status) => {
        setWsStatus(status);
        if (status === 'connected') {
          setAutoFallbackToDemo(false);
        }
      },
    });

    realClientRef.current = client;
    client.start();

    return () => {
      client.stop();
      if (realClientRef.current === client) {
        realClientRef.current = null;
      }
    };
  }, [engineMode, handleIncomingMessage]);

  // 1.5s fallback timer in 'auto' mode
  useEffect(() => {
    if (engineMode !== 'auto') {
      if (engineMode === 'real') {
        setAutoFallbackToDemo(false);
      }
      return;
    }
    if (wsStatus === 'connected') {
      setAutoFallbackToDemo(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setAutoFallbackToDemo(true);
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [engineMode, wsStatus]);

  // Start/Stop MockEngine
  useEffect(() => {
    if (activeSource !== 'demo') {
      if (mockEngineRef.current) {
        mockEngineRef.current.stop();
        mockEngineRef.current = null;
      }
      return;
    }

    const mock = new MockEngine((msg) => handleIncomingMessage('demo', msg));
    mockEngineRef.current = mock;
    activeSourceRef.current = 'demo';
    mock.start();

    return () => {
      mock.stop();
      if (mockEngineRef.current === mock) {
        mockEngineRef.current = null;
      }
    };
  }, [activeSource, handleIncomingMessage]);

  // Cross-window settings sync via storage event
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SETTINGS_STORAGE_KEY && event.newValue) {
        try {
          const parsed = normalizeSettings(JSON.parse(event.newValue));
          setSettings(parsed);
        } catch {
          // Ignore malformed payload
        }
      }
    };

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setEngineMode = useCallback((mode: EngineMode) => {
    setEngineModeState(mode);
    if (mode === 'real') {
      setAutoFallbackToDemo(false);
      if (realClientRef.current?.getStatus() !== 'connected') {
        setTrack(null);
        setPlaying(false);
        setLyrics(DEFAULT_LYRICS);
        activeLyricsSearchReqIdRef.current = null;
        setLyricsResults(null);
        setLyricsSearchLoading(false);
        setLyricsSearchError(null);
        activeLoginReqIdRef.current = null;
        setSpotifyAuth(DEFAULT_SPOTIFY_AUTH);
        setSpotifyErrorEvent(null);
        setPlayback(DEFAULT_PLAYBACK);
        setQueue(DEFAULT_QUEUE);
        setArtistAlbums(null);
        setPlaylists([]);
        setTrackList(null);
        setSearchResults(null);
        activeRecentReqIdRef.current = null;
        setRecentItems([]);
        setRecentLoading(false);
        setRecentError(null);
        activeArtistReqIdRef.current = null;
        setArtistPage(null);
        setArtistPageId(null);
        setArtistPageLoading(false);
        setArtistPageError(false);
        activeDevicesReqIdRef.current = null;
        activeTransferReqIdRef.current = null;
        setDevices([]);
        setDevicesLoading(false);
        setTransferringDeviceId(null);
        setSources(DEFAULT_SOURCES);
        setYoutubeStatus(DEFAULT_YOUTUBE_STATUS);
        setYoutubeSaving(false);
        setVideo(DEFAULT_VIDEO);
        setVolumeObjState(DEFAULT_VOLUME_STATE);
        prevTrackRef.current = null;
        trackDurationRef.current = 0;
        trackJustChangedRef.current = false;
        playbackRef.current = {
          playing: false,
          positionMs: 0,
          receivedAt: performance.now(),
          correctionMs: 0,
        };
      }
    }
  }, []);

  const sendCommand = useCallback(
    (action: CommandAction) => {
      sendMessage({ type: 'command', action });
    },
    [sendMessage]
  );

  const updateSettings = useCallback(
    (updater: Settings | ((prev: Settings) => Settings)) => {
      setSettings((prev) => {
        const next = normalizeSettings(typeof updater === 'function' ? updater(prev) : updater);
        saveSettings(next);
        window.lazyIce?.settingsChanged?.(next);
        if (activeSourceRef.current === 'real') {
          realClientRef.current?.send({ type: 'settings', settings: next });
        } else {
          mockEngineRef.current?.updateSettings(next);
        }
        return next;
      });
    },
    []
  );

  const spotifyLogin = useCallback(
    (clientId?: string) => {
      const trimmed = clientId?.trim();
      const requestId = nextRequestId('login');
      activeLoginReqIdRef.current = requestId;
      setSpotifyErrorEvent(null);
      sendMessage(
        trimmed
          ? { type: 'spotify', action: 'login', clientId: trimmed, requestId }
          : { type: 'spotify', action: 'login', requestId }
      );
    },
    [sendMessage]
  );

  const spotifyLogout = useCallback(() => {
    activeLoginReqIdRef.current = null;
    setSpotifyErrorEvent(null);
    sendMessage({ type: 'spotify', action: 'logout', requestId: nextRequestId('logout') });
  }, [sendMessage]);

  const spotifyStatus = useCallback(() => {
    sendMessage({ type: 'spotify', action: 'status', requestId: nextRequestId('status') });
  }, [sendMessage]);

  const searchSpotify = useCallback(
    (query: string) => {
      const trimmed = query.trim();
      if (trimmed.length < 2) {
        activeSearchReqIdRef.current = null;
        setSearchResults(null);
        setSearchLoading(false);
        return;
      }
      const requestId = nextRequestId('search');
      activeSearchReqIdRef.current = requestId;
      setSearchLoading(true);
      sendMessage({ type: 'search', requestId, query: trimmed });
    },
    [sendMessage]
  );

  const clearSearch = useCallback(() => {
    activeSearchReqIdRef.current = null;
    setSearchResults(null);
    setSearchLoading(false);
  }, []);

  const canSendSpotifyRequest = useCallback((key: string): boolean => {
    const now = performance.now();
    const last = lastSpotifyReqAtRef.current.get(key) ?? -Infinity;
    if (now - last < SPOTIFY_REQUEST_THROTTLE_MS) {
      return false;
    }
    lastSpotifyReqAtRef.current.set(key, now);
    return true;
  }, []);

  const loadPlaylists = useCallback(() => {
    if (!canSendSpotifyRequest('getPlaylists')) return;
    const requestId = nextRequestId('playlists');
    activePlaylistsReqIdRef.current = requestId;
    setPlaylistsError(false);
    setPlaylistsLoading(true);
    sendMessage({ type: 'getPlaylists', requestId });
  }, [canSendSpotifyRequest, sendMessage]);

  const loadTracks = useCallback(
    (uri: string, offset = 0) => {
      const requestId = nextRequestId('tracks');
      activeTracksReqIdRef.current = requestId;
      activeTracksAppendRef.current = offset > 0;
      setTrackListLoading(true);
      sendMessage({ type: 'getTracks', requestId, uri, offset });
    },
    [sendMessage]
  );

  const clearTrackList = useCallback(() => {
    activeTracksReqIdRef.current = null;
    activeTracksAppendRef.current = false;
    setTrackList(null);
    setTrackListLoading(false);
  }, []);

  const loadContextTracks = useCallback(
    (uri: string, offset = 0) => {
      const cleaned = uri.trim();
      if (!cleaned || offset >= 200) return;
      const throttleKey = canonicalContextUri(cleaned) ?? cleaned;
      if (!canSendSpotifyRequest(`getContextTracks:${throttleKey}:${offset}`)) return;
      const requestId = nextRequestId('ctxtracks');
      activeContextTracksReqIdRef.current = requestId;
      activeContextTracksAppendRef.current = offset > 0;
      setContextTracksLoading(true);
      sendMessage({ type: 'getTracks', requestId, uri: cleaned, offset });
    },
    [canSendSpotifyRequest, sendMessage]
  );

  const clearContextTracks = useCallback(() => {
    activeContextTracksReqIdRef.current = null;
    activeContextTracksAppendRef.current = false;
    setContextTracks(null);
    setContextTracksLoading(false);
  }, []);

  const clearArtistPage = useCallback(() => {
    activeArtistReqIdRef.current = null;
    setArtistPage(null);
    setArtistPageId(null);
    setArtistPageLoading(false);
    setArtistPageError(false);
  }, []);

  const loadArtist = useCallback(
    (artistId: string) => {
      const cleaned = artistId.trim();
      if (!cleaned) return;
      // Clear any open album/playlist track list so the artist page shows immediately
      activeTracksReqIdRef.current = null;
      activeTracksAppendRef.current = false;
      setTrackList(null);
      setTrackListLoading(false);

      const requestId = nextArtistRequestId();
      activeArtistReqIdRef.current = requestId;
      setArtistPage(null);
      setArtistPageId(cleaned);
      setArtistPageError(false);
      setArtistPageLoading(true);
      sendMessage({ type: 'getArtist', requestId, artistId: cleaned });
    },
    [sendMessage]
  );

  const refreshQueue = useCallback(() => {
    if (!canSendSpotifyRequest('getQueue')) return;
    sendMessage({ type: 'getQueue' });
  }, [canSendSpotifyRequest, sendMessage]);

  const loadRecent = useCallback(() => {
    if (!canSendSpotifyRequest('getRecent')) return;
    const requestId = nextRequestId('rc');
    activeRecentReqIdRef.current = requestId;
    setRecentLoading(true);
    setRecentError(null);
    sendMessage({ type: 'getRecent', requestId });
  }, [canSendSpotifyRequest, sendMessage]);

  const loadArtistAlbums = useCallback(
    (artistId: string) => {
      const cleaned = artistId.trim();
      if (!cleaned) return;
      if (!canSendSpotifyRequest(`getArtistAlbums:${cleaned}`)) return;
      sendMessage({ type: 'getArtistAlbums', artistId: cleaned });
    },
    [canSendSpotifyRequest, sendMessage]
  );

  const playUri = useCallback(
    (uri: string, contextUri?: string, shuffle?: boolean) => {
      const requestId = nextRequestId('playUri');
      const msg: Extract<EngineOutgoingMessage, { type: 'command'; action: 'playUri' }> = {
        type: 'command',
        action: 'playUri',
        uri,
        requestId,
      };
      if (contextUri) {
        msg.contextUri = isLikedTracksUri(contextUri) ? LIKED_TRACKS_URI : contextUri;
      }
      if (shuffle === true) {
        msg.shuffle = true;
      }
      sendMessage(msg);
    },
    [sendMessage]
  );

  const addToQueue = useCallback(
    (uri: string) => {
      const requestId = nextRequestId('queue');
      sendMessage({ type: 'command', action: 'addToQueue', uri, requestId });
    },
    [sendMessage]
  );

  const seekTo = useCallback(
    (positionMs: number) => {
      const safePos = Math.max(0, Math.round(positionMs));
      // Optimistic extrapolation update (works even WITHOUT Spotify connected)
      playbackRef.current = {
        playing: playbackRef.current.playing,
        positionMs: safePos,
        receivedAt: performance.now(),
        correctionMs: 0,
      };
      sendMessage({
        type: 'command',
        action: 'seek',
        positionMs: safePos,
        requestId: nextRequestId('seek'),
      });
    },
    [sendMessage]
  );

  const setShuffle = useCallback(
    (value: boolean) => {
      setPlayback((prev) => ({ ...prev, shuffle: value }));
      sendMessage({
        type: 'command',
        action: 'shuffle',
        value,
        requestId: nextRequestId('shuffle'),
      });
    },
    [sendMessage]
  );

  const setRepeat = useCallback(
    (value: RepeatMode) => {
      setPlayback((prev) => ({ ...prev, repeat: value }));
      sendMessage({
        type: 'command',
        action: 'repeat',
        value,
        requestId: nextRequestId('repeat'),
      });
    },
    [sendMessage]
  );

  const toggleLike = useCallback(
    (uri?: string) => {
      setPlayback((prev) => {
        const nextVal = !prev.liked;
        const targetUri = uri ?? prev.uri ?? undefined;
        sendMessage(
          targetUri
            ? {
                type: 'command',
                action: 'like',
                value: nextVal,
                uri: targetUri,
                requestId: nextRequestId('like'),
              }
            : {
                type: 'command',
                action: 'like',
                value: nextVal,
                requestId: nextRequestId('like'),
              }
        );
        return { ...prev, liked: nextVal };
      });
    },
    [sendMessage]
  );

  const setVolume = useCallback(
    (value: number) => {
      const clamped = Math.min(100, Math.max(0, Math.round(value)));
      setVolumeState(clamped);
      setVolumeObjState((prev) => ({
        ...prev,
        value: clamped,
      }));
      sendMessage({
        type: 'command',
        action: 'volume',
        value: clamped,
        requestId: nextRequestId('volume'),
      });
    },
    [sendMessage]
  );

  const setVolumeMuted = useCallback(
    (muted: boolean) => {
      setVolumeObjState((prev) => ({
        ...prev,
        muted,
      }));
      sendMessage({
        type: 'command',
        action: 'volume',
        muted,
        requestId: nextRequestId('volume'),
      });
    },
    [sendMessage]
  );

  const youtubeSetKey = useCallback(
    (key: string) => {
      const trimmed = key.trim();
      if (!trimmed) return;
      setYoutubeSaving(true);
      sendMessage({ type: 'youtube', action: 'setKey', key: trimmed });
    },
    [sendMessage]
  );

  const youtubeClearKey = useCallback(() => {
    setYoutubeSaving(false);
    sendMessage({ type: 'youtube', action: 'clearKey' });
  }, [sendMessage]);

  const youtubeRequestStatus = useCallback(() => {
    sendMessage({ type: 'youtube', action: 'status' });
  }, [sendMessage]);

  const setLyricsOffset = useCallback(
    (offsetMs: number) => {
      const clamped = Math.min(15000, Math.max(-15000, Math.round(offsetMs)));
      sendMessage({ type: 'lyrics', action: 'offset', offsetMs: clamped });
    },
    [sendMessage]
  );

  const searchLyricsVersions = useCallback(
    (query?: string) => {
      const requestId = nextLyricsRequestId();
      activeLyricsSearchReqIdRef.current = requestId;
      setLyricsSearchLoading(true);
      setLyricsSearchError(null);
      const trimmed = query?.trim();
      sendMessage(
        trimmed
          ? { type: 'lyrics', action: 'search', requestId, query: trimmed }
          : { type: 'lyrics', action: 'search', requestId }
      );
    },
    [sendMessage]
  );

  const clearLyricsResults = useCallback(() => {
    activeLyricsSearchReqIdRef.current = null;
    setLyricsResults(null);
    setLyricsSearchLoading(false);
    setLyricsSearchError(null);
  }, []);

  const pickLyricsVersion = useCallback(
    (id: number) => {
      sendMessage({ type: 'lyrics', action: 'pick', id: Math.round(id) });
    },
    [sendMessage]
  );

  const resetLyricsVersion = useCallback(() => {
    sendMessage({ type: 'lyrics', action: 'reset' });
  }, [sendMessage]);

  const loadDevices = useCallback(() => {
    if (!canSendSpotifyRequest('getDevices')) return;
    const requestId = nextDeviceRequestId();
    activeDevicesReqIdRef.current = requestId;
    setDevicesLoading(true);
    sendMessage({ type: 'getDevices', requestId });
  }, [canSendSpotifyRequest, sendMessage]);

  const transferDevice = useCallback(
    (deviceId: string) => {
      const requestId = nextRequestId('transfer');
      activeTransferReqIdRef.current = requestId;
      setTransferringDeviceId(deviceId);
      sendMessage({ type: 'command', action: 'transfer', deviceId, requestId });
    },
    [sendMessage]
  );

  const setMockSpotifyConnected = useCallback((connected: boolean) => {
    mockEngineRef.current?.setSpotifyConnected(connected);
  }, []);

  const simulateMockError = useCallback(() => {
    if (activeSourceRef.current === 'demo' && mockEngineRef.current) {
      mockEngineRef.current.simulateError();
    } else {
      pushToast({
        kind: 'error',
        message: 'Aucun appareil Spotify actif détecté.',
        hint: 'Ouvre l’app Spotify sur ton PC',
      });
    }
  }, [pushToast]);

  const statusDisplay: EngineStatusDisplay = useMemo(() => {
    if (wsStatus === 'connected' && engineMode !== 'demo') {
      return { kind: 'connected', label: 'Moteur connecté' };
    }
    if (activeSource === 'demo') {
      return { kind: 'demo', label: 'Mode démo' };
    }
    return { kind: 'disconnected', label: 'Moteur introuvable' };
  }, [wsStatus, engineMode, activeSource]);

  const value = useMemo<EngineContextValue>(
    () => ({
      track,
      history,
      trackChangeSeq,
      palette,
      playing,
      playbackRef,
      beatRef,
      lyrics,
      settings: settings ?? DEFAULT_SETTINGS,
      engineMode,
      activeSource,
      wsStatus,
      statusDisplay,
      spotifyAuth,
      spotifyErrorEvent,
      playback,
      queue,
      artistAlbums,
      playlists,
      playlistsLoading,
      playlistsError,
      searchResults,
      searchLoading,
      trackList,
      trackListLoading,
      contextTracks,
      contextTracksLoading,
      recentItems,
      recentLoading,
      recentError,
      artistPage,
      artistPageId,
      artistPageLoading,
      artistPageError,
      sources,
      youtubeStatus,
      youtubeSaving,
      video,
      lyricsResults,
      lyricsSearchLoading,
      lyricsSearchError,
      devices,
      devicesLoading,
      transferringDeviceId,
      volume,
      volumeState,
      toasts,
      setEngineMode,
      sendCommand,
      updateSettings,
      spotifyLogin,
      spotifyLogout,
      spotifyStatus,
      searchSpotify,
      clearSearch,
      loadPlaylists,
      loadTracks,
      clearTrackList,
      loadContextTracks,
      clearContextTracks,
      loadArtist,
      clearArtistPage,
      refreshQueue,
      loadRecent,
      loadArtistAlbums,
      playUri,
      addToQueue,
      seekTo,
      setShuffle,
      setRepeat,
      toggleLike,
      setVolume,
      setVolumeMuted,
      youtubeSetKey,
      youtubeClearKey,
      youtubeRequestStatus,
      setLyricsOffset,
      searchLyricsVersions,
      clearLyricsResults,
      pickLyricsVersion,
      resetLyricsVersion,
      loadDevices,
      transferDevice,
      pushToast,
      dismissToast,
      setMockSpotifyConnected,
      simulateMockError,
    }),
    [
      track,
      history,
      trackChangeSeq,
      palette,
      playing,
      lyrics,
      settings,
      engineMode,
      activeSource,
      wsStatus,
      statusDisplay,
      spotifyAuth,
      spotifyErrorEvent,
      playback,
      queue,
      artistAlbums,
      playlists,
      playlistsLoading,
      playlistsError,
      searchResults,
      searchLoading,
      trackList,
      trackListLoading,
      contextTracks,
      contextTracksLoading,
      recentItems,
      recentLoading,
      recentError,
      artistPage,
      artistPageId,
      artistPageLoading,
      artistPageError,
      sources,
      youtubeStatus,
      youtubeSaving,
      video,
      lyricsResults,
      lyricsSearchLoading,
      lyricsSearchError,
      devices,
      devicesLoading,
      transferringDeviceId,
      volume,
      volumeState,
      toasts,
      setEngineMode,
      sendCommand,
      updateSettings,
      spotifyLogin,
      spotifyLogout,
      spotifyStatus,
      searchSpotify,
      clearSearch,
      loadPlaylists,
      loadTracks,
      clearTrackList,
      loadContextTracks,
      clearContextTracks,
      loadArtist,
      clearArtistPage,
      refreshQueue,
      loadRecent,
      loadArtistAlbums,
      playUri,
      addToQueue,
      seekTo,
      setShuffle,
      setRepeat,
      toggleLike,
      setVolume,
      setVolumeMuted,
      youtubeSetKey,
      youtubeClearKey,
      youtubeRequestStatus,
      setLyricsOffset,
      searchLyricsVersions,
      clearLyricsResults,
      pickLyricsVersion,
      resetLyricsVersion,
      loadDevices,
      transferDevice,
      pushToast,
      dismissToast,
      setMockSpotifyConnected,
      simulateMockError,
    ]
  );

  return <EngineContext.Provider value={value}>{children}</EngineContext.Provider>;
};

export function useEngine(): EngineContextValue {
  const ctx = useContext(EngineContext);
  if (!ctx) {
    throw new Error('useEngine must be used inside EngineProvider');
  }
  return ctx;
}

export function getInterpolatedPositionMs(
  playback: PlaybackSnapshot,
  durationMs: number
): number {
  const now = performance.now();
  const elapsed = playback.playing ? Math.max(0, now - playback.receivedAt) : 0;
  let correction = 0;
  if (
    playback.playing &&
    playback.correctionMs &&
    playback.correctionDurationMs &&
    playback.correctionDurationMs > 0 &&
    playback.correctionStartAt !== undefined
  ) {
    const t = Math.min(
      1,
      Math.max(0, (now - playback.correctionStartAt) / playback.correctionDurationMs)
    );
    correction = playback.correctionMs * t;
  }
  const raw = playback.positionMs + elapsed + correction;
  if (durationMs > 0) {
    return Math.min(durationMs, Math.max(0, raw));
  }
  return Math.max(0, raw);
}
