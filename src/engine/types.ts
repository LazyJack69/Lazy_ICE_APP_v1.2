export type LyricsSize = 'small' | 'medium' | 'large';
export type AppMode = 'app' | 'glass' | 'mini';
export type AppBackground = 'artwork' | 'wallpaper' | 'dark' | 'video';
export type AppView = 'covers' | 'lyrics';
export type AppPanel = 'queue' | 'context' | 'recent';
export type AppPanelSize = 'small' | 'medium' | 'large';
export type AppCarouselPosition = 'top' | 'center' | 'bottom';
export type AppPlayerSize = 'small' | 'medium' | 'large';
export type AppBlockId = 'clock' | 'lyrics' | 'carousel' | 'list' | 'capsule';
export type AppLayoutOverrides = Partial<Record<AppBlockId, { x: number; y: number }>>;
export type AppLayout = {
  covers?: AppLayoutOverrides;
  lyrics?: AppLayoutOverrides;
};
export type RepeatMode = 'off' | 'track' | 'context';
export type HaloStyle =
  | 'classic'
  | 'snakes'
  | 'lava'
  | 'hearts'
  | 'snow'
  | 'fire'
  | 'fireworks';
export type HaloPlacement = 'all' | 'bottom' | 'top' | 'corners';
export type HaloVisibility = 'always' | 'hideFullscreen' | 'desktopOnly';
export type HaloScreen = 'all' | 'primary' | string;
export type ClockFormat = '24h' | '12h';
export type ClockSize = 'medium' | 'large' | 'huge';
export type ClockPosition = 'left' | 'top' | 'center' | 'bottom';
export type ClockColor = 'white' | 'artwork';
export type ClockStyle = 'thin' | 'glass';
export type DesktopLyricsSize = 'large' | 'huge' | 'giant';
export type DesktopLyricsPosition = 'top' | 'center' | 'bottom';
export type DesktopLyricsStyle =
  | 'classic'
  | 'fisheye'
  | 'spread'
  | 'karaoke'
  | 'typewriter'
  | 'neon'
  | 'echo'
  | 'glitch'
  | 'cinema';
export type DesktopLyricsFont =
  | 'segoe'
  | 'rockwell'
  | 'bodoni'
  | 'baskerville'
  | 'georgia'
  | 'cooper'
  | 'century'
  | 'bookman';
export type DesktopLyricsLayout = 'line' | 'stack';
export type DesktopWallpaper = 'off' | 'artwork' | 'video';
export type PaletteSource = 'artwork' | 'custom';
export type SourceKind = 'spotify' | 'browser' | 'app' | string;

export type SourceItem = {
  id: string;
  name: string;
  kind: SourceKind;
  playing: boolean;
  title: string | null;
  artist: string | null;
};

export type VideoStatus =
  | 'off'
  | 'not_configured'
  | 'searching'
  | 'found'
  | 'none'
  | 'quota'
  | 'error';

export type VideoSettings = {
  enabled: boolean;
  artistFallback: boolean;
  [key: string]: unknown;
};

export type LogoSettings = {
  color: null | 'artwork' | string;
  [key: string]: unknown;
};

export type PlaybackSettings = {
  radio: boolean;
  [key: string]: unknown;
};

export type ColorsSettings = {
  useArtwork: boolean;
  primary: string;
  secondary: string | null;
  [key: string]: unknown;
};

export type AppSettings = {
  background: AppBackground;
  halo: boolean;
  clock: boolean;
  lyrics: boolean;
  autoHide: boolean;
  startFullscreen: boolean;
  view: AppView;
  panel: AppPanel;
  panelOpen: boolean;
  panelCollapsed: boolean;
  panelSize: AppPanelSize;
  carousel: {
    position: AppCarouselPosition;
    size: number;
    lyrics: boolean;
  };
  player: {
    size: AppPlayerSize;
  };
  focus: boolean;
  layout: AppLayout;
  [key: string]: unknown;
};

