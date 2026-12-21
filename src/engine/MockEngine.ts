import { lighterHex, mixOrDarkerHex } from '../utils/color';
import { LIKED_TRACKS_URI, isLikedTracksUri } from '../utils/format';
import { DEFAULT_SETTINGS, loadSettings, normalizeSettings } from './settingsStorage';
import type {
  ColorsSettings,
  EngineIncomingMessage,
  EngineOutgoingMessage,
  LyricsCandidate,
  LyricsLine,
  RepeatMode,
  Settings,
  SourceItem,
  SpotifyAlbum,
  SpotifyArtist,
  SpotifyDevice,
  SpotifyItem,
  SpotifyPlaylist,
} from './types';

type CoverStyle = 'warm' | 'cold' | 'teal' | 'indigo' | 'amber';

type DemoTrack = {
  id: string;
  uri: string;
  title: string;
  artist: string;
  artistId: string;
  album: string;
  albumId: string;
  albumUri: string;
  year: string;
  durationMs: number;
  colors: string[];
  synced: boolean;
  instrumental?: boolean;
  explicit: boolean;
  lines: LyricsLine[];
  coverStyle: CoverStyle;
};

function generateAbstractCoverDataUrl(colors: string[], style: CoverStyle, variant = 0): string {
  const size = 360;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const shift = variant * 0.11;
  const bgGrad = ctx.createLinearGradient(0, 0, size, size);
  bgGrad.addColorStop(0, '#09090c');
  bgGrad.addColorStop(0.5, colors[(2 + variant) % colors.length] ?? colors[0] ?? '#1a1a24');
  bgGrad.addColorStop(1, '#060609');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  const c0 = colors[variant % colors.length] ?? '#7FD3FF';
  const c1 = colors[(1 + variant) % colors.length] ?? '#4FA8E8';
  const c2 = colors[(2 + variant) % colors.length] ?? '#B3EAFF';

  const blobs =
    style === 'warm'
      ? [
          { x: 0.28 + shift * 0.6, y: 0.32, r: 0.58, color: c0 },
          { x: 0.78 - shift * 0.5, y: 0.68, r: 0.52, color: c1 },
          { x: 0.52, y: 0.5 - shift * 0.4, r: 0.42, color: c2 },
        ]
      : style === 'cold'
        ? [
            { x: 0.72 - shift * 0.5, y: 0.28, r: 0.6, color: c0 },
            { x: 0.25 + shift * 0.5, y: 0.75, r: 0.55, color: c1 },
            { x: 0.5, y: 0.45 + shift * 0.4, r: 0.4, color: c2 },
          ]
        : style === 'indigo'
          ? [
              { x: 0.24 + shift * 0.5, y: 0.24, r: 0.62, color: c0 },
              { x: 0.76 - shift * 0.4, y: 0.72, r: 0.56, color: c1 },
              { x: 0.58, y: 0.34 + shift * 0.5, r: 0.38, color: c2 },
            ]
          : style === 'amber'
            ? [
                { x: 0.68 - shift * 0.4, y: 0.64, r: 0.6, color: c0 },
                { x: 0.28 + shift * 0.4, y: 0.3, r: 0.56, color: c1 },
                { x: 0.48, y: 0.52 - shift * 0.4, r: 0.38, color: c2 },
              ]
            : [
                { x: 0.32 + shift * 0.4, y: 0.65, r: 0.58, color: c0 },
                { x: 0.75 - shift * 0.5, y: 0.32, r: 0.54, color: c1 },
                { x: 0.55, y: 0.55 + shift * 0.3, r: 0.42, color: c2 },
              ];

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const b of blobs) {
    const grad = ctx.createRadialGradient(
      b.x * size,
      b.y * size,
      4,
      b.x * size,
      b.y * size,
      b.r * size
    );
    grad.addColorStop(0, `${b.color}ee`);
    grad.addColorStop(0.55, `${b.color}66`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  if (variant % 2 === 1) {
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.29, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(size * 0.22, size * 0.78);
    ctx.lineTo(size * 0.78, size * 0.22);
    ctx.stroke();
  } else if (style === 'indigo') {
    ctx.beginPath();
    ctx.moveTo(size * 0.16, size * 0.72);
    ctx.quadraticCurveTo(size * 0.5, size * 0.18, size * 0.84, size * 0.68);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.52, size * 0.25, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === 'amber') {
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.34, Math.PI * 1.1, Math.PI * 2.15);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.18, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.32, 0.2, Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * 0.21, Math.PI * 0.8, Math.PI * 1.95);
    ctx.stroke();
  }
  ctx.restore();

  try {
    return canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    return '';
  }
}

function generateAvatarDataUrl(): string {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, '#7FD3FF');
  g.addColorStop(0.55, '#5E7BFF');
  g.addColorStop(1, '#2B2F4A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 38px "Segoe UI Variable Display", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CL', size / 2, size / 2 + 2);

  try {
    return canvas.toDataURL('image/jpeg', 0.9);
  } catch {
    return '';
  }
}

