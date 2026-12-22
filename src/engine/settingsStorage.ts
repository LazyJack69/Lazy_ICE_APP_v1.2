import type {
  AppBackground,
  AppBlockId,
  AppCarouselPosition,
  AppLayout,
  AppLayoutOverrides,
  AppMode,
  AppPanel,
  AppPanelSize,
  AppPlayerSize,
  AppView,
  ClockColor,
  ClockFormat,
  ClockPosition,
  ClockSize,
  ClockStyle,
  DesktopLyricsFont,
  DesktopLyricsLayout,
  DesktopLyricsPosition,
  DesktopLyricsSize,
  DesktopLyricsStyle,
  DesktopWallpaper,
  HaloPlacement,
  HaloScreen,
  HaloStyle,
  HaloVisibility,
  LyricsSize,
  Settings,
} from './types';

export const SETTINGS_STORAGE_KEY = 'lazyice.settings';
export const CURRENT_SETTINGS_VERSION = 3;

export const DEFAULT_SETTINGS: Settings = {
  settingsVersion: CURRENT_SETTINGS_VERSION,
  mode: 'app',
  app: {
    background: 'artwork',
    halo: true,
    clock: true,
    lyrics: true,
    autoHide: true,
    startFullscreen: false,
    view: 'covers',
    panel: 'queue',
    panelOpen: true,
    panelCollapsed: false,
    panelSize: 'medium',
    carousel: {
      position: 'center',
      size: 100,
      lyrics: true,
    },
    player: {
      size: 'medium',
    },
    focus: false,
    layout: {},
  },
  glass: {
    alwaysOnTop: false,
  },
  halo: {
    enabled: true,
    intensity: 70,
    thickness: 50,
    beatReactive: true,
    style: 'classic',
    placement: 'all',
    screen: 'all',
    visibility: 'hideFullscreen',
    batterySaver: true,
    optimized: false,
    sensitivity: 60,
    reaction: 60,
    smoothness: 50,
    tail: 50,
    glow: 50,
    particles: 40,
  },
  player: {
    enabled: true,
    alwaysOnTop: true,
  },
  lyrics: {
    enabled: true,
    size: 'medium',
  },
  desktop: {
    screen: 'primary',
    clock: {
      enabled: true,
      format: '24h',
      showDate: true,
      showSeconds: false,
      size: 'large',
      position: 'left',
      color: 'white',
      style: 'glass',
      height: 160,
      weight: 200,
    },
    lyrics: {
      enabled: true,
      size: 'huge',
      position: 'center',
      color: 'artwork',
      uppercase: false,
      style: 'classic',
      font: 'rockwell',
      italic: false,
      layout: 'stack',
      accentWords: true,
      showTitle: true,
    },
    wallpaper: 'off',
  },
  colors: {
    useArtwork: true,
    primary: '#7fd3ff',
    secondary: null,
  },
  source: 'auto',
  video: {
    enabled: false,
    artistFallback: true,
  },
  playback: {
    radio: true,
  },
  logo: {
    color: null,
  },
};

function clampNumber(value: unknown, fallback: number, min = 0, max = 100): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

function sanitizeLyricsSize(value: unknown, fallback: LyricsSize): LyricsSize {
  if (value === 'small' || value === 'medium' || value === 'large') {
    return value;
  }
  return fallback;
}

function sanitizeAppMode(value: unknown, fallback: AppMode): AppMode {
  if (value === 'app' || value === 'glass' || value === 'mini') {
    return value;
  }
  return fallback;
}

function sanitizeAppBackground(value: unknown, fallback: AppBackground): AppBackground {
  if (value === 'artwork' || value === 'wallpaper' || value === 'dark' || value === 'video') {
    return value;
  }
  return fallback;
}

function sanitizeAppView(value: unknown, fallback: AppView): AppView {
  if (value === 'covers' || value === 'lyrics') {
    return value;
  }
  return fallback;
}