export type DesktopSettings = {
  screen: string;
  clock: {
    enabled: boolean;
    format: ClockFormat;
    showDate: boolean;
    showSeconds: boolean;
    size: ClockSize;
    position: ClockPosition;
    color: ClockColor;
    style: ClockStyle;
    height: number; // 100-220 (% vertical stretch)
    weight: number; // 100-500
    [key: string]: unknown;
  };
  lyrics: {
    enabled: boolean;
    size: DesktopLyricsSize;
    position: DesktopLyricsPosition;
    color: ClockColor;
    uppercase: boolean;
    style: DesktopLyricsStyle;
    font: DesktopLyricsFont;
    italic: boolean;
    layout: DesktopLyricsLayout;
    accentWords: boolean;
    showTitle: boolean;
    [key: string]: unknown;
  };
  wallpaper: DesktopWallpaper;
  [key: string]: unknown;
};

export type DisplayInfo = {
  id: string;
  label: string;
  primary: boolean;
  width: number;
  height: number;
};

export type PowerInfo = {
  onBattery: boolean;
};

export type SpotifyErrorCode =
  | 'not_connected'
  | 'not_configured'
  | 'not_allowed'
  | 'no_device'
  | 'premium_required'
  | 'rate_limited'
  | 'not_found'
  | 'forbidden'
  | 'bad_request'
  | 'network'
  | 'spotify_error'
  | string;

export type SpotifyItem = {
  kind: 'track';
  uri: string | null;
  id: string | null;
  title: string | null;
  artist: string | null;
  artistId: string | null;
  album: string | null;
  albumUri: string | null;
  cover: string | null;
  durationMs: number | null;
  explicit: boolean | null;
};

export type SpotifyAlbum = {
  kind: 'album';
  id: string | null;
  name: string | null;
  artist: string | null;
  year: string | number | null;
  cover: string | null;
  uri: string | null;
  totalTracks: number | null;
  current: boolean | null;
};

export type SpotifyArtist = {
  kind: 'artist';
  id: string | null;
  name: string | null;
  image: string | null;
  uri: string | null;
};

export type SpotifyPlaylist = {
  kind: 'playlist';
  id: string | null;
  name: string | null;
  owner: string | null;
  cover: string | null;
  trackCount: number | null;
  uri: string | null;
};

export type SpotifyBestMatch =
  | SpotifyItem
  | SpotifyAlbum
  | SpotifyArtist
  | SpotifyPlaylist
  | null;

export type Settings = {
  settingsVersion: number;
  mode: AppMode;
  app: AppSettings;
  glass: {
    alwaysOnTop: boolean;
    [key: string]: unknown;
  };
  halo: {
    enabled: boolean;
    intensity: number; // 0-100
    thickness: number; // 0-100
    beatReactive: boolean;
    style: HaloStyle;
    placement: HaloPlacement;
    screen: HaloScreen;
    visibility: HaloVisibility;
    batterySaver: boolean;
    optimized: boolean;
    sensitivity: number; // 0-100
    reaction: number; // 0-100
    smoothness: number; // 0-100
    tail: number; // 0-100
    glow: number; // 0-100
    particles: number; // 0-100
    [key: string]: unknown;
  };
  player: {
    enabled: boolean;
    alwaysOnTop: boolean;
    [key: string]: unknown;
  };
  lyrics: {
    enabled: boolean;
    size: LyricsSize;
    [key: string]: unknown;
  };
  desktop: DesktopSettings;
  colors: ColorsSettings;
  source: 'auto' | 'spotify' | 'browser' | string;
  video: VideoSettings;
  playback: PlaybackSettings;
  logo: LogoSettings;
  [key: string]: unknown;
};

export type UpdateState = {
  status: 'idle' | 'checking' | 'none' | 'available' | 'downloading' | 'ready' | 'error' | 'dev';
  current: string;
  version?: string;
  percent?: number;
  notes?: string | null;
  error?: string | null;
};