const DEMO_TRACKS: DemoTrack[] = [
  {
    id: 'trk-horizon',
    uri: 'spotify:track:demo_horizon',
    title: 'Horizon de Cuivre (Version Nocturne)',
    artist: 'Solène Valmont',
    artistId: 'art-solene',
    album: 'Crépuscule Magnétique',
    albumId: 'alb-crepuscule',
    albumUri: 'spotify:album:demo_crepuscule',
    year: '2026',
    durationMs: 145000,
    colors: ['#FF7B47', '#FF3F81', '#FFB56B', '#C92A6D'],
    coverStyle: 'warm',
    synced: true,
    explicit: false,
    lines: [
      { timeMs: 1500, text: 'Les lumières glissent sur le bitume mouillé' },
      { timeMs: 5200, text: 'Un reflet d’ambre tremble au bord du silence' },
      { timeMs: 9200, text: 'La ville ralentit sous les néons fatigués' },
      { timeMs: 13500, text: 'On garde les fenêtres ouvertes sur la nuit' },
      { timeMs: 18000, text: 'Chaque battement dessine une ligne d’or' },
      { timeMs: 27000, text: 'Sous les toits calmes, l’horizon s’efface' },
      { timeMs: 31500, text: 'Plus rien ne presse quand le tempo respire' },
      { timeMs: 36500, text: 'Nos ombres s’allongent jusqu’au matin pâle' },
      { timeMs: 41500, text: 'Et la chaleur reste suspendue dans l’air' },
      { timeMs: 47000, text: 'On écoute encore la fin de ce refrain' },
      { timeMs: 52500, text: 'Les vitres vibrent doucement à l’unisson' },
      { timeMs: 58500, text: 'Jusqu’à ce que le jour efface la braise' },
      { timeMs: 65500, text: 'Horizon de cuivre au cœur de l’hiver' },
    ],
  },
  {
    id: 'trk-polaire',
    uri: 'spotify:track:demo_polaire',
    title: 'Nuit Polaire',
    artist: 'Atelier Nord',
    artistId: 'art-nord',
    album: 'Latitude 68',
    albumId: 'alb-latitude',
    albumUri: 'spotify:album:demo_latitude',
    year: '2025',
    durationMs: 152000,
    colors: ['#5CA8FF', '#8F6BFF', '#A8E6FF', '#4564E6'],
    coverStyle: 'cold',
    synced: true,
    explicit: false,
    lines: [
      { timeMs: 1200, text: 'Le ciel s’ouvre en silence au-dessus du fjord' },
      { timeMs: 5000, text: 'Des éclats de glace flottent dans la pénombre' },
      { timeMs: 9200, text: 'L’onde froide traverse les vitres givrées' },
      { timeMs: 13800, text: 'On suit la trace bleue des étoiles immobiles' },
      { timeMs: 18500, text: 'Rien ne trouble la surface du lac noir' },
      { timeMs: 24500, text: 'Une lueur violette effleure l’horizon' },
      { timeMs: 29500, text: 'Les basses résonnent loin sous la neige' },
      { timeMs: 34500, text: 'Chaque note suspend le passage des heures' },
      { timeMs: 39800, text: 'Dans le souffle clair de la nuit polaire' },
      { timeMs: 45200, text: 'On reste immobile à regarder le ciel' },
      { timeMs: 51000, text: 'Le givre dessine des cartes éphémères' },
      { timeMs: 57000, text: 'Et l’écho s’endort au bord du matin' },
    ],
  },
  {
    id: 'trk-brume',
    uri: 'spotify:track:demo_brume',
    title: 'Brume Boréale',
    artist: 'Émile Kerguelen',
    artistId: 'art-emile',
    album: 'Rivages Calmes',
    albumId: 'alb-rivages',
    albumUri: 'spotify:album:demo_rivages',
    year: '2024',
    durationMs: 138000,
    colors: ['#2FE3B9', '#169CA8', '#9CF7E0', '#1D748A'],
    coverStyle: 'teal',
    synced: false,
    explicit: false,
    lines: [
      { timeMs: -1, text: 'La marée monte sans faire de bruit sur les galets' },
      { timeMs: -1, text: 'Un voile émeraude recouvre la jetée déserte' },
      { timeMs: -1, text: 'Les phares tournent lentement dans le brouillard salé' },
      { timeMs: -1, text: 'On entend au loin le bois des coques qui craque' },
      { timeMs: -1, text: 'Le vent du large efface les pas de la veille' },
      { timeMs: -1, text: 'Des reflets d’algue dansent sous l’eau sombre' },
      { timeMs: -1, text: 'Le port s’apaise à l’heure où personne ne veille' },
      { timeMs: -1, text: 'Une mélodie douce dérive avec le courant' },
      { timeMs: -1, text: 'Les cordages chantent un air presque oublié' },
      { timeMs: -1, text: 'Sous la brume claire, tout semble suspendu' },
      { timeMs: -1, text: 'Jusqu’au retour fragile de la première lueur' },
      { timeMs: -1, text: 'Et la mer garde le secret de cette nuit' },
    ],
  },
  {
    id: 'trk-velours',
    uri: 'spotify:track:demo_velours',
    title: 'Velours Indigo',
    artist: 'Clara Delacroix',
    artistId: 'art-clara',
    album: 'Chambre de Verre',
    albumId: 'alb-chambre',
    albumUri: 'spotify:album:demo_chambre',
    year: '2026',
    durationMs: 164000,
    colors: ['#A66CFF', '#F2559D', '#6E5CFF', '#FF99C8'],
    coverStyle: 'indigo',
    synced: true,
    explicit: true,
    lines: [
      { timeMs: 1400, text: 'Le rideau bouge à peine devant le balcon' },
      { timeMs: 5600, text: 'Un accord de synthé traverse la pièce' },
      { timeMs: 10000, text: 'Les reflets violets s’allongent sur le mur' },
      { timeMs: 14600, text: 'On laisse tourner le disque une seconde fois' },
      { timeMs: 19400, text: 'Tout semble plus doux derrière la vitre' },
      { timeMs: 24800, text: 'Comme un souvenir gardé en velours indigo' },
      { timeMs: 29800, text: 'Les heures s’effacent au rythme des basses' },
      { timeMs: 35000, text: 'Rien n’a besoin de réponse ce soir' },
      { timeMs: 40400, text: 'Juste la lueur rose sur les verres posés' },
      { timeMs: 46000, text: 'Et ta voix qui flotte au creux du refrain' },
      { timeMs: 52000, text: 'On garde les yeux fermés sur la mélodie' },
      { timeMs: 58000, text: 'Jusqu’à la fin calme de la chambre de verre' },
    ],
  },
  {
    id: 'trk-sable',
    uri: 'spotify:track:demo_sable',
    title: 'Sable d’Or',
    artist: 'Marais Analogique',
    artistId: 'art-marais',
    album: 'Équinoxe',
    albumId: 'alb-equinoxe',
    albumUri: 'spotify:album:demo_equinoxe',
    year: '2023',
    durationMs: 158000,
    colors: ['#F5B841', '#E06D3B', '#FFE394', '#B54A28'],
    coverStyle: 'amber',
    synced: false,
    instrumental: true,
    explicit: false,
    lines: [],
  },
];

type FakePlaylistMeta = {
  id: string;
  uri: string;
  name: string;
  owner: string;
  colors: string[];
  style: CoverStyle;
  total: number;
};

const FAKE_PLAYLIST_METAS: FakePlaylistMeta[] = [
  {
    id: 'pl-nuit',
    uri: 'spotify:playlist:demo_nuit',
    name: 'Nuits de Verre',
    owner: 'Camille Laurent',
    colors: ['#5CA8FF', '#8F6BFF', '#A8E6FF'],
    style: 'cold',
    total: 12,
  },
  {
    id: 'pl-ambre',
    uri: 'spotify:playlist:demo_ambre',
    name: 'Crépuscule & Cuivre',
    owner: 'Camille Laurent',
    colors: ['#FF7B47', '#FF3F81', '#FFB56B'],
    style: 'warm',
    total: 9,
  },
  {
    id: 'pl-focus',
    uri: 'spotify:playlist:demo_focus',
    name: 'Brume Minimale',
    owner: 'Lazy Ice',
    colors: ['#2FE3B9', '#169CA8', '#9CF7E0'],
    style: 'teal',
    total: 11,
  },
  {
    id: 'pl-velours',
    uri: 'spotify:playlist:demo_velours',
    name: 'Échos Analogiques',
    owner: 'Camille Laurent',
    colors: ['#A66CFF', '#F2559D', '#F5B841'],
    style: 'indigo',
    total: 8,
  },
];