function sanitizeAppPanel(value: unknown, fallback: AppPanel): AppPanel {
  if (value === 'queue' || value === 'context' || value === 'recent') {
    return value;
  }
  return fallback;
}

function sanitizeAppPanelSize(value: unknown, fallback: AppPanelSize): AppPanelSize {
  if (value === 'small' || value === 'medium' || value === 'large') {
    return value;
  }
  return fallback;
}

function sanitizeAppCarouselPosition(
  value: unknown,
  fallback: AppCarouselPosition
): AppCarouselPosition {
  if (value === 'top' || value === 'center' || value === 'bottom') {
    return value;
  }
  return fallback;
}

function sanitizeAppPlayerSize(value: unknown, fallback: AppPlayerSize): AppPlayerSize {
  if (value === 'small' || value === 'medium' || value === 'large') {
    return value;
  }
  return fallback;
}

export function needsSettingsMigration(input: unknown): boolean {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const ver = raw.settingsVersion;
  return typeof ver !== 'number' || !Number.isFinite(ver) || ver < CURRENT_SETTINGS_VERSION;
}

const VALID_HALO_STYLES: ReadonlySet<HaloStyle> = new Set([
  'classic',
  'snakes',
  'lava',
  'hearts',
  'snow',
  'fire',
  'fireworks',
]);

function sanitizeHaloStyle(value: unknown, fallback: HaloStyle): HaloStyle {
  if (typeof value === 'string' && VALID_HALO_STYLES.has(value as HaloStyle)) {
    return value as HaloStyle;
  }
  return fallback;
}

function sanitizeHaloPlacement(value: unknown, fallback: HaloPlacement): HaloPlacement {
  if (value === 'all' || value === 'bottom' || value === 'top' || value === 'corners') {
    return value;
  }
  return fallback;
}

function sanitizeHaloScreen(value: unknown, fallback: HaloScreen): HaloScreen {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  return fallback;
}

function sanitizeHaloVisibility(value: unknown, fallback: HaloVisibility): HaloVisibility {
  if (value === 'always' || value === 'hideFullscreen' || value === 'desktopOnly') {
    return value;
  }
  return fallback;
}

function sanitizeClockFormat(value: unknown, fallback: ClockFormat): ClockFormat {
  if (value === '24h' || value === '12h') {
    return value;
  }
  return fallback;
}

function sanitizeClockSize(value: unknown, fallback: ClockSize): ClockSize {
  if (value === 'medium' || value === 'large' || value === 'huge') {
    return value;
  }
  return fallback;
}

function isValidClockPosition(value: unknown): value is ClockPosition {
  return value === 'left' || value === 'top' || value === 'center' || value === 'bottom';
}

function sanitizeClockPosition(value: unknown, fallback: ClockPosition): ClockPosition {
  if (isValidClockPosition(value)) {
    return value;
  }
  return fallback;
}

function sanitizeClockStyle(value: unknown, fallback: ClockStyle): ClockStyle {
  if (value === 'thin' || value === 'glass') {
    return value;
  }
  return fallback;
}

function sanitizeClockColor(value: unknown, fallback: ClockColor): ClockColor {
  if (value === 'white' || value === 'artwork') {
    return value;
  }
  return fallback;
}

function sanitizeDesktopLyricsSize(
  value: unknown,
  fallback: DesktopLyricsSize
): DesktopLyricsSize {
  if (value === 'large' || value === 'huge' || value === 'giant') {
    return value;
  }
  return fallback;
}

function sanitizeDesktopLyricsPosition(
  value: unknown,
  fallback: DesktopLyricsPosition
): DesktopLyricsPosition {
  if (value === 'top' || value === 'center' || value === 'bottom') {
    return value;
  }
  return fallback;
}

const VALID_DESKTOP_LYRICS_STYLES: ReadonlySet<DesktopLyricsStyle> = new Set([
  'classic',
  'fisheye',
  'spread',
  'karaoke',
  'typewriter',
  'neon',
  'echo',
  'glitch',
  'cinema',
]);