export type LazyIceBridge = {
  settingsChanged?: (settings: Settings) => void;
  openSettings?: () => void;
  minimize?: () => void;
  close?: () => void;
  nativeGlass?: boolean;
  displayId?: string | null;
  getDisplays?: () => Promise<DisplayInfo[]>;
  onDisplaysChanged?: (cb: (displays: DisplayInfo[]) => void) => () => void;
  getPower?: () => Promise<PowerInfo>;
  onPowerChange?: (cb: (p: PowerInfo) => void) => () => void;
  toggleFullscreen?: () => void;
  isFullscreen?: () => boolean;
  onFullscreenChange?: (cb: (fullscreen: boolean) => void) => () => void;
  getWallpaper?: () => Promise<string | null>;
  onWallpaperChange?: (cb: (url: string | null) => void) => () => void;
  setCleanDesktop?: (on: boolean) => Promise<boolean>;
  isCleanDesktop?: () => boolean;
  onCleanDesktopChange?: (cb: (on: boolean) => void) => () => void;
  checkForUpdate?: () => Promise<UpdateState>;
  downloadUpdate?: () => Promise<UpdateState>;
  installUpdate?: () => void;
  getUpdateState?: () => UpdateState;
  onUpdateStatus?: (cb: (s: UpdateState) => void) => () => void;
  openUpdatePage?: () => void;
  relaunch?: () => void;
};

declare global {
  interface Window {
    lazyIce?: LazyIceBridge;
  }
}

export type TrackMessage = {
  type: 'track';
  title: string;
  artist: string;
  album: string;
  cover: string | null;
  durationMs: number;
  source: string;
};

export type StateMessage = {
  type: 'state';
  playing: boolean;
  positionMs: number;
};

export type PaletteMessage = {
  type: 'palette';
  colors: string[];
  source?: PaletteSource;
};

export type BeatMessage = {
  type: 'beat';
  energy: number;
  bass: number;
  onset: boolean;
};

export type LyricsLine = {
  timeMs: number;
  text: string;
};

export type LyricsMessage = {
  type: 'lyrics';
  synced: boolean;
  instrumental: boolean;
  offsetMs: number;
  lrclibId: number | null;
  custom: boolean;
  lines: LyricsLine[];
};

export type LyricsCandidate = {
  id: number;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  synced: boolean;
  instrumental: boolean;
  preview: string;
};

export type LyricsResultsMessage = {
  type: 'lyricsResults';
  requestId: string | null;
  query: string;
  items: LyricsCandidate[];
};

export type SpotifyDevice = {
  id: string;
  name: string;
  deviceType: string;
  active: boolean;
  volume: number | null;
};

export type DevicesMessage = {
  type: 'devices';
  requestId: string | null;
  items: SpotifyDevice[];
};

export type IdleMessage = {
  type: 'idle';
};

export type SettingsMessage = {
  type: 'settings';
  settings: Settings;
};

export type SpotifyAuthMessage = {
  type: 'spotifyAuth';
  connected: boolean;
  user: string | null;
  userImage: string | null;
  premium: boolean | null;
  configured: boolean;
  builtInApp?: boolean;
  redirectUri: string | null;
  error: string | null;
};

export type SpotifyPlaybackMessage = {
  type: 'playback';
  shuffle: boolean;
  repeat: RepeatMode;
  liked: boolean;
  uri: string | null;
  contextUri: string | null;
};

export type SpotifyQueueMessage = {
  type: 'queue';
  items: SpotifyItem[];
  current: SpotifyItem | null;
};

export type SpotifyArtistAlbumsMessage = {
  type: 'artistAlbums';
  artist: string | null;
  artistId: string | null;
  albums: SpotifyAlbum[];
};

export type SpotifySearchResultsMessage = {
  type: 'searchResults';
  requestId: string | null;
  query: string;
  tracks: SpotifyItem[];
  albums: SpotifyAlbum[];
  artists: SpotifyArtist[];
  playlists: SpotifyPlaylist[];
  bestMatch: SpotifyBestMatch;
};