export class MockEngine {
  private onMessage: (msg: EngineIncomingMessage) => void;
  private running = false;
  private trackIndex = 0;
  private playing = true;
  private positionMs = 0;
  private lastTickTime = 0;
  private lastStateSentAt = 0;
  private lastBeatSentAt = 0;
  private lastBeatIndex = -1;
  private beatTimer: number | null = null;
  private lyricsTimer: number | null = null;
  private pendingPaletteTimer: number | null = null;
  private pendingSourcesTimer: number | null = null;
  private pendingVideoTimer: number | null = null;
  private spotifyLoginTimer: number | null = null;
  private coverCache = new Map<string, string>();
  private avatarDataUrl = '';
  private settings: Settings = DEFAULT_SETTINGS;
  private youtubeConfigured = true;
  private youtubeBuiltIn = true;
  private youtubeError: string | null = null;
  private lyricsOffsets = new Map<string, number>();
  private pickedLyrics = new Map<
    string,
    { id: number; synced: boolean; instrumental: boolean; lines: LyricsLine[] }
  >();

  // Spotify simulated state
  private spotifyConnected = true;
  private spotifyConfigured = true;
  private spotifyBuiltInApp = true;
  private shuffle = false;
  private repeat: RepeatMode = 'off';
  private likedSet = new Set<string>(['spotify:track:demo_horizon', 'spotify:track:demo_velours']);
  private volume = 72;
  private muted = false;
  private queueIndices: number[] = [1, 2, 3, 4];
  private contextUri: string | null = 'spotify:playlist:demo_nuit';
  private devices: SpotifyDevice[] = [
    {
      id: 'demo-pc',
      name: 'PC de démo',
      deviceType: 'Computer',
      active: true,
      volume: 72,
    },
    {
      id: 'demo-phone',
      name: 'Téléphone',
      deviceType: 'Smartphone',
      active: false,
      volume: 100,
    },
  ];

  constructor(onMessage: (msg: EngineIncomingMessage) => void) {
    this.onMessage = onMessage;
    this.settings = loadSettings();
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTickTime = performance.now();
    this.lastStateSentAt = 0;
    this.lastBeatSentAt = 0;
    this.lastBeatIndex = -1;

    this.onMessage({
      type: 'settings',
      settings: this.settings,
    });
    this.emitSpotifyAuth();
    this.emitYoutubeStatus();
    this.emitSources();
    this.emitVolume();
    this.emitCurrentTrack(true);

    this.beatTimer = window.setInterval(() => {
      this.tick();
    }, 16);
  }

  public stop(): void {
    this.running = false;
    if (this.beatTimer !== null) {
      window.clearInterval(this.beatTimer);
      this.beatTimer = null;
    }
    if (this.lyricsTimer !== null) {
      window.clearTimeout(this.lyricsTimer);
      this.lyricsTimer = null;
    }
    if (this.pendingPaletteTimer !== null) {
      window.clearTimeout(this.pendingPaletteTimer);
      this.pendingPaletteTimer = null;
    }
    if (this.pendingSourcesTimer !== null) {
      window.clearTimeout(this.pendingSourcesTimer);
      this.pendingSourcesTimer = null;
    }
    if (this.pendingVideoTimer !== null) {
      window.clearTimeout(this.pendingVideoTimer);
      this.pendingVideoTimer = null;
    }
    this.clearSpotifyLoginTimer();
  }

  private clearSpotifyLoginTimer(): void {
    if (this.spotifyLoginTimer !== null) {
      window.clearTimeout(this.spotifyLoginTimer);
      this.spotifyLoginTimer = null;
    }
  }

  public setSpotifyConnected(connected: boolean): void {
    this.clearSpotifyLoginTimer();
    this.spotifyConnected = connected;
    if (connected) {
      this.spotifyConfigured = true;
    }
    this.emitSpotifyAuth();
    if (connected) {
      this.emitPlayback();
      this.emitQueue();
      this.emitArtistAlbums();
    } else {
      this.onMessage({ type: 'queue', items: [], current: null });
      this.onMessage({ type: 'artistAlbums', artist: null, artistId: null, albums: [] });
    }
  }

  public simulateError(): void {
    if (!this.running) return;
    this.onMessage({
      type: 'error',
      code: 'no_device',
      message: 'Aucun appareil Spotify actif détecté.',
      action: 'playUri',
      requestId: null,
    });
  }

  public handleMessage(msg: EngineOutgoingMessage): void {
    if (!this.running) return;

    switch (msg.type) {
      case 'settings':
        this.updateSettings(msg.settings);
        break;
      case 'spotify':
        if (msg.action === 'login') {
          this.clearSpotifyLoginTimer();
          this.spotifyLoginTimer = window.setTimeout(() => {
            this.spotifyLoginTimer = null;
            if (!this.running) return;
            this.spotifyConfigured = true;
            this.spotifyConnected = true;
            this.emitSpotifyAuth();
            this.emitPlayback();
            this.emitQueue();
            this.emitArtistAlbums();
          }, 2000);
        } else if (msg.action === 'logout') {
          this.clearSpotifyLoginTimer();
          this.spotifyConnected = false;
          this.emitSpotifyAuth();
          this.onMessage({ type: 'queue', items: [], current: null });
          this.onMessage({ type: 'artistAlbums', artist: null, artistId: null, albums: [] });
        } else {
          this.emitSpotifyAuth();
        }
        break;
      case 'search':
        this.handleSearch(msg.query, msg.requestId ?? null);
        break;
      case 'getPlaylists':
        this.handleGetPlaylists(msg.requestId ?? null);
        break;
      case 'getTracks':
        this.handleGetTracks(msg.uri, msg.offset, msg.requestId ?? null);
        break;
      case 'getQueue':
        this.emitQueue();
        break;
      case 'getRecent':
        this.handleGetRecent(msg.requestId ?? null);
        break;
      case 'getDevices':
        this.handleGetDevices(msg.requestId ?? null);
        break;
      case 'getArtistAlbums':
        this.emitArtistAlbums(msg.artistId);
        break;
      case 'getArtist':
        this.handleGetArtist(msg.artistId ?? '', msg.uri ?? '', msg.requestId ?? null);
        break;
      case 'youtube':
        if (msg.action === 'setKey') {
          this.youtubeConfigured = true;
          this.youtubeBuiltIn = false;
          this.youtubeError = null;
          this.emitYoutubeStatus();
          this.emitVideo();
        } else if (msg.action === 'clearKey') {
          this.youtubeConfigured = true;
          this.youtubeBuiltIn = true;
          this.youtubeError = null;
          this.emitYoutubeStatus();
          this.emitVideo();
        } else {
          this.emitYoutubeStatus();
        }
        break;
      case 'command':
        this.handleCommandMessage(msg);
        break;
      case 'lyrics':
        this.handleLyricsAction(msg);
        break;
    }
  }