function sanitizeDesktopLyricsStyle(
  value: unknown,
  fallback: DesktopLyricsStyle
): DesktopLyricsStyle {
  if (typeof value === 'string' && VALID_DESKTOP_LYRICS_STYLES.has(value as DesktopLyricsStyle)) {
    return value as DesktopLyricsStyle;
  }
  return fallback;
}

const VALID_DESKTOP_LYRICS_FONTS: ReadonlySet<DesktopLyricsFont> = new Set([
  'segoe',
  'rockwell',
  'bodoni',
  'baskerville',
  'georgia',
  'cooper',
  'century',
  'bookman',
]);

function isValidDesktopLyricsFont(value: unknown): value is DesktopLyricsFont {
  return typeof value === 'string' && VALID_DESKTOP_LYRICS_FONTS.has(value as DesktopLyricsFont);
}

function sanitizeDesktopLyricsFont(
  value: unknown,
  fallback: DesktopLyricsFont
): DesktopLyricsFont {
  if (isValidDesktopLyricsFont(value)) {
    return value;
  }
  return fallback;
}

function sanitizeDesktopLyricsLayout(
  value: unknown,
  fallback: DesktopLyricsLayout
): DesktopLyricsLayout {
  if (value === 'line' || value === 'stack') {
    return value;
  }
  return fallback;
}

function sanitizeDesktopWallpaper(
  value: unknown,
  fallback: DesktopWallpaper
): DesktopWallpaper {
  if (value === 'off' || value === 'artwork' || value === 'video') {
    return value;
  }
  return fallback;
}

export function computeVideoEnabled(
  settings: Pick<Settings, 'mode' | 'app' | 'desktop'>
): boolean {
  return (
    (settings.mode === 'app' && settings.app.background === 'video') ||
    (settings.mode !== 'app' && settings.desktop.wallpaper === 'video')
  );
}

export function withComputedVideoEnabled(settings: Settings): Settings {
  const enabled = computeVideoEnabled(settings);
  if (settings.video.enabled === enabled) {
    return settings;
  }
  return {
    ...settings,
    video: {
      ...settings.video,
      enabled,
    },
  };
}

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (HEX_COLOR_RE.test(trimmed)) {
      return trimmed.toLowerCase();
    }
  }
  return fallback;
}

function sanitizeNullableHexColor(value: unknown, fallback: string | null): string | null {
  if (value === null) {
    return null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (HEX_COLOR_RE.test(trimmed)) {
      return trimmed.toLowerCase();
    }
  }
  return fallback;
}

function sanitizeLogoColor(value: unknown): null | 'artwork' | string {
  if (value === null || value === undefined) {
    return null;
  }
  if (value === 'artwork') {
    return 'artwork';
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (HEX_COLOR_RE.test(trimmed)) {
      return trimmed.toUpperCase();
    }
  }
  return null;
}

function sanitizeSource(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  return fallback;
}