export type SpotifyPlaylistsMessage = {
  type: 'playlists';
  requestId: string | null;
  items: SpotifyPlaylist[];
};

export type SpotifyTracksMessage = {
  type: 'tracks';
  requestId: string | null;
  uri: string | null;
  title: string | null;
  subtitle: string | null;
  cover: string | null;
  items: SpotifyItem[];
  total: number;
  offset: number;
  hasMore: boolean;
};

export type SpotifyRecentMessage = {
  type: 'recent';
  requestId: string | null;
  items: SpotifyItem[];
};

export type ArtistPageMessage = {
  type: 'artistPage';
  requestId: string | null;
  artist: SpotifyArtist;
  genres: string[];
  topTracks: SpotifyItem[];
  albums: SpotifyAlbum[];
};

export type SpotifyDoneMessage = {
  type: 'spotifyDone';
  action: string | null;
  requestId: string | null;
};

export type EngineErrorMessage = {
  type: 'error';
  message: string;
  code: SpotifyErrorCode | null;
  action: string | null;
  requestId: string | null;
};

export type SourcesMessage = {
  type: 'sources';
  items: SourceItem[];
  active: string | null;
  preference: string;
};

export type YoutubeStatusMessage = {
  type: 'youtubeStatus';
  configured: boolean;
  builtIn?: boolean;
  error: string | null;
};

export type VideoMessage = {
  type: 'video';
  status: VideoStatus;
  videoId: string | null;
  title: string | null;
  channel: string | null;
  artist: string | null;
  track: string | null;
  embedUrl: string | null;
  match?: 'track' | 'artist' | null;
};

export type VolumeMessage = {
  type: 'volume';
  value: number | null;
  muted: boolean;
  available: boolean;
  app: string | null;
};

export type EngineIncomingMessage =
  | TrackMessage
  | StateMessage
  | PaletteMessage
  | BeatMessage
  | LyricsMessage
  | LyricsResultsMessage
  | DevicesMessage
  | IdleMessage
  | SettingsMessage
  | SpotifyAuthMessage
  | SpotifyPlaybackMessage
  | SpotifyQueueMessage
  | SpotifyArtistAlbumsMessage
  | SpotifySearchResultsMessage
  | SpotifyPlaylistsMessage
  | SpotifyTracksMessage
  | SpotifyRecentMessage
  | ArtistPageMessage
  | SourcesMessage
  | YoutubeStatusMessage
  | VideoMessage
  | VolumeMessage
  | SpotifyDoneMessage
  | EngineErrorMessage;

export type CommandAction = 'play' | 'pause' | 'toggle' | 'next' | 'previous';

export type CommandMessage =
  | { type: 'command'; action: CommandAction; requestId?: string }
  | {
      type: 'command';
      action: 'playUri';
      uri: string;
      contextUri?: string;
      shuffle?: boolean;
      requestId?: string;
    }
  | { type: 'command'; action: 'addToQueue'; uri: string; requestId?: string }
  | { type: 'command'; action: 'seek'; positionMs: number; requestId?: string }
  | { type: 'command'; action: 'shuffle'; value: boolean; requestId?: string }
  | { type: 'command'; action: 'repeat'; value: RepeatMode; requestId?: string }
  | { type: 'command'; action: 'like'; value: boolean; uri?: string; requestId?: string }
  | { type: 'command'; action: 'volume'; value?: number; muted?: boolean; requestId?: string }
  | { type: 'command'; action: 'transfer'; deviceId: string; play?: boolean; requestId?: string };

export type SpotifyActionMessage =
  | { type: 'spotify'; action: 'login'; clientId?: string; requestId?: string }
  | { type: 'spotify'; action: 'logout'; requestId?: string }
  | { type: 'spotify'; action: 'status'; requestId?: string };

export type SearchMessage = {
  type: 'search';
  requestId?: string;
  query: string;
};