  public handleCommandMessage(msg: Extract<EngineOutgoingMessage, { type: 'command' }>): void {
    switch (msg.action) {
      case 'play':
        this.playing = true;
        this.lastTickTime = performance.now();
        this.emitState();
        this.emitSources();
        break;
      case 'pause':
        this.playing = false;
        this.emitState();
        this.emitSources();
        break;
      case 'toggle':
        this.playing = !this.playing;
        this.lastTickTime = performance.now();
        this.emitState();
        this.emitSources();
        break;
      case 'next':
        if (this.queueIndices.length > 0 && this.spotifyConnected) {
          const nextIdx = this.queueIndices.shift()!;
          this.trackIndex = nextIdx % DEMO_TRACKS.length;
          this.queueIndices.push((this.trackIndex + DEMO_TRACKS.length - 1) % DEMO_TRACKS.length);
        } else {
          this.trackIndex = (this.trackIndex + 1) % DEMO_TRACKS.length;
        }
        this.positionMs = 0;
        this.lastBeatIndex = -1;
        this.lastTickTime = performance.now();
        this.emitCurrentTrack(false);
        break;
      case 'previous':
        if (this.positionMs > 3500) {
          this.positionMs = 0;
          this.lastBeatIndex = -1;
          this.emitState();
        } else {
          this.trackIndex = (this.trackIndex - 1 + DEMO_TRACKS.length) % DEMO_TRACKS.length;
          this.positionMs = 0;
          this.lastBeatIndex = -1;
          this.lastTickTime = performance.now();
          this.emitCurrentTrack(false);
        }
        break;
      case 'seek': {
        const current = DEMO_TRACKS[this.trackIndex];
        this.positionMs = Math.min(current.durationMs, Math.max(0, msg.positionMs));
        this.lastTickTime = performance.now();
        this.emitState();
        break;
      }
      case 'shuffle':
        this.shuffle = msg.value;
        this.emitPlayback();
        this.onMessage({ type: 'spotifyDone', action: 'shuffle', requestId: msg.requestId ?? null });
        break;
      case 'repeat':
        this.repeat = msg.value;
        this.emitPlayback();
        this.onMessage({ type: 'spotifyDone', action: 'repeat', requestId: msg.requestId ?? null });
        break;
      case 'like': {
        const uri = msg.uri ?? DEMO_TRACKS[this.trackIndex].uri;
        if (msg.value) {
          this.likedSet.add(uri);
        } else {
          this.likedSet.delete(uri);
        }
        this.emitPlayback();
        this.onMessage({ type: 'spotifyDone', action: 'like', requestId: msg.requestId ?? null });
        break;
      }
      case 'volume':
        if (typeof msg.value === 'number' && !Number.isNaN(msg.value)) {
          this.volume = Math.min(100, Math.max(0, Math.round(msg.value)));
        }
        if (typeof msg.muted === 'boolean') {
          this.muted = msg.muted;
        }
        this.emitVolume();
        this.onMessage({ type: 'spotifyDone', action: 'volume', requestId: msg.requestId ?? null });
        break;
      case 'transfer':
        this.handleTransferDevice(msg.deviceId, msg.requestId ?? null);
        break;
      case 'addToQueue': {
        const foundIdx = this.findTrackIndexByUri(msg.uri);
        this.queueIndices.unshift(foundIdx >= 0 ? foundIdx : (this.trackIndex + 1) % DEMO_TRACKS.length);
        this.queueIndices = this.queueIndices.slice(0, 12);
        this.emitQueue();
        this.onMessage({ type: 'spotifyDone', action: 'addToQueue', requestId: msg.requestId ?? null });
        break;
      }
      case 'playUri': {
        if (typeof msg.shuffle === 'boolean') {
          this.shuffle = msg.shuffle;
        }
        if (msg.contextUri) {
          this.contextUri = msg.contextUri;
        }
        const matchedTrackIdx = this.findTrackIndexByUri(msg.uri);
        if (matchedTrackIdx >= 0) {
          this.trackIndex = matchedTrackIdx;
        } else {
          // Album/playlist/artist uri -> jump to a deterministic matching demo track
          const hashIdx = this.pickIndexFromUri(msg.uri);
          this.trackIndex = hashIdx;
          if (!msg.contextUri) {
            this.contextUri = msg.uri;
          }
        }
        this.playing = true;
        this.positionMs = 0;
        this.lastBeatIndex = -1;
        this.lastTickTime = performance.now();
        this.emitCurrentTrack(false);
        this.onMessage({ type: 'spotifyDone', action: 'playUri', requestId: msg.requestId ?? null });
        break;
      }
    }
  }

  public updateSettings(next: Settings): void {
    const prevColors = this.settings.colors;
    const prevSource = this.settings.source;
    const prevVideoEnabled = this.settings.video.enabled;
    const prevVideoFallback = this.settings.video.artistFallback;
    const normalized = normalizeSettings(next);
    this.settings = normalized;
    const nextColors = normalized.colors;
    if (
      this.running &&
      (prevColors.useArtwork !== nextColors.useArtwork ||
        prevColors.primary !== nextColors.primary ||
        prevColors.secondary !== nextColors.secondary)
    ) {
      if (this.pendingPaletteTimer !== null) {
        window.clearTimeout(this.pendingPaletteTimer);
      }
      this.pendingPaletteTimer = window.setTimeout(() => {
        this.pendingPaletteTimer = null;
        if (this.running) {
          this.emitPalette();
        }
      }, 0);
    }
    if (this.running && prevSource !== normalized.source) {
      if (this.pendingSourcesTimer !== null) {
        window.clearTimeout(this.pendingSourcesTimer);
      }
      this.pendingSourcesTimer = window.setTimeout(() => {
        this.pendingSourcesTimer = null;
        if (this.running) {
          this.emitSources();
        }
      }, 0);
    }
    if (
      this.running &&
      (prevVideoEnabled !== normalized.video.enabled ||
        prevVideoFallback !== normalized.video.artistFallback)
    ) {
      if (this.pendingVideoTimer !== null) {
        window.clearTimeout(this.pendingVideoTimer);
      }
      this.pendingVideoTimer = window.setTimeout(() => {
        this.pendingVideoTimer = null;
        if (this.running) {
          this.emitVideo();
        }
      }, 0);
    }
  }

  private buildCustomPalette(colors: ColorsSettings): [string, string, string] {
    const primary = colors.primary;
    const second = colors.secondary ?? lighterHex(primary);
    const third = mixOrDarkerHex(primary, colors.secondary);
    return [primary, second, third];
  }

  private emitPalette(): void {
    if (!this.settings.colors.useArtwork) {
      this.onMessage({
        type: 'palette',
        colors: this.buildCustomPalette(this.settings.colors),
        source: 'custom',
      });
      return;
    }
    const track = DEMO_TRACKS[this.trackIndex];
    this.onMessage({
      type: 'palette',
      colors: [...track.colors],
      source: 'artwork',
    });
  }