export function normalizeSettingsWithMigration(input: unknown): {
  settings: Settings;
  migrated: boolean;
} {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const appRaw = (typeof raw.app === 'object' && raw.app !== null ? raw.app : {}) as Record<string, unknown>;
  const glassRaw = (typeof raw.glass === 'object' && raw.glass !== null ? raw.glass : {}) as Record<string, unknown>;
  const haloRaw = (typeof raw.halo === 'object' && raw.halo !== null ? raw.halo : {}) as Record<string, unknown>;
  const playerRaw = (typeof raw.player === 'object' && raw.player !== null ? raw.player : {}) as Record<string, unknown>;
  const lyricsRaw = (typeof raw.lyrics === 'object' && raw.lyrics !== null ? raw.lyrics : {}) as Record<string, unknown>;
  const desktopRaw = (typeof raw.desktop === 'object' && raw.desktop !== null ? raw.desktop : {}) as Record<string, unknown>;
  const desktopClockRaw = (
    typeof desktopRaw.clock === 'object' && desktopRaw.clock !== null ? desktopRaw.clock : {}
  ) as Record<string, unknown>;
  const desktopLyricsRaw = (
    typeof desktopRaw.lyrics === 'object' && desktopRaw.lyrics !== null ? desktopRaw.lyrics : {}
  ) as Record<string, unknown>;
  const colorsRaw = (
    typeof raw.colors === 'object' && raw.colors !== null ? raw.colors : {}
  ) as Record<string, unknown>;
  const videoRaw = (
    typeof raw.video === 'object' && raw.video !== null ? raw.video : {}
  ) as Record<string, unknown>;
  const playbackRaw = (
    typeof raw.playback === 'object' && raw.playback !== null ? raw.playback : {}
  ) as Record<string, unknown>;
  const logoRaw = (
    typeof raw.logo === 'object' && raw.logo !== null ? raw.logo : {}
  ) as Record<string, unknown>;

  const rawVer =
    typeof raw.settingsVersion === 'number' && Number.isFinite(raw.settingsVersion)
      ? raw.settingsVersion
      : 0;
  const shouldMigrateV2 = rawVer < 2;
  const shouldMigrateV3 = rawVer < 3;
  const shouldMigrate = shouldMigrateV2 || shouldMigrateV3;

  const appCarouselRaw = (
    typeof appRaw.carousel === 'object' && appRaw.carousel !== null ? appRaw.carousel : {}
  ) as Record<string, unknown>;
  const appPlayerRaw = (
    typeof appRaw.player === 'object' && appRaw.player !== null ? appRaw.player : {}
  ) as Record<string, unknown>;

  const settings: Settings = {
    ...raw,
    settingsVersion: CURRENT_SETTINGS_VERSION,
    mode: shouldMigrateV2 ? 'app' : sanitizeAppMode(raw.mode, DEFAULT_SETTINGS.mode),
    app: {
      ...appRaw,
      background: sanitizeAppBackground(appRaw.background, DEFAULT_SETTINGS.app.background),
      halo: typeof appRaw.halo === 'boolean' ? appRaw.halo : DEFAULT_SETTINGS.app.halo,
      clock: typeof appRaw.clock === 'boolean' ? appRaw.clock : DEFAULT_SETTINGS.app.clock,
      lyrics: typeof appRaw.lyrics === 'boolean' ? appRaw.lyrics : DEFAULT_SETTINGS.app.lyrics,
      autoHide:
        typeof appRaw.autoHide === 'boolean' ? appRaw.autoHide : DEFAULT_SETTINGS.app.autoHide,
      startFullscreen:
        typeof appRaw.startFullscreen === 'boolean'
          ? appRaw.startFullscreen
          : DEFAULT_SETTINGS.app.startFullscreen,
      view: sanitizeAppView(appRaw.view, DEFAULT_SETTINGS.app.view),
      panel: sanitizeAppPanel(appRaw.panel, DEFAULT_SETTINGS.app.panel),
      panelOpen:
        typeof appRaw.panelOpen === 'boolean' ? appRaw.panelOpen : DEFAULT_SETTINGS.app.panelOpen,
      panelCollapsed:
        typeof appRaw.panelCollapsed === 'boolean'
          ? appRaw.panelCollapsed
          : DEFAULT_SETTINGS.app.panelCollapsed,
      panelSize: sanitizeAppPanelSize(appRaw.panelSize, DEFAULT_SETTINGS.app.panelSize),
      carousel: {
        position: sanitizeAppCarouselPosition(
          appCarouselRaw.position,
          DEFAULT_SETTINGS.app.carousel.position
        ),
        size: Math.round(
          clampNumber(appCarouselRaw.size, DEFAULT_SETTINGS.app.carousel.size, 70, 130)
        ),
        lyrics:
          typeof appCarouselRaw.lyrics === 'boolean'
            ? appCarouselRaw.lyrics
            : DEFAULT_SETTINGS.app.carousel.lyrics,
      },
      player: {
        size: sanitizeAppPlayerSize(appPlayerRaw.size, DEFAULT_SETTINGS.app.player.size),
      },
      focus: typeof appRaw.focus === 'boolean' ? appRaw.focus : DEFAULT_SETTINGS.app.focus,
      layout: sanitizeAppLayout(appRaw.layout),
    },
    glass: {
      ...glassRaw,
      alwaysOnTop:
        typeof glassRaw.alwaysOnTop === 'boolean'
          ? glassRaw.alwaysOnTop
          : DEFAULT_SETTINGS.glass.alwaysOnTop,
    },
    halo: {
      ...haloRaw,
      enabled: typeof haloRaw.enabled === 'boolean' ? haloRaw.enabled : DEFAULT_SETTINGS.halo.enabled,
      intensity: clampNumber(haloRaw.intensity, DEFAULT_SETTINGS.halo.intensity),
      thickness: clampNumber(haloRaw.thickness, DEFAULT_SETTINGS.halo.thickness),
      beatReactive:
        typeof haloRaw.beatReactive === 'boolean' ? haloRaw.beatReactive : DEFAULT_SETTINGS.halo.beatReactive,
      style: sanitizeHaloStyle(haloRaw.style, DEFAULT_SETTINGS.halo.style),
      placement: sanitizeHaloPlacement(haloRaw.placement, DEFAULT_SETTINGS.halo.placement),
      screen: sanitizeHaloScreen(haloRaw.screen, DEFAULT_SETTINGS.halo.screen),
      visibility: sanitizeHaloVisibility(haloRaw.visibility, DEFAULT_SETTINGS.halo.visibility),
      batterySaver:
        typeof haloRaw.batterySaver === 'boolean'
          ? haloRaw.batterySaver
          : DEFAULT_SETTINGS.halo.batterySaver,
      optimized:
        typeof haloRaw.optimized === 'boolean' ? haloRaw.optimized : DEFAULT_SETTINGS.halo.optimized,
      sensitivity: clampNumber(haloRaw.sensitivity, DEFAULT_SETTINGS.halo.sensitivity),
      reaction: clampNumber(haloRaw.reaction, DEFAULT_SETTINGS.halo.reaction),
      smoothness: clampNumber(haloRaw.smoothness, DEFAULT_SETTINGS.halo.smoothness),
      tail: clampNumber(haloRaw.tail, DEFAULT_SETTINGS.halo.tail),
      glow: clampNumber(haloRaw.glow, DEFAULT_SETTINGS.halo.glow),
      particles: clampNumber(haloRaw.particles, DEFAULT_SETTINGS.halo.particles),
    },
    player: {
      ...playerRaw,
      enabled: typeof playerRaw.enabled === 'boolean' ? playerRaw.enabled : DEFAULT_SETTINGS.player.enabled,
      alwaysOnTop:
        typeof playerRaw.alwaysOnTop === 'boolean' ? playerRaw.alwaysOnTop : DEFAULT_SETTINGS.player.alwaysOnTop,
    },
    lyrics: {
      ...lyricsRaw,
      enabled: typeof lyricsRaw.enabled === 'boolean' ? lyricsRaw.enabled : DEFAULT_SETTINGS.lyrics.enabled,
      size: sanitizeLyricsSize(lyricsRaw.size, DEFAULT_SETTINGS.lyrics.size),
    },
    desktop: {
      ...desktopRaw,
      screen: sanitizeHaloScreen(desktopRaw.screen, DEFAULT_SETTINGS.desktop.screen),
      clock: {
        ...desktopClockRaw,
        enabled:
          typeof desktopClockRaw.enabled === 'boolean'
            ? desktopClockRaw.enabled
            : DEFAULT_SETTINGS.desktop.clock.enabled,
        format: sanitizeClockFormat(desktopClockRaw.format, DEFAULT_SETTINGS.desktop.clock.format),
        showDate:
          typeof desktopClockRaw.showDate === 'boolean'
            ? desktopClockRaw.showDate
            : DEFAULT_SETTINGS.desktop.clock.showDate,
        showSeconds:
          typeof desktopClockRaw.showSeconds === 'boolean'
            ? desktopClockRaw.showSeconds
            : DEFAULT_SETTINGS.desktop.clock.showSeconds,
        size: sanitizeClockSize(desktopClockRaw.size, DEFAULT_SETTINGS.desktop.clock.size),
        position: shouldMigrateV3
          ? isValidClockPosition(desktopClockRaw.position)
            ? desktopClockRaw.position
            : DEFAULT_SETTINGS.desktop.clock.position
          : sanitizeClockPosition(
              desktopClockRaw.position,
              DEFAULT_SETTINGS.desktop.clock.position
            ),
        color: sanitizeClockColor(desktopClockRaw.color, DEFAULT_SETTINGS.desktop.clock.color),
        style: sanitizeClockStyle(desktopClockRaw.style, DEFAULT_SETTINGS.desktop.clock.style),
        height: clampNumber(
          desktopClockRaw.height,
          DEFAULT_SETTINGS.desktop.clock.height,
          100,
          220
        ),
        weight: clampNumber(
          desktopClockRaw.weight,
          DEFAULT_SETTINGS.desktop.clock.weight,
          100,
          500
        ),
      },
      lyrics: {
        ...desktopLyricsRaw,
        enabled:
          typeof desktopLyricsRaw.enabled === 'boolean'
            ? desktopLyricsRaw.enabled
            : DEFAULT_SETTINGS.desktop.lyrics.enabled,
        size: sanitizeDesktopLyricsSize(
          desktopLyricsRaw.size,
          DEFAULT_SETTINGS.desktop.lyrics.size
        ),
        position: sanitizeDesktopLyricsPosition(
          desktopLyricsRaw.position,
          DEFAULT_SETTINGS.desktop.lyrics.position
        ),
        color: sanitizeClockColor(desktopLyricsRaw.color, DEFAULT_SETTINGS.desktop.lyrics.color),
        uppercase:
          typeof desktopLyricsRaw.uppercase === 'boolean'
            ? desktopLyricsRaw.uppercase
            : DEFAULT_SETTINGS.desktop.lyrics.uppercase,
        style: sanitizeDesktopLyricsStyle(
          desktopLyricsRaw.style,
          DEFAULT_SETTINGS.desktop.lyrics.style
        ),
        font: shouldMigrateV3
          ? isValidDesktopLyricsFont(desktopLyricsRaw.font)
            ? desktopLyricsRaw.font
            : DEFAULT_SETTINGS.desktop.lyrics.font
          : sanitizeDesktopLyricsFont(desktopLyricsRaw.font, DEFAULT_SETTINGS.desktop.lyrics.font),
        italic:
          typeof desktopLyricsRaw.italic === 'boolean'
            ? desktopLyricsRaw.italic
            : DEFAULT_SETTINGS.desktop.lyrics.italic,
        layout: sanitizeDesktopLyricsLayout(
          desktopLyricsRaw.layout,
          DEFAULT_SETTINGS.desktop.lyrics.layout
        ),
        accentWords:
          typeof desktopLyricsRaw.accentWords === 'boolean'
            ? desktopLyricsRaw.accentWords
            : DEFAULT_SETTINGS.desktop.lyrics.accentWords,
        showTitle:
          typeof desktopLyricsRaw.showTitle === 'boolean'
            ? desktopLyricsRaw.showTitle
            : DEFAULT_SETTINGS.desktop.lyrics.showTitle,
      },
      wallpaper: sanitizeDesktopWallpaper(
        desktopRaw.wallpaper,
        DEFAULT_SETTINGS.desktop.wallpaper
      ),
    },
    colors: {
      ...colorsRaw,
      useArtwork:
        typeof colorsRaw.useArtwork === 'boolean'
          ? colorsRaw.useArtwork
          : DEFAULT_SETTINGS.colors.useArtwork,
      primary: sanitizeHexColor(colorsRaw.primary, DEFAULT_SETTINGS.colors.primary),
      secondary: sanitizeNullableHexColor(colorsRaw.secondary, DEFAULT_SETTINGS.colors.secondary),
    },
    source: sanitizeSource(raw.source, DEFAULT_SETTINGS.source),
    video: {
      ...videoRaw,
      enabled:
        typeof videoRaw.enabled === 'boolean' ? videoRaw.enabled : DEFAULT_SETTINGS.video.enabled,
      artistFallback:
        typeof videoRaw.artistFallback === 'boolean'
          ? videoRaw.artistFallback
          : DEFAULT_SETTINGS.video.artistFallback,
    },
    playback: {
      ...playbackRaw,
      radio:
        typeof playbackRaw.radio === 'boolean'
          ? playbackRaw.radio
          : DEFAULT_SETTINGS.playback.radio,
    },
    logo: {
      ...logoRaw,
      color: sanitizeLogoColor(logoRaw.color),
    },
  };

  return { settings, migrated: shouldMigrate };
}