export type GetPlaylistsMessage = {
  type: 'getPlaylists';
  requestId?: string;
};

export type GetTracksMessage = {
  type: 'getTracks';
  requestId?: string;
  uri: string;
  offset: number;
};

export type GetQueueMessage = {
  type: 'getQueue';
  requestId?: string;
};

export type GetRecentMessage = {
  type: 'getRecent';
  requestId?: string;
};

export type GetArtistAlbumsMessage = {
  type: 'getArtistAlbums';
  artistId: string;
  requestId?: string;
};

export type GetArtistMessage = {
  type: 'getArtist';
  artistId?: string;
  uri?: string;
  requestId?: string;
};

export type YoutubeActionMessage =
  | { type: 'youtube'; action: 'setKey'; key: string }
  | { type: 'youtube'; action: 'clearKey' }
  | { type: 'youtube'; action: 'status' };

export type GetDevicesMessage = {
  type: 'getDevices';
  requestId?: string;
};

export type LyricsActionMessage =
  | { type: 'lyrics'; action: 'offset'; offsetMs: number }
  | { type: 'lyrics'; action: 'search'; query?: string; requestId?: string }
  | { type: 'lyrics'; action: 'pick'; id: number }
  | { type: 'lyrics'; action: 'reset' };

export type EngineOutgoingMessage =
  | CommandMessage
  | SettingsMessage
  | SpotifyActionMessage
  | SearchMessage
  | GetPlaylistsMessage
  | GetTracksMessage
  | GetQueueMessage
  | GetRecentMessage
  | GetDevicesMessage
  | GetArtistAlbumsMessage
  | GetArtistMessage
  | YoutubeActionMessage
  | LyricsActionMessage;

export type TrackInfo = {
  title: string;
  artist: string;
  album: string;
  cover: string | null;
  durationMs: number;
  source: string;
};

export type PlaybackSnapshot = {
  playing: boolean;
  positionMs: number;
  receivedAt: number; // performance.now()
  correctionMs?: number;
  correctionStartAt?: number;
  correctionDurationMs?: number;
};

export type BeatSnapshot = {
  energy: number;
  bass: number;
  onset: boolean;
  lastReceivedAt: number; // performance.now()
  onsetCounter: number;
};

export type LyricsState = {
  synced: boolean;
  instrumental: boolean;
  offsetMs: number;
  lrclibId: number | null;
  custom: boolean;
  lines: LyricsLine[];
};

export type SpotifyAuthState = {
  connected: boolean;
  user: string | null;
  userImage: string | null;
  premium: boolean | null;
  configured: boolean;
  builtInApp: boolean;
  redirectUri: string | null;
  error: string | null;
};

export type SpotifyPlaybackState = {
  shuffle: boolean;
  repeat: RepeatMode;
  liked: boolean;
  uri: string | null;
  contextUri: string | null;
};

export type SpotifyQueueState = {
  items: SpotifyItem[];
  current: SpotifyItem | null;
};

export type SpotifyArtistAlbumsState = {
  artist: string | null;
  artistId: string | null;
  albums: SpotifyAlbum[];
};

export type SourcesState = {
  items: SourceItem[];
  active: string | null;
  preference: string;
};

export type YoutubeStatusState = {
  configured: boolean;
  builtIn: boolean;
  error: string | null;
};

export type VideoState = {
  status: VideoStatus;
  videoId: string | null;
  title: string | null;
  channel: string | null;
  artist: string | null;
  track: string | null;
  embedUrl: string | null;
  match: 'track' | 'artist' | null;
};

export type VolumeState = {
  value: number | null;
  muted: boolean;
  available: boolean;
  app: string | null;
};

export type ToastItem = {
  id: string;
  kind: 'error' | 'success';
  message: string;
  hint?: string;
};

export type ConnectionState = 'connecting' | 'connected' | 'disconnected';
export type EngineMode = 'auto' | 'real' | 'demo';