  private computeActiveSource(items: SourceItem[], preference: string): string | null {
    if (items.length === 0) return null;
    if (preference === 'auto') {
      const playingSpotify = items.find((i) => i.kind === 'spotify' && i.playing);
      if (playingSpotify) return playingSpotify.id;
      const anyPlaying = items.find((i) => i.playing);
      if (anyPlaying) return anyPlaying.id;
      const spotify = items.find((i) => i.kind === 'spotify');
      return spotify ? spotify.id : items[0].id;
    }
    if (preference === 'spotify') {
      return items.find((i) => i.kind === 'spotify')?.id ?? null;
    }
    if (preference === 'browser') {
      const playingBrowser = items.find((i) => i.kind === 'browser' && i.playing);
      if (playingBrowser) return playingBrowser.id;
      return items.find((i) => i.kind === 'browser')?.id ?? null;
    }
    return items.find((i) => i.id === preference)?.id ?? null;
  }

  private emitSources(): void {
    const track = DEMO_TRACKS[this.trackIndex];
    const items: SourceItem[] = [
      {
        id: 'Spotify.exe',
        name: 'Spotify',
        kind: 'spotify',
        playing: this.playing,
        title: track.title,
        artist: track.artist,
      },
      {
        id: 'MSEdge',
        name: 'Microsoft Edge',
        kind: 'browser',
        playing: false,
        title: 'Nuit Électrique',
        artist: 'YouTube Music',
      },
    ];
    const preference = this.settings.source || 'auto';
    const active = this.computeActiveSource(items, preference);
    this.onMessage({
      type: 'sources',
      items,
      active,
      preference,
    });
  }

  private emitYoutubeStatus(): void {
    this.onMessage({
      type: 'youtubeStatus',
      configured: this.youtubeConfigured,
      builtIn: this.youtubeBuiltIn,
      error: this.youtubeError,
    });
  }

  private emitVolume(): void {
    this.onMessage({
      type: 'volume',
      value: this.volume,
      muted: this.muted,
      available: true,
      app: 'Spotify',
    });
  }

  private emitVideo(): void {
    if (!this.settings.video.enabled) {
      this.onMessage({
        type: 'video',
        status: 'off',
        videoId: null,
        title: null,
        channel: null,
        artist: null,
        track: null,
        embedUrl: null,
        match: null,
      });
      return;
    }
    if (!this.youtubeConfigured) {
      this.onMessage({
        type: 'video',
        status: 'not_configured',
        videoId: null,
        title: null,
        channel: null,
        artist: null,
        track: null,
        embedUrl: null,
        match: null,
      });
      return;
    }
    const track = DEMO_TRACKS[this.trackIndex];
    this.onMessage({
      type: 'video',
      status: 'none',
      videoId: null,
      title: null,
      channel: null,
      artist: track.artist,
      track: track.title,
      embedUrl: null,
      match: null,
    });
  }

  private findTrackIndexByUri(uri: string): number {
    const exact = DEMO_TRACKS.findIndex((t) => t.uri === uri);
    if (exact >= 0) return exact;
    const partial = DEMO_TRACKS.findIndex((t) => uri.includes(t.id) || uri.includes(t.albumId));
    return partial;
  }

  private pickIndexFromUri(uri: string): number {
    const found = DEMO_TRACKS.findIndex(
      (t) => uri.includes(t.albumId) || uri.includes(t.artistId)
    );
    if (found >= 0) return found;
    let sum = 0;
    for (let i = 0; i < uri.length; i++) sum += uri.charCodeAt(i);
    return sum % DEMO_TRACKS.length;
  }

  private getCover(key: string, colors: string[], style: CoverStyle, variant = 0): string {
    const cached = this.coverCache.get(key);
    if (cached) return cached;
    const url = generateAbstractCoverDataUrl(colors, style, variant);
    if (url) {
      this.coverCache.set(key, url);
    }
    return url;
  }

  private getAvatar(): string {
    if (!this.avatarDataUrl) {
      this.avatarDataUrl = generateAvatarDataUrl();
    }
    return this.avatarDataUrl;
  }

  private toSpotifyItem(track: DemoTrack, customId?: string): SpotifyItem {
    return {
      kind: 'track',
      uri: track.uri,
      id: customId ?? track.id,
      title: track.title,
      artist: track.artist,
      artistId: track.artistId,
      album: track.album,
      albumUri: track.albumUri,
      cover: this.getCover(track.id, track.colors, track.coverStyle, 0) || null,
      durationMs: track.durationMs,
      explicit: track.explicit,
    };
  }

  private buildAlbumsForTrack(track: DemoTrack): SpotifyAlbum[] {
    const baseYear = parseInt(track.year, 10) || 2025;
    const extras = [
      { suffix: 'remixes', name: `${track.album} (Sessions)`, year: String(baseYear), total: 6, variant: 1 },
      { suffix: 'early', name: `Archives ${baseYear - 1}`, year: String(baseYear - 1), total: 9, variant: 2 },
      { suffix: 'live', name: `En direct · Paris`, year: String(baseYear - 2), total: 7, variant: 3 },
      { suffix: 'ep', name: `Nocturnes EP`, year: String(baseYear - 3), total: 4, variant: 4 },
    ];

    const currentAlbum: SpotifyAlbum = {
      kind: 'album',
      id: track.albumId,
      name: track.album,
      artist: track.artist,
      year: track.year,
      cover: this.getCover(track.id, track.colors, track.coverStyle, 0) || null,
      uri: track.albumUri,
      totalTracks: 10,
      current: true,
    };

    const otherAlbums: SpotifyAlbum[] = extras.map((ex) => ({
      kind: 'album',
      id: `${track.albumId}-${ex.suffix}`,
      name: ex.name,
      artist: track.artist,
      year: ex.year,
      cover:
        this.getCover(`${track.albumId}-${ex.suffix}`, track.colors, track.coverStyle, ex.variant) ||
        null,
      uri: `spotify:album:${track.albumId}_${ex.suffix}`,
      totalTracks: ex.total,
      current: false,
    }));

    return [otherAlbums[0], otherAlbums[1], currentAlbum, otherAlbums[2], otherAlbums[3]];
  }

  private emitSpotifyAuth(): void {
    this.onMessage({
      type: 'spotifyAuth',
      connected: this.spotifyConnected,
      user: this.spotifyConnected ? 'Camille Laurent' : null,
      userImage: this.spotifyConnected ? this.getAvatar() : null,
      premium: this.spotifyConnected ? true : null,
      configured: this.spotifyConfigured,
      builtInApp: this.spotifyBuiltInApp,
      redirectUri: 'http://127.0.0.1:47801/callback',
      error: null,
    });
  }

  private emitPlayback(): void {
    const track = DEMO_TRACKS[this.trackIndex];
    this.onMessage({
      type: 'playback',
      shuffle: this.shuffle,
      repeat: this.repeat,
      liked: this.likedSet.has(track.uri),
      uri: track.uri,
      contextUri: this.contextUri,
    });
  }

  private emitQueue(): void {
    if (!this.spotifyConnected) {
      this.onMessage({ type: 'queue', items: [], current: null });
      return;
    }
    const current = this.toSpotifyItem(DEMO_TRACKS[this.trackIndex]);
    const items = this.queueIndices.map((idx, pos) =>
      this.toSpotifyItem(DEMO_TRACKS[idx % DEMO_TRACKS.length], `q-${pos}-${idx}`)
    );
    this.onMessage({
      type: 'queue',
      current,
      items,
    });
  }