export function normalizeSettings(input: unknown): Settings {
  return normalizeSettingsWithMigration(input).settings;
}

export function loadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw);
    const { settings: normalized, migrated } = normalizeSettingsWithMigration(parsed);
    if (migrated) {
      saveSettings(normalized);
      window.lazyIce?.settingsChanged?.(normalized);
    }
    return normalized;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const APP_BLOCK_IDS: ReadonlySet<string> = new Set<AppBlockId>([
  'clock',
  'lyrics',
  'carousel',
  'list',
  'capsule',
]);

const APP_LAYOUT_VIEWS: ReadonlyArray<AppView> = ['covers', 'lyrics'];

function roundOneDecimal(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return rounded === 0 ? 0 : rounded;
}

export function sanitizeAppLayout(value: unknown): AppLayout {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {};
  }
  const raw = value as Record<string, unknown>;
  const result: AppLayout = {};

  for (const view of APP_LAYOUT_VIEWS) {
    const viewRaw = raw[view];
    if (typeof viewRaw !== 'object' || viewRaw === null || Array.isArray(viewRaw)) {
      continue;
    }
    const entries = viewRaw as Record<string, unknown>;
    const cleaned: AppLayoutOverrides = {};
    let hasEntry = false;

    for (const [blockId, coords] of Object.entries(entries)) {
      if (!APP_BLOCK_IDS.has(blockId)) continue;
      if (typeof coords !== 'object' || coords === null || Array.isArray(coords)) continue;
      const point = coords as Record<string, unknown>;
      if (
        typeof point.x !== 'number' ||
        !Number.isFinite(point.x) ||
        typeof point.y !== 'number' ||
        !Number.isFinite(point.y)
      ) {
        continue;
      }
      const x = roundOneDecimal(Math.min(100, Math.max(0, point.x)));
      const y = roundOneDecimal(Math.min(100, Math.max(0, point.y)));
      cleaned[blockId as AppBlockId] = { x, y };
      hasEntry = true;
    }

    if (hasEntry) {
      result[view] = cleaned;
    }
  }

  return result;
}

export function hasCustomAppLayout(layout: AppLayout | undefined): boolean {
  if (!layout) return false;
  const coversCount = layout.covers ? Object.keys(layout.covers).length : 0;
  const lyricsCount = layout.lyrics ? Object.keys(layout.lyrics).length : 0;
  return coversCount > 0 || lyricsCount > 0;
}

export function saveSettings(settings: Settings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private mode failures
  }
}