  private handleGetDevices(requestId: string | null): void {
    if (!this.spotifyConnected) {
      this.onMessage({ type: 'devices', requestId, items: [] });
      return;
    }
    const items = this.devices.map((d) => ({ ...d }));
    window.setTimeout(() => {
      if (!this.running) return;
      this.onMessage({
        type: 'devices',
        requestId,
        items,
      });
    }, 80);
  }

  private handleTransferDevice(deviceId: string, requestId: string | null): void {
    if (!this.spotifyConnected) {
      this.onMessage({
        type: 'error',
        code: 'not_connected',
        message: 'Connecte Spotify dans les réglages.',
        action: 'transfer',
        requestId,
      });
      return;
    }
    const exists = this.devices.some((d) => d.id === deviceId);
    if (!exists) {
      this.onMessage({
        type: 'error',
        code: 'not_found',
        message: 'Appareil Spotify introuvable.',
        action: 'transfer',
        requestId,
      });
      return;
    }
    window.setTimeout(() => {
      if (!this.running) return;
      this.devices = this.devices.map((d) => ({
        ...d,
        active: d.id === deviceId,
      }));
      this.onMessage({
        type: 'spotifyDone',
        action: 'transfer',
        requestId,
      });
    }, 180);
  }

  private emitArtistAlbums(artistId?: string): void {
    if (!this.spotifyConnected) {
      this.onMessage({ type: 'artistAlbums', artist: null, artistId: null, albums: [] });
      return;
    }
    const track =
      (artistId ? DEMO_TRACKS.find((t) => t.artistId === artistId) : undefined) ??
      DEMO_TRACKS[this.trackIndex];
    this.onMessage({
      type: 'artistAlbums',
      artist: track.artist,
      artistId: track.artistId,
      albums: this.buildAlbumsForTrack(track),
    });
  }

  private handleSearch(rawQuery: string, requestId: string | null): void {
    const q = rawQuery.trim().toLowerCase();
    const tracks: SpotifyItem[] = DEMO_TRACKS.filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    ).map((t) => this.toSpotifyItem(t));

    // If query is specific and returns 0 exact matches, still include relaxed demo items so preview stays rich
    const finalTracks =
      tracks.length > 0 ? tracks : DEMO_TRACKS.slice(0, 3).map((t) => this.toSpotifyItem(t));

    const albums: SpotifyAlbum[] = DEMO_TRACKS.filter(
      (t) => !q || t.album.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
    ).map((t) => ({
      kind: 'album',
      id: t.albumId,
      name: t.album,
      artist: t.artist,
      year: t.year,
      cover: this.getCover(t.id, t.colors, t.coverStyle, 0) || null,
      uri: t.albumUri,
      totalTracks: 10,
      current: t.id === DEMO_TRACKS[this.trackIndex].id,
    }));

    const artists: SpotifyArtist[] = DEMO_TRACKS.filter(
      (t) => !q || t.artist.toLowerCase().includes(q) || t.title.toLowerCase().includes(q)
    ).map((t) => ({
      kind: 'artist',
      id: t.artistId,
      name: t.artist,
      image: this.getCover(t.id, t.colors, t.coverStyle, 1) || null,
      uri: `spotify:artist:${t.artistId}`,
    }));

    const playlists: SpotifyPlaylist[] = FAKE_PLAYLIST_METAS.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || p.owner.toLowerCase().includes(q)
    ).map((p) => ({
      kind: 'playlist',
      id: p.id,
      name: p.name,
      owner: p.owner,
      cover: this.getCover(p.id, p.colors, p.style, 2) || null,
      trackCount: p.total,
      uri: p.uri,
    }));

    const bestMatch = finalTracks[0] ?? albums[0] ?? artists[0] ?? playlists[0] ?? null;

    window.setTimeout(() => {
      if (!this.running) return;
      this.onMessage({
        type: 'searchResults',
        requestId,
        query: rawQuery,
        tracks: finalTracks.slice(0, 10),
        albums: albums.slice(0, 10),
        artists: artists.slice(0, 10),
        playlists: playlists.slice(0, 10),
        bestMatch,
      });
    }, 120);
  }

  private handleGetPlaylists(requestId: string | null): void {
    const likedPlaylist: SpotifyPlaylist = {
      kind: 'playlist',
      id: 'liked',
      name: 'Titres likés',
      owner: 'Camille Laurent',
      cover: null,
      trackCount: this.likedSet.size,
      uri: LIKED_TRACKS_URI,
    };
    const items: SpotifyPlaylist[] = [
      likedPlaylist,
      ...FAKE_PLAYLIST_METAS.map((p) => ({
        kind: 'playlist' as const,
        id: p.id,
        name: p.name,
        owner: p.owner,
        cover: this.getCover(p.id, p.colors, p.style, 2) || null,
        trackCount: p.total,
        uri: p.uri,
      })),
    ];
    window.setTimeout(() => {
      if (!this.running) return;
      this.onMessage({
        type: 'playlists',
        requestId,
        items,
      });
    }, 80);
  }

  private handleGetTracks(uri: string, offset: number, requestId: string | null): void {
    if (isLikedTracksUri(uri)) {
      const likedTracks = DEMO_TRACKS.filter((t) => this.likedSet.has(t.uri));
      const safeOffset = Math.max(0, offset);
      const pageSize = 5;
      const slice = likedTracks.slice(safeOffset, safeOffset + pageSize);
      const items: SpotifyItem[] = slice.map((t, i) =>
        this.toSpotifyItem(t, `liked-${safeOffset + i}`)
      );
      window.setTimeout(() => {
        if (!this.running) return;
        this.onMessage({
          type: 'tracks',
          requestId,
          uri: LIKED_TRACKS_URI,
          title: 'Titres likés',
          subtitle: `Camille Laurent · ${likedTracks.length} titre${likedTracks.length > 1 ? 's' : ''}`,
          cover: null,
          items,
          total: likedTracks.length,
          offset: safeOffset,
          hasMore: safeOffset + slice.length < likedTracks.length,
        });
      }, 100);
      return;
    }

    const pageSize = 5;
    const pl = FAKE_PLAYLIST_METAS.find((p) => p.uri === uri);
    let title = 'Album';
    let subtitle = '';
    let cover: string | null = null;
    let total = 8;

    if (pl) {
      title = pl.name;
      subtitle = `${pl.owner} · ${pl.total} titres`;
      cover = this.getCover(pl.id, pl.colors, pl.style, 2) || null;
      total = pl.total;
    } else {
      const matched =
        DEMO_TRACKS.find((t) => uri.includes(t.albumId)) ?? DEMO_TRACKS[this.trackIndex];
      title = uri.includes('_sessions') || uri.includes('-remixes')
        ? `${matched.album} (Sessions)`
        : matched.album;
      subtitle = `${matched.artist} · ${matched.year}`;
      cover = this.getCover(matched.id, matched.colors, matched.coverStyle, 0) || null;
      total = 8;
    }

    const safeOffset = Math.max(0, offset);
    const count = Math.min(pageSize, Math.max(0, total - safeOffset));
    const items: SpotifyItem[] = [];
    for (let i = 0; i < count; i++) {
      const idx = (safeOffset + i) % DEMO_TRACKS.length;
      const t = DEMO_TRACKS[idx];
      items.push({
        ...this.toSpotifyItem(t, `${uri}-${safeOffset + i}`),
        title:
          safeOffset + i >= DEMO_TRACKS.length
            ? `${t.title} (Reprise ${Math.floor((safeOffset + i) / DEMO_TRACKS.length) + 1})`
            : t.title,
      });
    }

    window.setTimeout(() => {
      if (!this.running) return;
      this.onMessage({
        type: 'tracks',
        requestId,
        uri,
        title,
        subtitle,
        cover,
        items,
        total,
        offset: safeOffset,
        hasMore: safeOffset + count < total,
      });
    }, 100);
  }

  private handleGetRecent(requestId: string | null): void {
    if (!this.spotifyConnected) {
      window.setTimeout(() => {
        if (!this.running) return;
        this.onMessage({
          type: 'error',
          message: 'Spotify n’est pas connecté.',
          code: 'not_connected',
          action: 'getRecent',
          requestId,
        });
      }, 60);
      return;
    }

    const items: SpotifyItem[] = [];
    for (let i = 0; i < 12; i++) {
      const idx = (this.trackIndex - i + DEMO_TRACKS.length * 4) % DEMO_TRACKS.length;
      const t = DEMO_TRACKS[idx];
      items.push({
        ...this.toSpotifyItem(t, `recent-${i}-${t.id}`),
        title:
          i >= DEMO_TRACKS.length
            ? `${t.title} (Session ${Math.floor(i / DEMO_TRACKS.length) + 1})`
            : t.title,
      });
    }

    window.setTimeout(() => {
      if (!this.running) return;
      this.onMessage({
        type: 'recent',
        requestId,
        items,
      });
    }, 90);
  }

  private handleGetArtist(rawArtistId: string, rawUri: string, requestId: string | null): void {
    const idFromUri = rawUri.startsWith('spotify:artist:')
      ? rawUri.slice('spotify:artist:'.length)
      : '';
    const targetId = rawArtistId.trim() || idFromUri.trim();

    const matched =
      (targetId ? DEMO_TRACKS.find((t) => t.artistId === targetId) : undefined) ??
      DEMO_TRACKS[this.trackIndex];

    const genreMap: Record<string, string[]> = {
      'art-solene': ['Électro pop', 'Synthwave'],
      'art-nord': ['Ambient', 'Électronique'],
      'art-emile': ['Down-tempo', 'Lo-fi'],
      'art-clara': ['Dream pop', 'Indie français'],
      'art-marais': ['Analogique', 'Chillwave'],
    };
    const genres = genreMap[matched.artistId] ?? ['Électro', 'Pop française'];

    const artistImage =
      this.getCover(`artist-${matched.artistId}`, matched.colors, matched.coverStyle, 3) || null;

    const artist: SpotifyArtist = {
      kind: 'artist',
      id: matched.artistId,
      name: matched.artist,
      image: artistImage,
      uri: `spotify:artist:${matched.artistId}`,
    };

    const topTrackSuffixes = [
      '',
      ' (Version Acoustique)',
      ' (Remix Nocturne)',
      ' (Live · Paris)',
      ' (Édit Radio)',
      ' (Slowed)',
      ' (Session Analogique)',
      ' (Part II)',
      ' (Instrumental)',
      ' (Outro)',
    ];

    const topTracks: SpotifyItem[] = Array.from({ length: 10 }, (_, idx) => {
      const sourceTrack =
        idx < 2 ? matched : DEMO_TRACKS[(this.trackIndex + idx) % DEMO_TRACKS.length];
      return {
        kind: 'track',
        uri: sourceTrack.uri,
        id: `${matched.artistId}-top-${idx}`,
        title: `${idx === 0 ? matched.title : sourceTrack.title}${topTrackSuffixes[idx] ?? ''}`,
        artist: matched.artist,
        artistId: matched.artistId,
        album: sourceTrack.album,
        albumUri: sourceTrack.albumUri,
        cover: this.getCover(sourceTrack.id, sourceTrack.colors, sourceTrack.coverStyle, 0) || null,
        durationMs: Math.max(95000, sourceTrack.durationMs + ((idx * 17000) % 45000) - 18000),
        explicit: idx === 2 ? true : sourceTrack.explicit,
      };
    });

    const baseAlbums = this.buildAlbumsForTrack(matched);
    const baseYear = parseInt(matched.year, 10) || 2025;
    const extraAlbum: SpotifyAlbum = {
      kind: 'album',
      id: `${matched.albumId}-acoustic`,
      name: `Single · ${matched.title.split('(')[0].trim()}`,
      artist: matched.artist,
      year: String(baseYear - 4),
      cover:
        this.getCover(`${matched.albumId}-acoustic`, matched.colors, matched.coverStyle, 2) ||
        null,
      uri: `spotify:album:${matched.albumId}_acoustic`,
      totalTracks: 2,
      current: false,
    };
    const albums: SpotifyAlbum[] = [...baseAlbums, extraAlbum];

    window.setTimeout(() => {
      if (!this.running) return;
      this.onMessage({
        type: 'artistPage',
        requestId,
        artist,
        genres,
        topTracks,
        albums,
      });
    }, 140);
  }

  private emitCurrentTrack(immediateLyrics: boolean): void {
    const track = DEMO_TRACKS[this.trackIndex];
    const cover = this.getCover(track.id, track.colors, track.coverStyle, 0) || null;

    this.onMessage({
      type: 'track',
      title: track.title,
      artist: track.artist,
      album: track.album,
      cover,
      durationMs: track.durationMs,
      source: 'spotify-demo',
    });

    this.emitPalette();
    this.emitSources();
    this.emitVideo();

    if (this.spotifyConnected) {
      this.emitPlayback();
      this.emitQueue();
      this.emitArtistAlbums();
    }

    if (this.lyricsTimer !== null) {
      window.clearTimeout(this.lyricsTimer);
      this.lyricsTimer = null;
    }

    this.onMessage({
      type: 'lyrics',
      synced: false,
      instrumental: false,
      offsetMs: 0,
      lrclibId: null,
      custom: false,
      lines: [],
    });

    this.emitState();

    const delay = immediateLyrics ? 650 : 1000;
    const expectedIndex = this.trackIndex;
    this.lyricsTimer = window.setTimeout(() => {
      if (!this.running || this.trackIndex !== expectedIndex) return;
      this.emitActiveLyrics();
    }, delay);
  }

  private getDefaultLrclibId(trackIndex: number): number {
    return 1000 + trackIndex * 10 + 1;
  }

  private buildLyricsCandidatesForTrack(trackIndex: number): Array<{
    meta: LyricsCandidate;
    lines: LyricsLine[];
  }> {
    const track = DEMO_TRACKS[trackIndex];
    const baseId = 1000 + trackIndex * 10;
    const baseLines: LyricsLine[] =
      track.lines.length > 0
        ? track.lines
        : [
            { timeMs: 1500, text: 'Une poussière chaude flotte dans le rayon' },
            { timeMs: 5600, text: 'Les dunes s’apaisent quand tombe le vent' },
            { timeMs: 10200, text: 'L’orgue analogique réchauffe le silence' },
            { timeMs: 15000, text: 'On marche sans trace sur le sable d’or' },
          ];
    const previewFromLines = (ls: LyricsLine[]) =>
      ls
        .map((l) => l.text.trim())
        .filter(Boolean)
        .slice(0, 2)
        .join(' / ');

    const isInst = Boolean(track.instrumental);
    const v1Lines = isInst ? [] : baseLines.map((l) => ({ ...l }));
    const v2Lines = baseLines.map((l, i) => ({
      timeMs: l.timeMs >= 0 ? l.timeMs + 1000 : 2000 + i * 4200,
      text: l.text,
    }));
    const v3Lines = baseLines.map((l) => ({ timeMs: -1, text: l.text }));

    return [
      {
        meta: {
          id: baseId + 1,
          title: track.title,
          artist: track.artist,
          album: track.album,
          durationMs: track.durationMs,
          synced: !isInst && track.synced,
          instrumental: isInst,
          preview: isInst ? '' : previewFromLines(v1Lines),
        },
        lines: v1Lines,
      },
      {
        meta: {
          id: baseId + 2,
          title: track.title,
          artist: track.artist,
          album: `${track.album} (Édition Deluxe)`,
          durationMs: track.durationMs + 2000,
          synced: true,
          instrumental: false,
          preview: previewFromLines(v2Lines),
        },
        lines: v2Lines,
      },
      {
        meta: {
          id: baseId + 3,
          title: track.title,
          artist: track.artist,
          album: `${track.album} (Single)`,
          durationMs: track.durationMs + 5000,
          synced: false,
          instrumental: false,
          preview: previewFromLines(v3Lines),
        },
        lines: v3Lines,
      },
    ];
  }

  private emitActiveLyrics(): void {
    const track = DEMO_TRACKS[this.trackIndex];
    const offsetMs = this.lyricsOffsets.get(track.id) ?? 0;
    const picked = this.pickedLyrics.get(track.id);
    const synced = picked ? picked.synced : track.synced;
    const instrumental = picked ? picked.instrumental : Boolean(track.instrumental);
    const rawLines = picked ? picked.lines : track.lines;
    const lrclibId = picked ? picked.id : this.getDefaultLrclibId(this.trackIndex);
    const custom = Boolean(picked);
    const shiftedLines: LyricsLine[] = instrumental
      ? []
      : rawLines.map((l) => ({
          timeMs: synced && l.timeMs >= 0 ? Math.max(0, l.timeMs + offsetMs) : l.timeMs,
          text: l.text,
        }));

    this.onMessage({
      type: 'lyrics',
      synced,
      instrumental,
      offsetMs,
      lrclibId,
      custom,
      lines: shiftedLines,
    });
  }

  private handleLyricsAction(msg: Extract<EngineOutgoingMessage, { type: 'lyrics' }>): void {
    const track = DEMO_TRACKS[this.trackIndex];
    switch (msg.action) {
      case 'offset': {
        const clamped = Math.min(15000, Math.max(-15000, Math.round(msg.offsetMs)));
        this.lyricsOffsets.set(track.id, clamped);
        this.emitActiveLyrics();
        break;
      }
      case 'search': {
        const reqId = msg.requestId ?? null;
        const query =
          typeof msg.query === 'string' && msg.query.trim().length > 0
            ? msg.query.trim()
            : `${track.artist} ${track.title}`;
        const candidates = this.buildLyricsCandidatesForTrack(this.trackIndex).map((c) => c.meta);
        window.setTimeout(() => {
          if (!this.running) return;
          this.onMessage({
            type: 'lyricsResults',
            requestId: reqId,
            query,
            items: candidates,
          });
        }, 120);
        break;
      }
      case 'pick': {
        const candidates = this.buildLyricsCandidatesForTrack(this.trackIndex);
        const match = candidates.find((c) => c.meta.id === msg.id);
        if (match) {
          this.pickedLyrics.set(track.id, {
            id: match.meta.id,
            synced: match.meta.synced,
            instrumental: match.meta.instrumental,
            lines: match.lines,
          });
          this.lyricsOffsets.set(track.id, 0);
          this.emitActiveLyrics();
        }
        break;
      }
      case 'reset': {
        this.pickedLyrics.delete(track.id);
        this.lyricsOffsets.set(track.id, 0);
        this.emitActiveLyrics();
        break;
      }
    }
  }

  private emitState(): void {
    this.lastStateSentAt = performance.now();
    this.onMessage({
      type: 'state',
      playing: this.playing,
      positionMs: Math.round(this.positionMs),
    });
  }

  private tick(): void {
    if (!this.running) return;
    const now = performance.now();
    const dt = now - this.lastTickTime;
    this.lastTickTime = now;

    if (!this.playing) {
      return;
    }

    this.positionMs += dt;
    const currentTrack = DEMO_TRACKS[this.trackIndex];

    if (this.positionMs >= currentTrack.durationMs) {
      if (this.repeat === 'track') {
        this.positionMs = 0;
        this.lastBeatIndex = -1;
        this.emitState();
      } else {
        this.handleCommandMessage({ type: 'command', action: 'next' });
      }
      return;
    }

    if (now - this.lastStateSentAt >= 1000) {
      this.emitState();
    }

    const cyclePos = this.positionMs % 30000;
    const inCalmSilentSection = cyclePos >= 22000;
    if (inCalmSilentSection) {
      return;
    }

    if (now - this.lastBeatSentAt >= 15) {
      this.lastBeatSentAt = now;
      const beatPeriodMs = 500;
      const beatIndex = Math.floor(this.positionMs / beatPeriodMs);
      const beatPhase = (this.positionMs % beatPeriodMs) / beatPeriodMs;
      const onset = beatIndex !== this.lastBeatIndex;
      this.lastBeatIndex = beatIndex;

      const kickDecay = Math.exp(-beatPhase * 5.2);
      const bass = Math.min(1, Math.max(0, 0.14 + kickDecay * 0.78));
      const energyWave =
        0.48 + 0.22 * Math.sin(this.positionMs * 0.0014) + (Math.random() - 0.5) * 0.08;
      const energy = Math.min(1, Math.max(0.1, energyWave * 0.65 + bass * 0.35));

      this.onMessage({
        type: 'beat',
        energy,
        bass,
        onset,
      });
    }
  }
}
