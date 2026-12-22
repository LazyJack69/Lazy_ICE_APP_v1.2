import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getVideoStatusMessage } from '../components/AppBackgrounds';
import { ColorWheel } from '../components/ColorWheel';
import { GlassCard } from '../components/GlassCard';
import { LYRICS_LEAD_MS } from '../components/InstrumentalCountdown';
import { Logo } from '../components/Logo';
import { Slider } from '../components/Slider';
import { buildSourceOptions } from '../components/SourceChoices';
import { Toggle } from '../components/Toggle';
import {
  DESKTOP_LYRICS_FONTS,
  DESKTOP_LYRICS_STYLES,
  GEORGIA_FALLBACK_STACK,
  LYRICS_DEMO_LINE,
  LyricsStylePreview,
  getLyricsFontDef,
  useInstalledLyricsFonts,
} from '../components/giantLyricsStyles';
import {
  AppWindowIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  MonitorIcon,
  MusicNoteIcon,
  RefreshIcon,
  SettingsIcon,
  SparklesIcon,
} from '../components/icons';
import { getInterpolatedPositionMs, useEngine } from '../engine/EngineProvider';
import { hasCustomAppLayout, withComputedVideoEnabled } from '../engine/settingsStorage';
import type {
  AppBackground,
  AppMode,
  AppPanelSize,
  ClockColor,
  ClockFormat,
  ClockPosition,
  ClockSize,
  ClockStyle,
  ColorsSettings,
  DesktopLyricsFont,
  DesktopLyricsLayout,
  DesktopLyricsPosition,
  DesktopLyricsSize,
  DesktopLyricsStyle,
  DesktopWallpaper,
  DisplayInfo,
  HaloPlacement,
  HaloStyle,
  HaloVisibility,
  LyricsSize,
  UpdateState,
} from '../engine/types';
import { getDominantColor, hexWithAlpha, lighterHex } from '../utils/color';
import { computeArtworkGradient } from './Desktop';
import { Halo } from './Halo';

const SPOTIFY_CLIENT_ID_KEY = 'lazyice.spotifyClientId';
const SETTINGS_TAB_KEY = 'lazyice.settingsTab';

export type SettingsTab = 'general' | 'light' | 'desktop' | 'app';
export type SettingsSectionId =
  | 'mode'
  | 'source'
  | 'spotify'
  | 'clips'
  | 'colors'
  | 'halo'
  | 'desktop'
  | 'appBg';

export interface SettingsFocusTarget {
  tab: SettingsTab;
  section?: SettingsSectionId;
  seq: number;
}

const SETTINGS_TABS: { value: SettingsTab; label: string }[] = [
  { value: 'general', label: 'Général' },
  { value: 'light', label: 'Lumière' },
  { value: 'desktop', label: 'Bureau' },
  { value: 'app', label: 'Application' },
];

function isValidSettingsTab(val: string | null): val is SettingsTab {
  return val === 'general' || val === 'light' || val === 'desktop' || val === 'app';
}

function loadSettingsTab(): SettingsTab {
  try {
    const raw = window.localStorage.getItem(SETTINGS_TAB_KEY);
    return isValidSettingsTab(raw) ? raw : 'general';
  } catch {
    return 'general';
  }
}

function saveSettingsTab(tab: SettingsTab): void {
  try {
    window.localStorage.setItem(SETTINGS_TAB_KEY, tab);
  } catch {
    // Ignore storage errors
  }
}

const APP_MODES: { value: AppMode; label: string }[] = [
  { value: 'app', label: 'Application plein écran' },
  { value: 'glass', label: 'Lecteur en verre flottant' },
  { value: 'mini', label: 'Mini-lecteur + paroles' },
];

const APP_BACKGROUNDS: { value: AppBackground; label: string }[] = [
  { value: 'artwork', label: 'Pochette' },
  { value: 'wallpaper', label: "Fond d'écran" },
  { value: 'dark', label: 'Sombre' },
  { value: 'video', label: 'Clip' },
];

const APP_CAROUSEL_POSITIONS: { value: 'top' | 'center' | 'bottom'; label: string }[] = [
  { value: 'top', label: 'Haut' },
  { value: 'center', label: 'Centre' },
  { value: 'bottom', label: 'Bas' },
];

const APP_PLAYER_SIZES: { value: 'small' | 'medium' | 'large'; label: string }[] = [
  { value: 'small', label: 'Petit' },
  { value: 'medium', label: 'Moyen' },
  { value: 'large', label: 'Grand' },
];

const APP_PANEL_SIZES: { value: AppPanelSize; label: string }[] = [
  { value: 'small', label: 'Petite' },
  { value: 'medium', label: 'Moyenne' },
  { value: 'large', label: 'Grande' },
];

const LOGO_COLOR_SWATCHES: {
  id: string;
  label: string;
  value: null | 'artwork' | string;
  hex?: string;
}[] = [
  { id: 'original', label: "Bleu d'origine", value: null, hex: '#1F4FE0' },
  { id: 'artwork', label: 'Pochette', value: 'artwork' },
  { id: 'red', label: 'Rouge', value: '#FF2D55', hex: '#FF2D55' },
  { id: 'gold', label: 'Or', value: '#FFC82E', hex: '#FFC82E' },
  { id: 'pink', label: 'Rose', value: '#FF6BD6', hex: '#FF6BD6' },
  { id: 'green', label: 'Vert', value: '#2EE68A', hex: '#2EE68A' },
  { id: 'purple', label: 'Violet', value: '#8B5CF6', hex: '#8B5CF6' },
  { id: 'white', label: 'Blanc', value: '#FFFFFF', hex: '#FFFFFF' },
];

const LYRICS_SIZES: { value: LyricsSize; label: string }[] = [
  { value: 'small', label: 'Petite' },
  { value: 'medium', label: 'Moyenne' },
  { value: 'large', label: 'Grande' },
];

const HALO_STYLES: { value: HaloStyle; label: string }[] = [
  { value: 'classic', label: 'Classique' },
  { value: 'snakes', label: 'Serpents' },
  { value: 'lava', label: 'Lave' },
  { value: 'hearts', label: 'Cœurs' },
  { value: 'snow', label: 'Neige' },
  { value: 'fire', label: 'Feu' },
  { value: 'fireworks', label: "Feux d'artifice" },
];

const HALO_PLACEMENTS: { value: HaloPlacement; label: string }[] = [
  { value: 'all', label: 'Tout le tour' },
  { value: 'bottom', label: 'En bas' },
  { value: 'top', label: 'En haut' },
  { value: 'corners', label: 'Coins' },
];

const HALO_VISIBILITIES: { value: HaloVisibility; label: string }[] = [
  { value: 'always', label: 'Toujours visible' },
  { value: 'hideFullscreen', label: 'Se cacher en plein écran' },
  { value: 'desktopOnly', label: 'Seulement sur le bureau' },
];

const CLOCK_FORMATS: { value: ClockFormat; label: string }[] = [
  { value: '24h', label: '24 h' },
  { value: '12h', label: '12 h' },
];

const CLOCK_SIZES: { value: ClockSize; label: string }[] = [
  { value: 'medium', label: 'Moyenne' },
  { value: 'large', label: 'Grande' },
  { value: 'huge', label: 'Énorme' },
];

const CLOCK_STYLES: { value: ClockStyle; label: string }[] = [
  { value: 'thin', label: 'Fine' },
  { value: 'glass', label: 'Verre' },
];

const CLOCK_POSITIONS: { value: ClockPosition; label: string }[] = [
  { value: 'left', label: 'Gauche' },
  { value: 'top', label: 'Haut' },
  { value: 'center', label: 'Centre' },
  { value: 'bottom', label: 'Bas' },
];

const CLOCK_COLORS: { value: ClockColor; label: string }[] = [
  { value: 'white', label: 'Blanc' },
  { value: 'artwork', label: 'Pochette' },
];

const GIANT_LYRICS_SIZES: { value: DesktopLyricsSize; label: string }[] = [
  { value: 'large', label: 'Grande' },
  { value: 'huge', label: 'Énorme' },
  { value: 'giant', label: 'Géante' },
];

const GIANT_LYRICS_POSITIONS: { value: DesktopLyricsPosition; label: string }[] = [
  { value: 'top', label: 'Haut' },
  { value: 'center', label: 'Centre' },
  { value: 'bottom', label: 'Bas' },
];

const GIANT_LYRICS_COLORS: { value: ClockColor; label: string }[] = [
  { value: 'artwork', label: 'Pochette' },
  { value: 'white', label: 'Blanc' },
];

const GIANT_LYRICS_LAYOUTS: { value: DesktopLyricsLayout; label: string }[] = [
  { value: 'line', label: 'Une ligne' },
  { value: 'stack', label: 'Empilée' },
];

const DESKTOP_WALLPAPERS: { value: DesktopWallpaper; label: string }[] = [
  { value: 'off', label: 'Aucun' },
  { value: 'artwork', label: 'Pochette' },
  { value: 'video', label: 'Clip' },
];

function loadSpotifyClientId(): string {
  try {
    return window.localStorage.getItem(SPOTIFY_CLIENT_ID_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveSpotifyClientId(val: string): void {
  try {
    window.localStorage.setItem(SPOTIFY_CLIENT_ID_KEY, val);
  } catch {
    // Ignore storage errors
  }
}

const MUSIC_METER_BAR_COUNT = 16;
const MUSIC_METER_SILENCE_MS = 100;
const MUSIC_METER_BAR_WEIGHTS = [
  0.72, 0.9, 1.0, 0.96, 0.88, 0.94, 1.0, 0.9, 0.84, 0.92, 0.86, 0.78, 0.7, 0.64, 0.56, 0.48,
];

const MusicLevelMeter: React.FC<{
  active: boolean;
  enabled: boolean;
  beatReactive: boolean;
  sensitivity: number;
  reaction: number;
  smoothness: number;
  accentColor: string;
}> = ({ active, enabled, beatReactive, sensitivity, reaction, smoothness, accentColor }) => {
  const { beatRef } = useEngine();
  const barRefs = useRef<(HTMLDivElement | null)[]>([]);

  const paramsRef = useRef({ enabled, beatReactive, sensitivity, reaction, smoothness });
  paramsRef.current = { enabled, beatReactive, sensitivity, reaction, smoothness };

  useEffect(() => {
    const resetBars = () => {
      for (let i = 0; i < MUSIC_METER_BAR_COUNT; i++) {
        const el = barRefs.current[i];
        if (el) {
          el.style.transform = 'scaleY(0.08)';
          el.style.opacity = '0.32';
        }
      }
    };

    if (!active) {
      resetBars();
      return;
    }

    let rafId = 0;
    let running = false;
    let lastTime = performance.now();
    let smoothedBass = 0;
    let smoothedEnergy = 0;
    let onsetFlash = 0;
    let lastSeenOnset = beatRef.current.onsetCounter;

    const tick = (now: number) => {
      if (!running) return;
      rafId = window.requestAnimationFrame(tick);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const p = paramsRef.current;
      const beat = beatRef.current;
      const isSilent =
        !p.enabled ||
        !p.beatReactive ||
        beat.lastReceivedAt === 0 ||
        now - beat.lastReceivedAt > MUSIC_METER_SILENCE_MS;

      const sensGain = 0.4 + (Math.max(0, Math.min(100, p.sensitivity)) / 100) * 1.8;
      const reactionNorm = Math.max(0, Math.min(1, p.reaction / 100));
      const smoothTauSec = (Math.max(0, Math.min(100, p.smoothness)) / 100) * 0.6;

      const targetBass = isSilent ? 0 : Math.min(1, Math.max(0, beat.bass * sensGain));
      const targetEnergy = isSilent ? 0 : Math.min(1, Math.max(0, beat.energy * sensGain));

      const levelAlpha = smoothTauSec <= 0.002 ? 1 : 1 - Math.exp(-dt / smoothTauSec);
      smoothedBass += (targetBass - smoothedBass) * levelAlpha;
      smoothedEnergy += (targetEnergy - smoothedEnergy) * levelAlpha;

      if (beat.onsetCounter !== lastSeenOnset) {
        lastSeenOnset = beat.onsetCounter;
        if (!isSilent && reactionNorm > 0.001) {
          onsetFlash = Math.min(1, onsetFlash + 0.65 * (reactionNorm / 0.6));
        }
      }
      if (onsetFlash > 0) {
        onsetFlash = Math.max(0, onsetFlash * Math.exp(-dt * 6.5));
      }

      const nowSec = now * 0.001;
      for (let i = 0; i < MUSIC_METER_BAR_COUNT; i++) {
        const el = barRefs.current[i];
        if (!el) continue;

        const pos = i / (MUSIC_METER_BAR_COUNT - 1);
        const weight = MUSIC_METER_BAR_WEIGHTS[i];
        const bandLevel = smoothedBass * (1 - pos * 0.65) + smoothedEnergy * (0.35 + pos * 0.65);
        const shimmer =
          bandLevel > 0.02
            ? 0.88 + 0.12 * Math.sin(nowSec * (5.2 + i * 0.55) + i * 0.9)
            : 1;
        const kickLift = onsetFlash * (0.28 + 0.2 * (1 - pos * 0.5));
        const level = Math.min(1, Math.max(0.08, (bandLevel * weight * shimmer) + kickLift));
        const barOpacity = Math.min(1, 0.3 + level * 0.7);

        el.style.transform = `scaleY(${level.toFixed(3)})`;
        el.style.opacity = barOpacity.toFixed(2);
      }
    };

    const start = () => {
      if (running || document.hidden) return;
      running = true;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const stop = () => {
      running = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      resetBars();
    };

    const handleVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    if (!document.hidden) start();
    else resetBars();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      stop();
    };
  }, [active, beatRef]);

  return (
    <div
      aria-hidden="true"
      className="flex h-[24px] w-full items-end justify-between gap-[3px] px-0.5"
    >
      {Array.from({ length: MUSIC_METER_BAR_COUNT }, (_, i) => (
        <div
          key={i}
          ref={(el) => {
            barRefs.current[i] = el;
          }}
          className="h-full flex-1 origin-bottom rounded-full will-change-transform"
          style={{
            backgroundColor: accentColor,
            transform: 'scaleY(0.08)',
            opacity: 0.32,
          }}
        />
      ))}
    </div>
  );
};

export const Settings: React.FC<{
  embedded?: boolean;
  inDrawer?: boolean;
  active?: boolean;
  focusTarget?: SettingsFocusTarget | null;
}> = ({ embedded = false, inDrawer = false, active = true, focusTarget = null }) => {
  const {
    track,
    palette,
    lyrics,
    playbackRef,
    settings,
    statusDisplay,
    spotifyAuth,
    spotifyErrorEvent,
    sources,
    youtubeStatus,
    youtubeSaving,
    video,
    updateSettings,
    spotifyLogin,
    spotifyLogout,
    youtubeSetKey,
    youtubeClearKey,
  } = useEngine();

  const accentColor = getDominantColor(palette);
  const lyricsPreviewGradient = useMemo(
    () => computeArtworkGradient(palette, Boolean(track)),
    [palette, track]
  );
  const [previewLyricLine, setPreviewLyricLine] = useState<string>(LYRICS_DEMO_LINE);

  useEffect(() => {
    if (!track || !lyrics.synced || lyrics.instrumental || lyrics.lines.length === 0) {
      setPreviewLyricLine(LYRICS_DEMO_LINE);
      return;
    }

    const pickCurrentLine = () => {
      const posMs = getInterpolatedPositionMs(playbackRef.current, track.durationMs) + LYRICS_LEAD_MS;
      let text = '';
      for (let i = 0; i < lyrics.lines.length; i++) {
        if (lyrics.lines[i].timeMs <= posMs) {
          const candidate = lyrics.lines[i].text.trim();
          if (candidate) text = candidate;
        } else {
          break;
        }
      }
      if (!text) {
        text = lyrics.lines.find((l) => l.text.trim().length > 0)?.text.trim() ?? LYRICS_DEMO_LINE;
      }
      setPreviewLyricLine((prev) => (prev === text ? prev : text));
    };

    pickCurrentLine();
    const timer = window.setInterval(pickCurrentLine, 350);
    return () => window.clearInterval(timer);
  }, [track, lyrics, playbackRef]);

  const [coverFailed, setCoverFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [clientId, setClientId] = useState<string>(() => loadSpotifyClientId());
  const [editingClientId, setEditingClientId] = useState<boolean>(false);
  const [spotifyWaiting, setSpotifyWaiting] = useState<boolean>(false);
  const [spotifyLoginAttempted, setSpotifyLoginAttempted] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [relaunching, setRelaunching] = useState<boolean>(false);
  const canRelaunch =
    typeof window !== 'undefined' && typeof window.lazyIce?.relaunch === 'function';
  const handleRelaunch = useCallback(() => {
    const fn = window.lazyIce?.relaunch;
    if (!fn || relaunching) return;
    setRelaunching(true);
    window.setTimeout(() => fn(), 0);
  }, [relaunching]);
  const hasUpdateBridge =
    typeof window !== 'undefined' && typeof window.lazyIce?.checkForUpdate === 'function';
  const hasGetUpdateState =
    typeof window !== 'undefined' && typeof window.lazyIce?.getUpdateState === 'function';
  const canOpenUpdatePage =
    typeof window !== 'undefined' && typeof window.lazyIce?.openUpdatePage === 'function';
  const [updateState, setUpdateState] = useState<UpdateState | null>(() => {
    if (typeof window === 'undefined' || typeof window.lazyIce?.getUpdateState !== 'function') {
      return null;
    }
    try {
      return window.lazyIce.getUpdateState();
    } catch {
      return null;
    }
  });
  const mountedRef = useRef<boolean>(true);
  useEffect(() => {
    mountedRef.current = true;
    const bridge = typeof window !== 'undefined' ? window.lazyIce : undefined;
    if (typeof bridge?.getUpdateState === 'function') {
      try {
        setUpdateState(bridge.getUpdateState());
      } catch {
        // Ignore bridge errors
      }
    }
    const unsubscribe =
      typeof bridge?.onUpdateStatus === 'function'
        ? bridge.onUpdateStatus((next) => {
            if (mountedRef.current && next) {
              setUpdateState(next);
            }
          })
        : undefined;
    return () => {
      mountedRef.current = false;
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);
  const handleCheckForUpdate = useCallback(() => {
    const fn = window.lazyIce?.checkForUpdate;
    if (!fn) return;
    setUpdateState((prev) => ({
      status: 'checking',
      current: prev?.current ?? '0.1',
    }));
    fn()
      .then((next) => {
        if (mountedRef.current && next) {
          setUpdateState(next);
        }
      })
      .catch((err) => {
        if (mountedRef.current) {
          setUpdateState((prev) => ({
            status: 'error',
            current: prev?.current ?? '0.1',
            error:
              err instanceof Error && err.message
                ? err.message
                : 'Impossible de vérifier les mises à jour.',
          }));
        }
      });
  }, []);
  const handleDownloadUpdate = useCallback(() => {
    const fn = window.lazyIce?.downloadUpdate;
    if (!fn || updateState?.status !== 'available') return;
    fn()
      .then((next) => {
        if (mountedRef.current && next) {
          setUpdateState(next);
        }
      })
      .catch((err) => {
        if (mountedRef.current) {
          setUpdateState((prev) => ({
            status: 'error',
            current: prev?.current ?? '0.1',
            error:
              err instanceof Error && err.message
                ? err.message
                : 'Impossible de télécharger la mise à jour.',
          }));
        }
      });
  }, [updateState?.status]);
  const handleInstallUpdate = useCallback(() => {
    const fn = window.lazyIce?.installUpdate;
    if (!fn || updateState?.status !== 'ready') return;
    fn();
  }, [updateState?.status]);
  const handleOpenUpdatePage = useCallback(() => {
    window.lazyIce?.openUpdatePage?.();
  }, []);
  const showUpdateSection = hasUpdateBridge && updateState?.status !== 'dev';
  const footerVersion =
    hasGetUpdateState && updateState?.current ? updateState.current : '0.1';
  const hasUpdateDot =
    updateState?.status === 'available' || updateState?.status === 'ready';
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [youtubeKeyInput, setYoutubeKeyInput] = useState<string>('');
  const [showYoutubeHelp, setShowYoutubeHelp] = useState<boolean>(false);
  const [useCustomYoutubeKey, setUseCustomYoutubeKey] = useState<boolean>(false);
  const spotifyWaitTimerRef = useRef<number | null>(null);
  const spotifyWaitStartErrorSeqRef = useRef<number>(0);
  const [activeTab, setActiveTab] = useState<SettingsTab>(() => loadSettingsTab());
  const [highlightedSection, setHighlightedSection] = useState<SettingsSectionId | null>(null);
  const installedLyricsFonts = useInstalledLyricsFonts();
  const [fontMenuOpen, setFontMenuOpen] = useState<boolean>(false);
  const fontMenuRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const appBgControlRef = useRef<HTMLDivElement | null>(null);
  const sourceSectionRef = useRef<HTMLElement | null>(null);
  const spotifySectionRef = useRef<HTMLElement | null>(null);
  const clipsSectionRef = useRef<HTMLElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const pendingScrollRef = useRef<SettingsSectionId | null>(null);
  const prevNonVideoBgRef = useRef<Exclude<AppBackground, 'video'>>('artwork');

  useEffect(() => {
    if (!fontMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (fontMenuRef.current && !fontMenuRef.current.contains(e.target as Node)) {
        setFontMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setFontMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [fontMenuOpen]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SETTINGS_TAB_KEY && isValidSettingsTab(e.newValue)) {
        setActiveTab(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const flashHighlight = useCallback((section: SettingsSectionId) => {
    setHighlightedSection(section);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      highlightTimerRef.current = null;
      setHighlightedSection(null);
    }, 1600);
  }, []);

  const selectTab = useCallback((tab: SettingsTab) => {
    pendingScrollRef.current = null;
    setActiveTab(tab);
    saveSettingsTab(tab);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, []);

  const scrollSectionIntoContainer = useCallback((el: HTMLElement | null) => {
    const container = scrollContainerRef.current;
    if (!container || !el) return;
    const containerRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const nextTop = Math.max(0, container.scrollTop + (elRect.top - containerRect.top) - 16);
    container.scrollTo({ top: nextTop, behavior: 'smooth' });
  }, []);

  const navigateToSection = useCallback(
    (tab: SettingsTab, section?: SettingsSectionId) => {
      saveSettingsTab(tab);
      if (section) {
        pendingScrollRef.current = section;
      } else {
        pendingScrollRef.current = null;
      }
      if (activeTab === tab) {
        if (section) {
          const el =
            section === 'appBg'
              ? appBgControlRef.current
              : section === 'source'
                ? sourceSectionRef.current
                : section === 'spotify'
                  ? spotifySectionRef.current
                  : section === 'clips'
                    ? clipsSectionRef.current
                    : null;
          scrollSectionIntoContainer(el);
          flashHighlight(section);
          pendingScrollRef.current = null;
        } else if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = 0;
        }
      } else {
        setActiveTab(tab);
      }
    },
    [activeTab, flashHighlight, scrollSectionIntoContainer]
  );

  // Fulfill pending scroll & highlight after tab switch mounts the target section
  useEffect(() => {
    const target = pendingScrollRef.current;
    if (!target) {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      const el =
        target === 'appBg'
          ? appBgControlRef.current
          : target === 'source'
            ? sourceSectionRef.current
            : target === 'spotify'
              ? spotifySectionRef.current
              : target === 'clips'
                ? clipsSectionRef.current
                : null;
      if (el) {
        scrollSectionIntoContainer(el);
        flashHighlight(target);
      } else if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
      pendingScrollRef.current = null;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeTab, flashHighlight, scrollSectionIntoContainer]);

  // Handle external deep-link requests (e.g. from #/app source menu or SearchOverlay)
  const lastFocusSeqRef = useRef<number>(-1);
  useEffect(() => {
    if (!focusTarget || focusTarget.seq === lastFocusSeqRef.current) return;
    lastFocusSeqRef.current = focusTarget.seq;
    navigateToSection(focusTarget.tab, focusTarget.section);
  }, [focusTarget, navigateToSection]);

  const highlightStyle = (section: SettingsSectionId): React.CSSProperties | undefined =>
    highlightedSection === section
      ? {
          boxShadow: `0 0 0 2px ${hexWithAlpha(accentColor, 0.78)}, 0 0 20px ${hexWithAlpha(accentColor, 0.35)}`,
        }
      : undefined;

  useEffect(() => {
    if (settings.app.background !== 'video') {
      prevNonVideoBgRef.current = settings.app.background;
    }
  }, [settings.app.background]);

  useEffect(() => {
    if (youtubeStatus.configured) {
      setYoutubeKeyInput('');
      setShowYoutubeHelp(false);
      if (!youtubeStatus.builtIn) {
        setUseCustomYoutubeKey(false);
      }
    }
  }, [youtubeStatus.configured, youtubeStatus.builtIn]);

  const setAppBackground = useCallback(
    (nextBg: AppBackground) => {
      if (nextBg !== 'video') {
        prevNonVideoBgRef.current = nextBg;
      }
      updateSettings((prev) =>
        withComputedVideoEnabled({
          ...prev,
          app: { ...prev.app, background: nextBg },
        })
      );
    },
    [updateSettings]
  );
  const colorThrottleRef = useRef<{
    timer: number | null;
    lastSentAt: number;
    pending: Partial<ColorsSettings> | null;
  }>({ timer: null, lastSentAt: 0, pending: null });

  const applyColorsImmediate = useCallback(
    (patch: Partial<ColorsSettings>) => {
      updateSettings((prev) => ({
        ...prev,
        colors: { ...prev.colors, ...patch },
      }));
    },
    [updateSettings]
  );

  const sendColorsThrottled = useCallback(
    (patch: Partial<ColorsSettings>) => {
      const state = colorThrottleRef.current;
      const now = Date.now();
      const merged = { ...(state.pending ?? {}), ...patch };
      const elapsed = now - state.lastSentAt;

      if (elapsed >= 150) {
        if (state.timer !== null) {
          window.clearTimeout(state.timer);
          state.timer = null;
        }
        state.pending = null;
        state.lastSentAt = now;
        applyColorsImmediate(merged);
      } else {
        state.pending = merged;
        if (state.timer === null) {
          state.timer = window.setTimeout(() => {
            state.timer = null;
            const pending = state.pending;
            state.pending = null;
            if (pending) {
              state.lastSentAt = Date.now();
              applyColorsImmediate(pending);
            }
          }, 150 - elapsed);
        }
      }
    },
    [applyColorsImmediate]
  );

  const commitColors = useCallback(
    (patch: Partial<ColorsSettings>) => {
      const state = colorThrottleRef.current;
      if (state.timer !== null) {
        window.clearTimeout(state.timer);
        state.timer = null;
      }
      const merged = { ...(state.pending ?? {}), ...patch };
      state.pending = null;
      state.lastSentAt = Date.now();
      applyColorsImmediate(merged);
    },
    [applyColorsImmediate]
  );

  useEffect(() => {
    const state = colorThrottleRef.current;
    return () => {
      if (state.timer !== null) {
        window.clearTimeout(state.timer);
        state.timer = null;
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    const bridge = typeof window !== 'undefined' ? window.lazyIce : undefined;

    if (bridge?.getDisplays) {
      bridge
        .getDisplays()
        .then((list) => {
          if (active && Array.isArray(list)) {
            setDisplays(list);
          }
        })
        .catch(() => {
          if (active) setDisplays([]);
        });
    }

    const unsubscribe = bridge?.onDisplaysChanged?.((list) => {
      if (active && Array.isArray(list)) {
        setDisplays(list);
      }
    });

    return () => {
      active = false;
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [spotifyAuth.userImage]);

  const clearSpotifyWaitTimer = useCallback(() => {
    if (spotifyWaitTimerRef.current !== null) {
      window.clearTimeout(spotifyWaitTimerRef.current);
      spotifyWaitTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearSpotifyWaitTimer, [clearSpotifyWaitTimer]);

  useEffect(() => {
    if (spotifyAuth.connected) {
      clearSpotifyWaitTimer();
      setSpotifyWaiting(false);
      setSpotifyLoginAttempted(false);
      setEditingClientId(false);
    }
  }, [spotifyAuth.connected, clearSpotifyWaitTimer]);

  useEffect(() => {
    if (
      spotifyWaiting &&
      spotifyErrorEvent &&
      spotifyErrorEvent.seq > spotifyWaitStartErrorSeqRef.current
    ) {
      clearSpotifyWaitTimer();
      setSpotifyWaiting(false);
    }
  }, [spotifyWaiting, spotifyErrorEvent, clearSpotifyWaitTimer]);

  const handleCopyRedirect = () => {
    const uri = spotifyAuth.redirectUri ?? 'http://127.0.0.1:47801/callback';
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(uri).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleCancelSpotifyWait = () => {
    clearSpotifyWaitTimer();
    setSpotifyWaiting(false);
  };

  const handleConnectSpotify = () => {
    if (spotifyWaiting) return;
    setSpotifyLoginAttempted(true);
    spotifyWaitStartErrorSeqRef.current = spotifyErrorEvent?.seq ?? 0;
    setSpotifyWaiting(true);
    clearSpotifyWaitTimer();
    spotifyWaitTimerRef.current = window.setTimeout(() => {
      spotifyWaitTimerRef.current = null;
      setSpotifyWaiting(false);
    }, 3 * 60 * 1000);

    const trimmed = clientId.trim();
    if (showClientIdForm && trimmed) {
      saveSpotifyClientId(trimmed);
      spotifyLogin(trimmed);
    } else if (spotifyAuth.configured) {
      spotifyLogin();
    } else if (trimmed) {
      saveSpotifyClientId(trimmed);
      spotifyLogin(trimmed);
    } else {
      spotifyLogin();
    }
  };

  const isAppMode = settings.mode === 'app';
  const isGlassMode = settings.mode === 'glass';
  const isMiniMode = settings.mode === 'mini';
  const hasWallpaperBridge =
    typeof window !== 'undefined' && typeof window.lazyIce?.getWallpaper === 'function';
  const availableBackgrounds = hasWallpaperBridge
    ? APP_BACKGROUNDS
    : APP_BACKGROUNDS.filter((b) => b.value !== 'wallpaper');
  const showClientIdForm = !spotifyAuth.connected && (!spotifyAuth.configured || editingClientId);

  const statusDotColor =
    statusDisplay.kind === 'connected'
      ? '#34D399'
      : statusDisplay.kind === 'demo'
        ? '#60A5FA'
        : '#FBBF24';

  const wrapperClass = inDrawer
    ? 'h-full w-full'
    : embedded
      ? ''
      : 'flex h-full w-full items-center justify-center p-4';

  const cardSizeClass = inDrawer
    ? 'h-full w-full'
    : 'app-drag h-[520px] w-[360px] shrink-0';

  return (
    <div className={wrapperClass}>
      <GlassCard
        palette={track ? palette : undefined}
        tintOpacity={track ? 0.05 : 0}
        className={`flex flex-col ${cardSizeClass}`}
      >
        <div className="flex h-full flex-col px-5 pt-4 pb-3.5">
          {/* Header: Ice cube logo + Lazy Ice + status pill */}
          <div className="flex items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2.5">
              <Logo size={26} />
              <span className="text-[15px] font-semibold tracking-tight text-white">
                Lazy Ice
              </span>
            </div>

            <div className="app-no-drag flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: statusDotColor,
                  boxShadow: `0 0 8px ${statusDotColor}`,
                }}
              />
              <span className="whitespace-nowrap text-[11px] font-normal text-white/75">
                {statusDisplay.label}
              </span>
            </div>
          </div>

          {/* Maintenant card */}
          <div className="mb-3 rounded-[14px] border border-white/[0.08] bg-white/[0.04] px-3 py-2">
            <div className="mb-1.5 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
              Maintenant
            </div>
            {track ? (
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 shrink-0 overflow-hidden rounded-[9px] border border-white/10 bg-white/[0.06]">
                  {track.cover && !coverFailed ? (
                    <img
                      src={track.cover}
                      alt={track.title}
                      referrerPolicy="no-referrer"
                      onError={() => setCoverFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <MusicNoteIcon size={15} className="text-white/55" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold leading-tight text-white">
                    {track.title}
                  </div>
                  <div className="mt-0.5 truncate text-[12px] leading-tight text-white/55">
                    {track.artist}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-[13px] text-white/50">
                Lance un morceau sur Spotify
              </div>
            )}
          </div>

          {/* Sticky 4-tab segmented control (fits cleanly in 360px and drawer) */}
          <div
            role="tablist"
            aria-label="Catégories des réglages"
            className="app-no-drag -mx-2 mb-3 flex shrink-0 items-center gap-0.5 rounded-[11px] border border-white/10 bg-white/[0.05] p-0.5"
          >
            {SETTINGS_TABS.map((tab) => {
              const active = activeTab === tab.value;
              const Icon =
                tab.value === 'general'
                  ? SettingsIcon
                  : tab.value === 'light'
                    ? SparklesIcon
                    : tab.value === 'desktop'
                      ? MonitorIcon
                      : AppWindowIcon;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectTab(tab.value)}
                  className={`flex flex-auto shrink-0 cursor-pointer items-center justify-center gap-[3px] whitespace-nowrap rounded-[9px] px-1 py-1.5 text-[11.5px] leading-none transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                    active
                      ? 'font-semibold text-[#050608] shadow-sm'
                      : 'font-normal text-white/65 hover:bg-white/[0.04] hover:text-white'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: accentColor,
                          boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                        }
                      : undefined
                  }
                >
                  <Icon size={13} className="shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Scrollable Settings Sections (active tab only, 200ms fade) */}
          <div
            ref={scrollContainerRef}
            className="app-no-drag lazyice-scroll flex-1 overflow-y-auto pr-1"
          >
            <div key={activeTab} className="space-y-3.5 animate-[lazyice-fade-in_200ms_ease-out]">
              {activeTab === 'general' && (
                <>
                  {/* Section Logo */}
                  <section>
                    <h2 className="mb-2 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Logo
                    </h2>
                    {(() => {
                      const currentLogoColor = settings.logo?.color ?? null;
                      const presetValues = new Set(
                        LOGO_COLOR_SWATCHES.filter((s) => typeof s.value === 'string' && s.value !== 'artwork').map(
                          (s) => (s.value as string).toUpperCase()
                        )
                      );
                      const isCustomLogoColor =
                        typeof currentLogoColor === 'string' &&
                        currentLogoColor !== 'artwork' &&
                        !presetValues.has(currentLogoColor.toUpperCase());
                      const customSwatchColor = isCustomLogoColor
                        ? currentLogoColor.toUpperCase()
                        : '#7FD3FF';
                      const artworkSwatchGradient =
                        track && palette.length >= 2
                          ? `linear-gradient(135deg, ${palette[0]} 0%, ${palette[1]} 55%, ${palette[2] ?? palette[0]} 100%)`
                          : 'linear-gradient(135deg, #FF2D55 0%, #FFC82E 36%, #2EE68A 68%, #7FD3FF 100%)';

                      const setLogoColor = (nextColor: null | 'artwork' | string) => {
                        updateSettings((prev) => ({
                          ...prev,
                          logo: {
                            ...prev.logo,
                            color: nextColor,
                          },
                        }));
                      };

                      return (
                        <div className="space-y-2.5">
                          <div className="flex items-center gap-3.5">
                            <div className="shrink-0">
                              <Logo size={72} />
                            </div>
                            <div
                              role="group"
                              aria-label="Couleur du logo"
                              className="flex flex-wrap items-center gap-2"
                            >
                              {LOGO_COLOR_SWATCHES.map((swatch) => {
                                const selected =
                                  swatch.value === null
                                    ? currentLogoColor === null
                                    : swatch.value === 'artwork'
                                      ? currentLogoColor === 'artwork'
                                      : typeof currentLogoColor === 'string' &&
                                        currentLogoColor.toUpperCase() ===
                                          swatch.value.toUpperCase();
                                return (
                                  <button
                                    key={swatch.id}
                                    type="button"
                                    title={swatch.label}
                                    aria-label={swatch.label}
                                    aria-pressed={selected}
                                    onClick={() => setLogoColor(swatch.value)}
                                    className={`h-[28px] w-[28px] shrink-0 cursor-pointer rounded-full transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                                      selected
                                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141418]'
                                        : 'border border-white/20'
                                    }`}
                                    style={
                                      swatch.value === 'artwork'
                                        ? { background: artworkSwatchGradient }
                                        : { backgroundColor: swatch.hex }
                                    }
                                  />
                                );
                              })}

                              <label
                                title={
                                  isCustomLogoColor
                                    ? `Couleur personnalisée (${customSwatchColor})`
                                    : 'Couleur personnalisée'
                                }
                                aria-label="Couleur personnalisée"
                                className={`relative flex h-[28px] w-[28px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full transition-transform duration-200 hover:scale-105 focus-within:ring-2 focus-within:ring-white/60 ${
                                  isCustomLogoColor
                                    ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141418]'
                                    : 'border border-white/25 bg-white/[0.08] text-white/80 hover:bg-white/[0.14] hover:text-white'
                                }`}
                                style={
                                  isCustomLogoColor
                                    ? { backgroundColor: customSwatchColor }
                                    : undefined
                                }
                              >
                                {!isCustomLogoColor && (
                                  <span
                                    aria-hidden="true"
                                    className="pointer-events-none text-[16px] font-light leading-none"
                                  >
                                    +
                                  </span>
                                )}
                                <input
                                  type="color"
                                  value={customSwatchColor}
                                  aria-label="Choisir une couleur personnalisée"
                                  onChange={(e) => setLogoColor(e.target.value.toUpperCase())}
                                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                                />
                              </label>
                            </div>
                          </div>

                          <p className="text-[12px] leading-snug text-white/55">
                            La couleur des lettres « LAZY » et de l&apos;étoile. L&apos;icône du
                            programme garde le bleu d&apos;origine.
                          </p>

                          {canRelaunch && (
                            <button
                              type="button"
                              onClick={handleRelaunch}
                              disabled={relaunching}
                              title="Ferme et rouvre Lazy Ice"
                              aria-label="Relancer Lazy Ice"
                              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-[12.5px] font-medium text-white/85 backdrop-blur-md transition-colors hover:border-white/20 hover:bg-white/[0.12] hover:text-white disabled:cursor-wait disabled:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                            >
                              {relaunching ? (
                                <>
                                  <span
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/25 border-t-white"
                                  />
                                  <span>Relance…</span>
                                </>
                              ) : (
                                <>
                                  <RefreshIcon size={13} className="shrink-0 text-white/75" />
                                  <span>Relancer Lazy Ice</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </section>

                  {showUpdateSection && (
                    <>
                      <div className="h-px bg-white/[0.07]" />

                      {/* Section Mise à jour */}
                      <section>
                        <h2 className="mb-1.5 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                          Mise à jour
                        </h2>
                        <div className="space-y-2.5">
                          <p className="text-[13px] leading-snug text-white/70">
                            Version actuelle : {updateState?.current ?? '0.1'}
                          </p>

                          {(!updateState ||
                            updateState.status === 'idle' ||
                            updateState.status === 'none' ||
                            updateState.status === 'error') && (
                            <div className="space-y-2">
                              <button
                                type="button"
                                onClick={handleCheckForUpdate}
                                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-[12.5px] font-medium text-white/85 backdrop-blur-md transition-colors hover:border-white/20 hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                              >
                                Rechercher une mise à jour
                              </button>

                              {updateState?.status === 'none' && (
                                <p className="flex items-center gap-1.5 text-[12px] leading-snug text-white/70">
                                  <span
                                    aria-hidden="true"
                                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]"
                                    style={{ boxShadow: '0 0 6px #34D399' }}
                                  />
                                  <span>Lazy Ice est à jour.</span>
                                </p>
                              )}

                              {updateState?.status === 'error' && (
                                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[12px] leading-snug">
                                  <span className="text-[#FBBF24]">
                                    {updateState.error || "Aucune version publiée pour l'instant."}
                                  </span>
                                  {canOpenUpdatePage && (
                                    <button
                                      type="button"
                                      onClick={handleOpenUpdatePage}
                                      className="cursor-pointer text-[12px] text-white/60 transition-colors hover:text-white hover:underline focus-visible:underline focus-visible:outline-none"
                                    >
                                      Télécharger à la main
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {updateState?.status === 'checking' && (
                            <div>
                              <button
                                type="button"
                                disabled
                                className="inline-flex cursor-wait items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-[12.5px] font-medium text-white/80 opacity-75 backdrop-blur-md"
                              >
                                <span
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/25 border-t-white"
                                />
                                <span>Recherche…</span>
                              </button>
                            </div>
                          )}

                          {updateState?.status === 'available' && (
                            <div className="space-y-2">
                              <p className="text-[13px] font-medium leading-snug text-white/90">
                                Version {updateState.version ?? ''} disponible
                              </p>
                              {updateState.notes && (
                                <p className="line-clamp-4 text-[12px] leading-snug text-white/60">
                                  {updateState.notes}
                                </p>
                              )}
                              <button
                                type="button"
                                onClick={handleDownloadUpdate}
                                className="inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold text-[#050608] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                                style={{
                                  backgroundColor: accentColor,
                                  boxShadow: `0 2px 12px ${hexWithAlpha(accentColor, 0.35)}`,
                                }}
                              >
                                Télécharger
                              </button>
                            </div>
                          )}

                          {updateState?.status === 'downloading' && (
                            <div className="space-y-1.5">
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                                <div
                                  className="h-full rounded-full transition-all duration-300 ease-out"
                                  style={{
                                    width: `${Math.max(0, Math.min(100, Math.round(updateState.percent ?? 0)))}%`,
                                    backgroundColor: accentColor,
                                  }}
                                />
                              </div>
                              <p className="text-[12px] tabular-nums leading-snug text-white/70">
                                Téléchargement… {Math.max(0, Math.min(100, Math.round(updateState.percent ?? 0)))} %
                              </p>
                            </div>
                          )}

                          {updateState?.status === 'ready' && (
                            <div className="space-y-2">
                              <p className="text-[13px] font-medium leading-snug text-white/90">
                                Prête à installer
                              </p>
                              <button
                                type="button"
                                onClick={handleInstallUpdate}
                                className="inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold text-[#050608] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                                style={{
                                  backgroundColor: accentColor,
                                  boxShadow: `0 2px 12px ${hexWithAlpha(accentColor, 0.35)}`,
                                }}
                              >
                                Installer et relancer
                              </button>
                            </div>
                          )}

                          {canOpenUpdatePage && updateState?.status !== 'error' && (
                            <div>
                              <button
                                type="button"
                                onClick={handleOpenUpdatePage}
                                className="cursor-pointer text-[12px] text-white/60 transition-colors hover:text-white hover:underline focus-visible:underline focus-visible:outline-none"
                              >
                                Télécharger à la main
                              </button>
                            </div>
                          )}
                        </div>
                      </section>
                    </>
                  )}

                  <div className="h-px bg-white/[0.07]" />

                  {/* Section Mode */}
                  <section>
                    <h2 className="mb-1.5 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Mode
                    </h2>
                    <div
                      role="group"
                      aria-label="Mode d'affichage"
                      className="flex flex-col gap-0.5 rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                    >
                      {APP_MODES.map((item) => {
                        const active = settings.mode === item.value;
                        return (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() =>
                              updateSettings((prev) =>
                                withComputedVideoEnabled({
                                  ...prev,
                                  mode: item.value,
                                })
                              )
                            }
                            className={`cursor-pointer rounded-[8px] px-2.5 py-1.5 text-left text-[12px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                              active
                                ? 'font-semibold text-[#050608] shadow-sm'
                                : 'font-normal text-white/70 hover:bg-white/[0.04] hover:text-white'
                            }`}
                            style={
                              active
                                ? {
                                    backgroundColor: accentColor,
                                    boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                  }
                                : undefined
                            }
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <div className="h-px bg-white/[0.07]" />

                  {/* Section Source */}
                  <section
                    ref={sourceSectionRef}
                    className="-m-1.5 rounded-[12px] p-1.5 transition-shadow duration-500 ease-out"
                    style={highlightStyle('source')}
                  >
                    <h2 className="mb-1 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Source
                    </h2>
                    <p className="mb-2 text-[11.5px] leading-snug text-white/45">
                      Le lecteur que Lazy Ice suit
                    </p>

                    <div role="radiogroup" aria-label="Source de lecture" className="space-y-1">
                      {buildSourceOptions(sources, settings.source).map((opt) => {
                        const selected = (settings.source.trim() || 'auto') === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() =>
                              updateSettings((prev) => ({
                                ...prev,
                                source: opt.value,
                              }))
                            }
                            className={`flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] border px-2.5 py-2 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                              selected
                                ? 'border-white/18 bg-white/[0.09]'
                                : 'border-transparent bg-white/[0.03] hover:bg-white/[0.06]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors"
                              style={{
                                borderColor: selected ? accentColor : 'rgba(255,255,255,0.28)',
                              }}
                            >
                              {selected && (
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: accentColor }}
                                />
                              )}
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-[12.5px] leading-tight text-white/90">
                                  {opt.label}
                                </span>
                                {opt.isActive && (
                                  <span
                                    title="Lecteur suivi"
                                    aria-label="Lecteur suivi"
                                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]"
                                    style={{ boxShadow: '0 0 6px #34D399' }}
                                  />
                                )}
                                {opt.isClosed && (
                                  <span className="shrink-0 rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] leading-none text-white/50">
                                    Fermé
                                  </span>
                                )}
                              </div>
                              {opt.subtitle && (
                                <p className="mt-0.5 truncate text-[11px] leading-snug text-white/50">
                                  {opt.subtitle}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {sources.items.length === 0 && (
                      <p className="mt-2 text-[11.5px] leading-snug text-white/45">
                        Aucun lecteur ouvert
                      </p>
                    )}
                  </section>

                  <div className="h-px bg-white/[0.07]" />

                  {/* Section Spotify */}
                  <section
                    ref={spotifySectionRef}
                    className="-m-1.5 rounded-[12px] p-1.5 transition-shadow duration-500 ease-out"
                    style={highlightStyle('spotify')}
                  >
                    <h2 className="mb-1.5 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Spotify
                    </h2>

                    {spotifyAuth.connected ? (
                      <div className="rounded-[12px] border border-white/[0.08] bg-white/[0.04] p-2.5">
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-white/15 bg-white/[0.08]">
                              {spotifyAuth.userImage && !avatarFailed ? (
                                <img
                                  src={spotifyAuth.userImage}
                                  alt={spotifyAuth.user ?? 'Spotify'}
                                  referrerPolicy="no-referrer"
                                  onError={() => setAvatarFailed(true)}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[12px] font-semibold text-white/75">
                                  {(spotifyAuth.user ?? 'S').slice(0, 1).toUpperCase()}
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-semibold leading-tight text-white">
                                {spotifyAuth.user ?? 'Compte Spotify'}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-emerald-400">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                <span>Connecté</span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={spotifyLogout}
                            className="shrink-0 cursor-pointer rounded-[9px] border border-white/12 bg-white/[0.06] px-2.5 py-1.5 text-[11.5px] font-medium text-white/80 transition-colors hover:bg-white/[0.12] hover:text-white"
                          >
                            Se déconnecter
                          </button>
                        </div>
                      </div>
                    ) : showClientIdForm ? (
                      <div className="space-y-2.5 rounded-[12px] border border-white/[0.08] bg-white/[0.04] p-3">
                        <p className="text-[12px] leading-relaxed text-white/65">
                          Crée ton app sur <span className="text-white/90">developer.spotify.com</span>,
                          adresse de retour :
                        </p>

                        {/* Copyable monospace redirect URI pill */}
                        <div className="flex items-center gap-1.5 rounded-[9px] border border-white/10 bg-black/30 px-2.5 py-1.5">
                          <code className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-white/85">
                            {spotifyAuth.redirectUri ?? 'http://127.0.0.1:47801/callback'}
                          </code>
                          <button
                            type="button"
                            onClick={handleCopyRedirect}
                            aria-label="Copier l'adresse de retour"
                            title="Copier"
                            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                          >
                            {copied ? (
                              <CheckIcon size={12} className="text-emerald-400" />
                            ) : (
                              <CopyIcon size={12} />
                            )}
                          </button>
                        </div>

                        {/* Client ID field */}
                        <div>
                          <label
                            htmlFor="spotify-client-id"
                            className="mb-1 block text-[11.5px] text-white/60"
                          >
                            Client ID
                          </label>
                          <input
                            id="spotify-client-id"
                            type="text"
                            value={clientId}
                            onChange={(e) => {
                              setClientId(e.target.value);
                              saveSpotifyClientId(e.target.value);
                            }}
                            placeholder="Ex. 4c7a9f..."
                            className="w-full rounded-[9px] border border-white/12 bg-black/25 px-2.5 py-1.5 font-mono text-[12px] text-white placeholder:text-white/30 focus:border-white/30 focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          {spotifyWaiting ? (
                            <>
                              <button
                                type="button"
                                disabled
                                className="inline-flex flex-1 items-center justify-center gap-2 rounded-[10px] border border-white/12 bg-white/[0.06] px-3 py-1.5 text-[12px] font-medium text-white/85"
                              >
                                <span
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/25 border-t-white"
                                />
                                <span className="truncate">En attente du navigateur…</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelSpotifyWait}
                                className="shrink-0 cursor-pointer rounded-[9px] px-2 py-1.5 text-[11.5px] text-white/60 underline-offset-2 transition-colors hover:text-white hover:underline"
                              >
                                Annuler
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={handleConnectSpotify}
                                className="flex-1 cursor-pointer rounded-[10px] px-3 py-1.5 text-[12.5px] font-semibold text-[#050608] transition-all hover:opacity-95 active:scale-[0.98]"
                                style={{
                                  backgroundColor: accentColor,
                                  boxShadow: `0 2px 12px ${hexWithAlpha(accentColor, 0.35)}`,
                                }}
                              >
                                Se connecter à Spotify
                              </button>
                              {spotifyAuth.configured && (
                                <button
                                  type="button"
                                  onClick={() => setEditingClientId(false)}
                                  className="cursor-pointer rounded-[9px] px-2 py-1.5 text-[11.5px] text-white/55 hover:text-white"
                                >
                                  Annuler
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    ) : spotifyAuth.builtInApp ? (
                      <div className="space-y-2">
                        {spotifyWaiting ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled
                              className="inline-flex flex-1 items-center justify-center gap-2 rounded-[10px] border border-white/12 bg-white/[0.06] px-3 py-2 text-[12px] font-medium text-white/85"
                            >
                              <span
                                aria-hidden="true"
                                className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/25 border-t-white"
                              />
                              <span className="truncate">En attente du navigateur…</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelSpotifyWait}
                              className="shrink-0 cursor-pointer px-1.5 py-1 text-[11.5px] text-white/60 underline-offset-2 transition-colors hover:text-white hover:underline"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={handleConnectSpotify}
                            className="w-full cursor-pointer rounded-[10px] px-3 py-2 text-[12.5px] font-semibold text-[#050608] transition-all hover:opacity-95 active:scale-[0.98]"
                            style={{
                              backgroundColor: '#1DB954',
                              boxShadow: '0 2px 12px rgba(29, 185, 84, 0.32)',
                            }}
                          >
                            Se connecter à Spotify
                          </button>
                        )}
                        <p className="text-[11.5px] leading-snug text-white/55">
                          Ouvre Spotify dans ton navigateur pour autoriser Lazy Ice.
                        </p>
                        <div className="flex items-center justify-center gap-1.5 pt-0.5 text-[12px] text-white/50">
                          <span>Options avancées</span>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => setEditingClientId(true)}
                            className="cursor-pointer text-[12px] text-white/50 underline-offset-2 transition-colors hover:text-white/85 hover:underline"
                          >
                            Changer de Client ID
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {spotifyWaiting ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled
                              className="inline-flex flex-1 items-center justify-center gap-2 rounded-[10px] border border-white/12 bg-white/[0.06] px-3 py-2 text-[12px] font-medium text-white/85"
                            >
                              <span
                                aria-hidden="true"
                                className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/25 border-t-white"
                              />
                              <span className="truncate">En attente du navigateur…</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelSpotifyWait}
                              className="shrink-0 cursor-pointer px-1.5 py-1 text-[11.5px] text-white/60 underline-offset-2 transition-colors hover:text-white hover:underline"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={handleConnectSpotify}
                            className="w-full cursor-pointer rounded-[10px] px-3 py-2 text-[12.5px] font-semibold text-[#050608] transition-all hover:opacity-95 active:scale-[0.98]"
                            style={{
                              backgroundColor: accentColor,
                              boxShadow: `0 2px 12px ${hexWithAlpha(accentColor, 0.35)}`,
                            }}
                          >
                            Se connecter à Spotify
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingClientId(true)}
                          className="block w-full cursor-pointer text-center text-[11.5px] text-white/50 underline-offset-2 transition-colors hover:text-white/85 hover:underline"
                        >
                          Changer de Client ID
                        </button>
                      </div>
                    )}

                    {(() => {
                      if (spotifyWaiting) return null;
                      const refusedByCode = spotifyErrorEvent?.code === 'not_allowed';
                      const errorText =
                        !spotifyAuth.connected && (refusedByCode || spotifyLoginAttempted)
                          ? spotifyErrorEvent?.message || spotifyAuth.error
                          : spotifyAuth.error;
                      if (!errorText) return null;
                      const showRefusedCard =
                        !spotifyAuth.connected &&
                        (refusedByCode || (spotifyLoginAttempted && Boolean(spotifyAuth.error)));
                      if (showRefusedCard) {
                        return (
                          <div className="mt-2.5 space-y-1.5 rounded-[10px] border border-amber-400/30 bg-amber-400/10 p-2.5 text-[11.5px] leading-snug">
                            <p className="text-amber-300">{errorText}</p>
                            <p className="text-amber-100/75">
                              Sans compte, tout marche sauf la recherche, les playlists et la file
                              d&apos;attente.
                            </p>
                          </div>
                        );
                      }
                      return (
                        <p className="mt-2 text-[11.5px] leading-snug text-amber-400">
                          {errorText}
                        </p>
                      );
                    })()}
                  </section>

                  <div className="h-px bg-white/[0.07]" />

                  {/* Section Lecture */}
                  <section
                    className={`transition-opacity duration-300 ${
                      spotifyAuth.connected ? 'opacity-100' : 'opacity-40'
                    }`}
                  >
                    <h2 className="mb-2.5 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Lecture
                    </h2>
                    <div className="space-y-2">
                      <Toggle
                        label="Enchaîner avec des titres proches"
                        checked={settings.playback.radio}
                        accentColor={accentColor}
                        onChange={(radio) =>
                          updateSettings((prev) => ({
                            ...prev,
                            playback: {
                              ...prev.playback,
                              radio,
                            },
                          }))
                        }
                      />
                      <p className="text-[12px] leading-snug text-white/55">
                        Quand tu lances un titre seul, Lazy Ice ajoute ensuite des titres du même
                        style, comme la radio de Spotify.
                      </p>
                      {!spotifyAuth.connected && (
                        <p className="text-[12px] leading-snug text-white/55">
                          Connecte Spotify pour l&apos;utiliser
                        </p>
                      )}
                    </div>
                  </section>

                  <div className="h-px bg-white/[0.07]" />

                  {/* Section Clips */}
                  <section
                    ref={clipsSectionRef}
                    className="-m-1.5 rounded-[12px] p-1.5 transition-shadow duration-500 ease-out"
                    style={highlightStyle('clips')}
                  >
                    <h2 className="mb-1 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Clips
                    </h2>
                    <p className="mb-2 text-[11.5px] leading-snug text-white/45">
                      Le clip officiel du morceau en fond (YouTube, sans le son)
                    </p>

                    <div className="space-y-2.5">
                      <Toggle
                        label="Clip en fond"
                        checked={settings.app.background === 'video'}
                        accentColor={accentColor}
                        onChange={(enabled) => {
                          if (enabled) {
                            setAppBackground('video');
                          } else {
                            setAppBackground(prevNonVideoBgRef.current || 'artwork');
                          }
                        }}
                      />

                      <div>
                        <Toggle
                          label="Clip de l'artiste si pas de clip"
                          checked={settings.video.artistFallback}
                          accentColor={accentColor}
                          onChange={(enabled) =>
                            updateSettings((prev) => ({
                              ...prev,
                              video: {
                                ...prev.video,
                                artistFallback: enabled,
                              },
                            }))
                          }
                        />
                        <p className="mt-0.5 text-[11px] leading-snug text-white/45">
                          Une vidéo de l&apos;artiste en boucle quand le morceau n&apos;a pas de clip
                        </p>
                      </div>

                      {(() => {
                        const renderYoutubeKeyForm = (alwaysShowSteps: boolean) => (
                          <div className="space-y-2">
                            {!alwaysShowSteps && (
                              <button
                                type="button"
                                onClick={() => setShowYoutubeHelp((prev) => !prev)}
                                aria-expanded={showYoutubeHelp}
                                className="cursor-pointer text-[11.5px] text-white/70 underline decoration-white/30 underline-offset-2 transition-colors hover:text-white hover:decoration-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                              >
                                Comment l&apos;obtenir
                              </button>
                            )}

                            {(alwaysShowSteps || showYoutubeHelp) && (
                              <ol className="space-y-1 rounded-[10px] border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] leading-relaxed text-white/70">
                                <li>1. Va sur console.cloud.google.com et crée un projet.</li>
                                <li>2. Bibliothèque → active « YouTube Data API v3 ».</li>
                                <li>3. Identifiants → Créer → Clé API.</li>
                                <li>4. Colle la clé ici.</li>
                              </ol>
                            )}

                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (youtubeKeyInput.trim() && !youtubeSaving) {
                                  youtubeSetKey(youtubeKeyInput);
                                }
                              }}
                              className="flex items-center gap-2"
                            >
                              <input
                                type="password"
                                value={youtubeKeyInput}
                                onChange={(e) => setYoutubeKeyInput(e.target.value)}
                                placeholder="Clé YouTube"
                                aria-label="Clé YouTube"
                                autoComplete="off"
                                className="h-8 min-w-0 flex-1 rounded-[9px] border border-white/12 bg-white/[0.06] px-2.5 text-[12px] text-white placeholder:text-white/35 focus:border-white/30 focus:outline-none"
                              />
                              <button
                                type="submit"
                                disabled={!youtubeKeyInput.trim() || youtubeSaving}
                                className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] bg-white px-3 text-[12px] font-semibold text-[#050608] transition-all hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                {youtubeSaving && (
                                  <span
                                    aria-hidden="true"
                                    className="h-3 w-3 animate-spin rounded-full border-2 border-[#050608]/30 border-t-[#050608]"
                                  />
                                )}
                                <span>Enregistrer</span>
                              </button>
                            </form>
                          </div>
                        );

                        if (!youtubeStatus.configured) {
                          return (
                            <div className="space-y-2">
                              <p className="text-[11.5px] leading-snug text-white/65">
                                Il faut ta propre clé YouTube (gratuite, environ 100 morceaux par
                                jour).
                              </p>
                              {renderYoutubeKeyForm(false)}
                            </div>
                          );
                        }

                        if (youtubeStatus.builtIn) {
                          return (
                            <div className="space-y-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]"
                                  style={{ boxShadow: '0 0 6px #34D399' }}
                                />
                                <span className="truncate text-[12.5px] text-white/85">
                                  Clips activés
                                </span>
                              </div>
                              <p className="text-[11.5px] leading-snug text-white/60">
                                Clé partagée de Lazy Ice : environ 100 nouveaux morceaux par jour
                                pour tout le monde.
                              </p>
                              <button
                                type="button"
                                onClick={() => setUseCustomYoutubeKey((prev) => !prev)}
                                aria-expanded={useCustomYoutubeKey}
                                className="cursor-pointer text-[11.5px] text-white/70 underline decoration-white/30 underline-offset-2 transition-colors hover:text-white hover:decoration-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                              >
                                Utiliser ma propre clé
                              </button>
                              {useCustomYoutubeKey && renderYoutubeKeyForm(true)}
                            </div>
                          );
                        }

                        return (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]"
                                style={{ boxShadow: '0 0 6px #34D399' }}
                              />
                              <span className="truncate text-[12.5px] text-white/85">
                                Clé YouTube enregistrée
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={youtubeClearKey}
                              className="shrink-0 cursor-pointer text-[11.5px] text-white/55 underline decoration-white/25 underline-offset-2 transition-colors hover:text-white hover:decoration-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                            >
                              Supprimer la clé
                            </button>
                          </div>
                        );
                      })()}

                      {youtubeStatus.error && (
                        <p className="text-[11.5px] leading-snug text-amber-400">
                          {youtubeStatus.error}
                        </p>
                      )}

                      {(() => {
                        const statusText =
                          video.status === 'found'
                            ? `Clip : ${video.title ?? ''}`
                            : getVideoStatusMessage(video.status);
                        if (!statusText) return null;
                        return (
                          <p
                            title={statusText}
                            className="truncate text-[11.5px] leading-snug text-white/55"
                          >
                            {statusText}
                          </p>
                        );
                      })()}
                    </div>
                  </section>
                </>
              )}

              {activeTab === 'light' && (
                <>
                  {/* Section Couleurs */}
                  <section>
                    <h2 className="mb-1 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Couleurs
                    </h2>

                    <div className="space-y-2">
                      <Toggle
                        label="Couleurs de la pochette"
                        checked={settings.colors.useArtwork}
                        accentColor={accentColor}
                        onChange={(useArtwork) => commitColors({ useArtwork })}
                      />

                      {settings.colors.useArtwork ? (
                        <p className="text-[11.5px] leading-snug text-white/45">
                          Les couleurs suivent chaque pochette
                        </p>
                      ) : (
                        <div className="space-y-3 pt-1">
                          {/* Nombre: 1 couleur / 2 couleurs */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] leading-tight text-white/85">Nombre</span>
                            <div
                              role="group"
                              aria-label="Nombre de couleurs"
                              className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                            >
                              {(
                                [
                                  { count: 1 as const, label: '1 couleur' },
                                  { count: 2 as const, label: '2 couleurs' },
                                ] as const
                              ).map((opt) => {
                                const hasSecondary = settings.colors.secondary !== null;
                                const active = opt.count === 2 ? hasSecondary : !hasSecondary;
                                return (
                                  <button
                                    key={opt.count}
                                    type="button"
                                    onClick={() => {
                                      if (opt.count === 1) {
                                        commitColors({ secondary: null });
                                      } else {
                                        commitColors({
                                          secondary:
                                            settings.colors.secondary ??
                                            lighterHex(settings.colors.primary),
                                        });
                                      }
                                    }}
                                    className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[11.5px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                      active
                                        ? 'font-semibold text-[#050608] shadow-sm'
                                        : 'font-normal text-white/65 hover:text-white'
                                    }`}
                                    style={
                                      active
                                        ? {
                                            backgroundColor: accentColor,
                                            boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                          }
                                        : undefined
                                    }
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Color wheels */}
                          {settings.colors.secondary !== null ? (
                            <div className="grid grid-cols-2 justify-items-center gap-3 pt-0.5">
                              <ColorWheel
                                label="Principale"
                                value={settings.colors.primary}
                                size={136}
                                onChange={(primary) => sendColorsThrottled({ primary })}
                                onCommit={(primary) => commitColors({ primary })}
                              />
                              <ColorWheel
                                label="Secondaire"
                                value={settings.colors.secondary}
                                size={136}
                                onChange={(secondary) => sendColorsThrottled({ secondary })}
                                onCommit={(secondary) => commitColors({ secondary })}
                              />
                            </div>
                          ) : (
                            <div className="flex justify-center pt-0.5">
                              <ColorWheel
                                label="Principale"
                                value={settings.colors.primary}
                                size={140}
                                onChange={(primary) => sendColorsThrottled({ primary })}
                                onCommit={(primary) => commitColors({ primary })}
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {/* Current palette swatches */}
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11.5px] text-white/45">Couleurs actuelles</span>
                        <div className="flex items-center gap-1.5">
                          {[0, 1, 2].map((idx) => {
                            const swatchColor = palette[idx] ?? accentColor;
                            return (
                              <span
                                key={idx}
                                title={swatchColor}
                                className="h-4 w-4 rounded-full border border-white/20 shadow-sm transition-colors duration-300"
                                style={{ backgroundColor: swatchColor }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </section>

                  <div className="h-px bg-white/[0.07]" />

                  {/* Section Halo */}
                  <section>
                    <h2 className="mb-1 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Halo
                    </h2>
                    <div className="space-y-0.5">
                      <Toggle
                        label="Activer le halo"
                        checked={settings.halo.enabled}
                        accentColor={accentColor}
                        onChange={(enabled) =>
                          updateSettings((prev) => ({
                            ...prev,
                            halo: { ...prev.halo, enabled },
                          }))
                        }
                      />
                      <Slider
                        label="Intensité"
                        value={settings.halo.intensity}
                        accentColor={accentColor}
                        disabled={!settings.halo.enabled}
                        onChange={(intensity) =>
                          updateSettings((prev) => ({
                            ...prev,
                            halo: { ...prev.halo, intensity },
                          }))
                        }
                      />
                      <Slider
                        label="Épaisseur"
                        value={settings.halo.thickness}
                        accentColor={accentColor}
                        disabled={!settings.halo.enabled}
                        onChange={(thickness) =>
                          updateSettings((prev) => ({
                            ...prev,
                            halo: { ...prev.halo, thickness },
                          }))
                        }
                      />
                      <Slider
                        label="Traîne"
                        value={settings.halo.tail}
                        accentColor={accentColor}
                        disabled={!settings.halo.enabled}
                        onChange={(tail) =>
                          updateSettings((prev) => ({
                            ...prev,
                            halo: { ...prev.halo, tail },
                          }))
                        }
                      />
                      <Slider
                        label="Lueur"
                        value={settings.halo.glow}
                        accentColor={accentColor}
                        disabled={!settings.halo.enabled}
                        onChange={(glow) =>
                          updateSettings((prev) => ({
                            ...prev,
                            halo: { ...prev.halo, glow },
                          }))
                        }
                      />
                      <Slider
                        label="Particules"
                        value={settings.halo.particles}
                        accentColor={accentColor}
                        disabled={!settings.halo.enabled}
                        onChange={(particles) =>
                          updateSettings((prev) => ({
                            ...prev,
                            halo: { ...prev.halo, particles },
                          }))
                        }
                      />
                      <Toggle
                        label="Réagir au rythme"
                        checked={settings.halo.beatReactive}
                        accentColor={accentColor}
                        disabled={!settings.halo.enabled}
                        onChange={(beatReactive) =>
                          updateSettings((prev) => ({
                            ...prev,
                            halo: { ...prev.halo, beatReactive },
                          }))
                        }
                      />

                      {/* Glass card « Musique » with live 16-bar level meter + reaction sliders */}
                      <div
                        className={`mt-1.5 space-y-1.5 rounded-[12px] border border-white/10 bg-white/[0.04] px-3 py-2.5 backdrop-blur-md transition-opacity duration-300 ${
                          settings.halo.enabled && settings.halo.beatReactive
                            ? 'opacity-100'
                            : 'opacity-45'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-white/55">
                            Musique
                          </span>
                        </div>
                        <MusicLevelMeter
                          active={active}
                          enabled={settings.halo.enabled}
                          beatReactive={settings.halo.beatReactive}
                          sensitivity={settings.halo.sensitivity}
                          reaction={settings.halo.reaction}
                          smoothness={settings.halo.smoothness}
                          accentColor={accentColor}
                        />
                        <div className="space-y-0.5 pt-1">
                          <Slider
                            label="Sensibilité"
                            value={settings.halo.sensitivity}
                            accentColor={accentColor}
                            disabled={!settings.halo.enabled || !settings.halo.beatReactive}
                            onChange={(sensitivity) =>
                              updateSettings((prev) => ({
                                ...prev,
                                halo: { ...prev.halo, sensitivity },
                              }))
                            }
                          />
                          <Slider
                            label="Réaction"
                            value={settings.halo.reaction}
                            accentColor={accentColor}
                            disabled={!settings.halo.enabled || !settings.halo.beatReactive}
                            onChange={(reaction) =>
                              updateSettings((prev) => ({
                                ...prev,
                                halo: { ...prev.halo, reaction },
                              }))
                            }
                          />
                          <Slider
                            label="Lissage"
                            value={settings.halo.smoothness}
                            accentColor={accentColor}
                            disabled={!settings.halo.enabled || !settings.halo.beatReactive}
                            onChange={(smoothness) =>
                              updateSettings((prev) => ({
                                ...prev,
                                halo: { ...prev.halo, smoothness },
                              }))
                            }
                          />
                        </div>
                      </div>

                      {/* Style de la lumière + live mini preview */}
                      <div
                        className={`space-y-1.5 pt-1.5 transition-opacity duration-300 ${
                          settings.halo.enabled ? 'opacity-100' : 'opacity-45'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2.5">
                          <label
                            htmlFor="halo-style-select"
                            className="text-[13px] leading-tight text-white/85"
                          >
                            Style de la lumière
                          </label>
                          <select
                            id="halo-style-select"
                            value={settings.halo.style}
                            disabled={!settings.halo.enabled}
                            onChange={(e) =>
                              updateSettings((prev) => ({
                                ...prev,
                                halo: { ...prev.halo, style: e.target.value as HaloStyle },
                              }))
                            }
                            className="cursor-pointer rounded-[9px] border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[12px] text-white/90 focus:border-white/30 focus:outline-none disabled:cursor-not-allowed"
                          >
                            {HALO_STYLES.map((opt) => (
                              <option
                                key={opt.value}
                                value={opt.value}
                                className="bg-[#141418] text-white"
                              >
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Animated preview reusing Halo in embedded mode */}
                        <div
                          aria-hidden="true"
                          className="relative h-[68px] w-full overflow-hidden rounded-[12px] border border-white/10 bg-[#050608]"
                        >
                          <Halo embedded alwaysVisible />
                          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <span className="text-[10.5px] uppercase tracking-[0.12em] text-white/40">
                              {HALO_STYLES.find((s) => s.value === settings.halo.style)?.label ??
                                'Classique'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Emplacement */}
                      <div
                        className={`flex items-center justify-between gap-2.5 pt-1.5 transition-opacity duration-300 ${
                          settings.halo.enabled ? 'opacity-100' : 'opacity-45'
                        }`}
                      >
                        <label
                          htmlFor="halo-placement-select"
                          className="text-[13px] leading-tight text-white/85"
                        >
                          Emplacement
                        </label>
                        <select
                          id="halo-placement-select"
                          value={settings.halo.placement}
                          disabled={!settings.halo.enabled}
                          onChange={(e) =>
                            updateSettings((prev) => ({
                              ...prev,
                              halo: { ...prev.halo, placement: e.target.value as HaloPlacement },
                            }))
                          }
                          className="cursor-pointer rounded-[9px] border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[12px] text-white/90 focus:border-white/30 focus:outline-none disabled:cursor-not-allowed"
                        >
                          {HALO_PLACEMENTS.map((opt) => (
                            <option
                              key={opt.value}
                              value={opt.value}
                              className="bg-[#141418] text-white"
                            >
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Écran */}
                      <div
                        className={`flex items-center justify-between gap-2.5 pt-1.5 transition-opacity duration-300 ${
                          settings.halo.enabled ? 'opacity-100' : 'opacity-45'
                        }`}
                      >
                        <label
                          htmlFor="halo-screen-select"
                          className="text-[13px] leading-tight text-white/85"
                        >
                          Écran
                        </label>
                        {displays.length > 1 ? (
                          <select
                            id="halo-screen-select"
                            value={
                              settings.halo.screen === 'all' ||
                              settings.halo.screen === 'primary' ||
                              displays.some((d) => d.id === settings.halo.screen)
                                ? settings.halo.screen
                                : 'all'
                            }
                            disabled={!settings.halo.enabled}
                            onChange={(e) =>
                              updateSettings((prev) => ({
                                ...prev,
                                halo: { ...prev.halo, screen: e.target.value },
                              }))
                            }
                            className="max-w-[185px] cursor-pointer rounded-[9px] border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[12px] text-white/90 focus:border-white/30 focus:outline-none disabled:cursor-not-allowed"
                          >
                            <option value="all" className="bg-[#141418] text-white">
                              Tous les écrans
                            </option>
                            <option value="primary" className="bg-[#141418] text-white">
                              Écran principal
                            </option>
                            {displays.map((d) => (
                              <option key={d.id} value={d.id} className="bg-[#141418] text-white">
                                {d.label}
                                {d.primary ? ' (principal)' : ''}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[12px] text-white/45">Un seul écran détecté</span>
                        )}
                      </div>

                      {/* Quand une app est devant */}
                      <div
                        className={`flex items-center justify-between gap-2.5 pt-1.5 transition-opacity duration-300 ${
                          settings.halo.enabled ? 'opacity-100' : 'opacity-45'
                        }`}
                      >
                        <label
                          htmlFor="halo-visibility-select"
                          className="text-[13px] leading-tight text-white/85"
                        >
                          Quand une app est devant
                        </label>
                        <select
                          id="halo-visibility-select"
                          value={settings.halo.visibility}
                          disabled={!settings.halo.enabled}
                          onChange={(e) =>
                            updateSettings((prev) => ({
                              ...prev,
                              halo: { ...prev.halo, visibility: e.target.value as HaloVisibility },
                            }))
                          }
                          className="max-w-[175px] cursor-pointer rounded-[9px] border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[12px] text-white/90 focus:border-white/30 focus:outline-none disabled:cursor-not-allowed"
                        >
                          {HALO_VISIBILITIES.map((opt) => (
                            <option
                              key={opt.value}
                              value={opt.value}
                              className="bg-[#141418] text-white"
                            >
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-0.5 pt-0.5">
                        <Toggle
                          label="Économie sur batterie"
                          checked={settings.halo.batterySaver}
                          accentColor={accentColor}
                          disabled={!settings.halo.enabled}
                          onChange={(batterySaver) =>
                            updateSettings((prev) => ({
                              ...prev,
                              halo: { ...prev.halo, batterySaver },
                            }))
                          }
                        />
                        <Toggle
                          label="Mode optimisé"
                          checked={settings.halo.optimized}
                          accentColor={accentColor}
                          disabled={!settings.halo.enabled}
                          onChange={(optimized) =>
                            updateSettings((prev) => ({
                              ...prev,
                              halo: { ...prev.halo, optimized },
                            }))
                          }
                        />
                      </div>
                    </div>
                  </section>
                </>
              )}

              {activeTab === 'desktop' && (
                <>
                  {/* Section Bureau */}
                  <section>
                    <h2 className="mb-0.5 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                      Bureau
                    </h2>
                    <p className="mb-2.5 text-[11.5px] leading-snug text-white/45">
                      Horloge et paroles posées sur ton fond d&apos;écran
                    </p>

                    <div className="space-y-2">
                      {/* Écran */}
                      <div className="flex items-center justify-between gap-2.5">
                        <label
                          htmlFor="desktop-screen-select"
                          className="text-[13px] leading-tight text-white/85"
                        >
                          Écran
                        </label>
                        {displays.length > 1 ? (
                          <select
                            id="desktop-screen-select"
                            value={
                              settings.desktop.screen === 'primary' ||
                              displays.some((d) => d.id === settings.desktop.screen)
                                ? settings.desktop.screen
                                : 'primary'
                            }
                            onChange={(e) =>
                              updateSettings((prev) => ({
                                ...prev,
                                desktop: { ...prev.desktop, screen: e.target.value },
                              }))
                            }
                            className="max-w-[185px] cursor-pointer rounded-[9px] border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[12px] text-white/90 focus:border-white/30 focus:outline-none"
                          >
                            <option value="primary" className="bg-[#141418] text-white">
                              Écran principal
                            </option>
                            {displays.map((d) => (
                              <option key={d.id} value={d.id} className="bg-[#141418] text-white">
                                {d.label}
                                {d.primary ? ' (principal)' : ''}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[12px] text-white/45">Un seul écran détecté</span>
                        )}
                      </div>

                      {/* Sous-section Horloge */}
                      <div className="pt-1">
                        <div className="mb-1 text-[10.5px] font-normal uppercase tracking-[0.12em] text-white/40">
                          Horloge
                        </div>

                        <div
                          className={`transition-opacity duration-300 ease-out ${
                            isGlassMode || isAppMode ? 'opacity-100' : 'opacity-50'
                          }`}
                        >
                          <div className="mb-0.5 text-[10px] font-normal uppercase tracking-[0.12em] text-white/40">
                            Bureau et application
                          </div>
                          <Toggle
                            label="Afficher l'horloge"
                            checked={settings.desktop.clock.enabled}
                            accentColor={accentColor}
                            onChange={(enabled) =>
                              updateSettings((prev) => ({
                                ...prev,
                                desktop: {
                                  ...prev.desktop,
                                  clock: { ...prev.desktop.clock, enabled },
                                },
                              }))
                            }
                          />
                        </div>

                        <div className="mt-1 space-y-2">
                          {/* Style (Fine / Verre) */}
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-[13px] leading-tight text-white/85">Style</span>
                            <div
                              role="group"
                              aria-label="Style de l'horloge"
                              className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                            >
                              {CLOCK_STYLES.map((item) => {
                                const active = settings.desktop.clock.style === item.value;
                                return (
                                  <button
                                    key={item.value}
                                    type="button"
                                    onClick={() =>
                                      updateSettings((prev) => ({
                                        ...prev,
                                        desktop: {
                                          ...prev.desktop,
                                          clock: { ...prev.desktop.clock, style: item.value },
                                        },
                                      }))
                                    }
                                    className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[12px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                      active
                                        ? 'font-semibold text-[#050608] shadow-sm'
                                        : 'font-normal text-white/65 hover:text-white'
                                    }`}
                                    style={
                                      active
                                        ? {
                                            backgroundColor: accentColor,
                                            boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                          }
                                        : undefined
                                    }
                                  >
                                    {item.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Sliders Verre : Hauteur & Graisse */}
                          {settings.desktop.clock.style === 'glass' && (
                            <div className="space-y-0.5">
                              <Slider
                                label="Hauteur"
                                value={settings.desktop.clock.height}
                                min={100}
                                max={220}
                                step={5}
                                unit="%"
                                accentColor={accentColor}
                                onChange={(height) =>
                                  updateSettings((prev) => ({
                                    ...prev,
                                    desktop: {
                                      ...prev.desktop,
                                      clock: { ...prev.desktop.clock, height },
                                    },
                                  }))
                                }
                              />
                              <Slider
                                label="Graisse"
                                value={settings.desktop.clock.weight}
                                min={100}
                                max={500}
                                step={10}
                                unit=""
                                accentColor={accentColor}
                                onChange={(weight) =>
                                  updateSettings((prev) => ({
                                    ...prev,
                                    desktop: {
                                      ...prev.desktop,
                                      clock: { ...prev.desktop.clock, weight },
                                    },
                                  }))
                                }
                              />
                            </div>
                          )}

                          {/* Format */}
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-[13px] leading-tight text-white/85">Format</span>
                            <div
                              role="group"
                              aria-label="Format de l'horloge"
                              className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                            >
                              {CLOCK_FORMATS.map((item) => {
                                const active = settings.desktop.clock.format === item.value;
                                return (
                                  <button
                                    key={item.value}
                                    type="button"
                                    onClick={() =>
                                      updateSettings((prev) => ({
                                        ...prev,
                                        desktop: {
                                          ...prev.desktop,
                                          clock: { ...prev.desktop.clock, format: item.value },
                                        },
                                      }))
                                    }
                                    className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[12px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                      active
                                        ? 'font-semibold text-[#050608] shadow-sm'
                                        : 'font-normal text-white/65 hover:text-white'
                                    }`}
                                    style={
                                      active
                                        ? {
                                            backgroundColor: accentColor,
                                            boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                          }
                                        : undefined
                                    }
                                  >
                                    {item.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-0.5">
                            <Toggle
                              label="Afficher la date"
                              checked={settings.desktop.clock.showDate}
                              accentColor={accentColor}
                              onChange={(showDate) =>
                                updateSettings((prev) => ({
                                  ...prev,
                                  desktop: {
                                    ...prev.desktop,
                                    clock: { ...prev.desktop.clock, showDate },
                                  },
                                }))
                              }
                            />
                            <Toggle
                              label="Afficher les secondes"
                              checked={settings.desktop.clock.showSeconds}
                              accentColor={accentColor}
                              onChange={(showSeconds) =>
                                updateSettings((prev) => ({
                                  ...prev,
                                  desktop: {
                                    ...prev.desktop,
                                    clock: { ...prev.desktop.clock, showSeconds },
                                  },
                                }))
                              }
                            />
                          </div>

                          {/* Taille */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] leading-tight text-white/85">Taille</span>
                            <div
                              role="group"
                              aria-label="Taille de l'horloge"
                              className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                            >
                              {CLOCK_SIZES.map((item) => {
                                const active = settings.desktop.clock.size === item.value;
                                return (
                                  <button
                                    key={item.value}
                                    type="button"
                                    onClick={() =>
                                      updateSettings((prev) => ({
                                        ...prev,
                                        desktop: {
                                          ...prev.desktop,
                                          clock: { ...prev.desktop.clock, size: item.value },
                                        },
                                      }))
                                    }
                                    className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2 py-1 text-[11.5px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                      active
                                        ? 'font-semibold text-[#050608] shadow-sm'
                                        : 'font-normal text-white/65 hover:text-white'
                                    }`}
                                    style={
                                      active
                                        ? {
                                            backgroundColor: accentColor,
                                            boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                          }
                                        : undefined
                                    }
                                  >
                                    {item.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Position */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] leading-tight text-white/85">
                              Position
                            </span>
                            <div
                              role="group"
                              aria-label="Position de l'horloge"
                              className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                            >
                              {CLOCK_POSITIONS.map((item) => {
                                const active = settings.desktop.clock.position === item.value;
                                return (
                                  <button
                                    key={item.value}
                                    type="button"
                                    onClick={() =>
                                      updateSettings((prev) => ({
                                        ...prev,
                                        desktop: {
                                          ...prev.desktop,
                                          clock: { ...prev.desktop.clock, position: item.value },
                                        },
                                      }))
                                    }
                                    className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2 py-1 text-[11px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                      active
                                        ? 'font-semibold text-[#050608] shadow-sm'
                                        : 'font-normal text-white/65 hover:text-white'
                                    }`}
                                    style={
                                      active
                                        ? {
                                            backgroundColor: accentColor,
                                            boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                          }
                                        : undefined
                                    }
                                  >
                                    {item.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Couleur */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] leading-tight text-white/85">Couleur</span>
                            <div
                              role="group"
                              aria-label="Couleur de l'horloge"
                              className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                            >
                              {CLOCK_COLORS.map((item) => {
                                const active = settings.desktop.clock.color === item.value;
                                return (
                                  <button
                                    key={item.value}
                                    type="button"
                                    onClick={() =>
                                      updateSettings((prev) => ({
                                        ...prev,
                                        desktop: {
                                          ...prev.desktop,
                                          clock: { ...prev.desktop.clock, color: item.value },
                                        },
                                      }))
                                    }
                                    className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[12px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                      active
                                        ? 'font-semibold text-[#050608] shadow-sm'
                                        : 'font-normal text-white/65 hover:text-white'
                                    }`}
                                    style={
                                      active
                                        ? {
                                            backgroundColor: accentColor,
                                            boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                          }
                                        : undefined
                                    }
                                  >
                                    {item.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Sous-section Paroles géantes */}
                      <div className="pt-2">
                        <div className="mb-1 text-[10.5px] font-normal uppercase tracking-[0.12em] text-white/40">
                          Paroles géantes
                        </div>

                        <div
                          className={`transition-opacity duration-300 ease-out ${
                            isGlassMode || isAppMode ? 'opacity-100' : 'opacity-50'
                          }`}
                        >
                          <div className="mb-0.5 text-[10px] font-normal uppercase tracking-[0.12em] text-white/40">
                            Bureau et application
                          </div>
                          <Toggle
                            label="Afficher les paroles géantes"
                            checked={settings.desktop.lyrics.enabled}
                            accentColor={accentColor}
                            onChange={(enabled) =>
                              updateSettings((prev) => ({
                                ...prev,
                                desktop: {
                                  ...prev.desktop,
                                  lyrics: { ...prev.desktop.lyrics, enabled },
                                },
                              }))
                            }
                          />
                        </div>

                        <div className="mt-1 space-y-2">
                          {/* Taille */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] leading-tight text-white/85">Taille</span>
                            <div
                              role="group"
                              aria-label="Taille des paroles géantes"
                              className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                            >
                              {GIANT_LYRICS_SIZES.map((item) => {
                                const active = settings.desktop.lyrics.size === item.value;
                                return (
                                  <button
                                    key={item.value}
                                    type="button"
                                    onClick={() =>
                                      updateSettings((prev) => ({
                                        ...prev,
                                        desktop: {
                                          ...prev.desktop,
                                          lyrics: { ...prev.desktop.lyrics, size: item.value },
                                        },
                                      }))
                                    }
                                    className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[11.5px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                      active
                                        ? 'font-semibold text-[#050608] shadow-sm'
                                        : 'font-normal text-white/65 hover:text-white'
                                    }`}
                                    style={
                                      active
                                        ? {
                                            backgroundColor: accentColor,
                                            boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                          }
                                        : undefined
                                    }
                                  >
                                    {item.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Position */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] leading-tight text-white/85">
                              Position
                            </span>
                            <div
                              role="group"
                              aria-label="Position des paroles géantes"
                              className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                            >
                              {GIANT_LYRICS_POSITIONS.map((item) => {
                                const active = settings.desktop.lyrics.position === item.value;
                                return (
                                  <button
                                    key={item.value}
                                    type="button"
                                    onClick={() =>
                                      updateSettings((prev) => ({
                                        ...prev,
                                        desktop: {
                                          ...prev.desktop,
                                          lyrics: { ...prev.desktop.lyrics, position: item.value },
                                        },
                                      }))
                                    }
                                    className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[12px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                      active
                                        ? 'font-semibold text-[#050608] shadow-sm'
                                        : 'font-normal text-white/65 hover:text-white'
                                    }`}
                                    style={
                                      active
                                        ? {
                                            backgroundColor: accentColor,
                                            boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                          }
                                        : undefined
                                    }
                                  >
                                    {item.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Couleur */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] leading-tight text-white/85">Couleur</span>
                            <div
                              role="group"
                              aria-label="Couleur des paroles géantes"
                              className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                            >
                              {GIANT_LYRICS_COLORS.map((item) => {
                                const active = settings.desktop.lyrics.color === item.value;
                                return (
                                  <button
                                    key={item.value}
                                    type="button"
                                    onClick={() =>
                                      updateSettings((prev) => ({
                                        ...prev,
                                        desktop: {
                                          ...prev.desktop,
                                          lyrics: { ...prev.desktop.lyrics, color: item.value },
                                        },
                                      }))
                                    }
                                    className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[12px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                      active
                                        ? 'font-semibold text-[#050608] shadow-sm'
                                        : 'font-normal text-white/65 hover:text-white'
                                    }`}
                                    style={
                                      active
                                        ? {
                                            backgroundColor: accentColor,
                                            boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                          }
                                        : undefined
                                    }
                                  >
                                    {item.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <Toggle
                            label="Majuscules"
                            checked={settings.desktop.lyrics.uppercase}
                            accentColor={accentColor}
                            onChange={(uppercase) =>
                              updateSettings((prev) => ({
                                ...prev,
                                desktop: {
                                  ...prev.desktop,
                                  lyrics: { ...prev.desktop.lyrics, uppercase },
                                },
                              }))
                            }
                          />

                          {/* Police des paroles géantes (liste personnalisée pour rendre chaque police) */}
                          <div ref={fontMenuRef} className="relative flex items-center justify-between gap-2.5">
                            <span
                              id="desktop-lyrics-font-label"
                              className="text-[13px] leading-tight text-white/85"
                            >
                              Police
                            </span>
                            {(() => {
                              const currentDef = getLyricsFontDef(settings.desktop.lyrics.font);
                              const currentInstalled =
                                installedLyricsFonts[currentDef.value] || Boolean(currentDef.isSystem);
                              return (
                                <button
                                  type="button"
                                  aria-labelledby="desktop-lyrics-font-label"
                                  aria-haspopup="listbox"
                                  aria-expanded={fontMenuOpen}
                                  disabled={!settings.desktop.lyrics.enabled}
                                  onClick={() => setFontMenuOpen((v) => !v)}
                                  className="flex min-w-[164px] cursor-pointer items-center justify-between gap-2 rounded-[9px] border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[12.5px] text-white/92 transition-colors hover:bg-white/[0.1] focus-visible:border-white/30 focus-visible:outline-none disabled:cursor-not-allowed"
                                >
                                  <span
                                    className="truncate text-left"
                                    style={{
                                      fontFamily: currentInstalled
                                        ? currentDef.stack
                                        : GEORGIA_FALLBACK_STACK,
                                      fontWeight: currentDef.weight,
                                    }}
                                  >
                                    {currentDef.label}
                                    {!currentInstalled && (
                                      <span className="ml-1 font-sans text-[10.5px] font-normal text-white/45">
                                        (non installée)
                                      </span>
                                    )}
                                  </span>
                                  <ChevronDownIcon
                                    size={13}
                                    className={`shrink-0 text-white/55 transition-transform duration-150 ${
                                      fontMenuOpen ? 'rotate-180' : ''
                                    }`}
                                  />
                                </button>
                              );
                            })()}
                            {fontMenuOpen && settings.desktop.lyrics.enabled && (
                              <div
                                role="listbox"
                                aria-labelledby="desktop-lyrics-font-label"
                                className="absolute right-0 top-[calc(100%+6px)] z-40 w-[230px] overflow-hidden rounded-[12px] border border-white/14 bg-[#141418]/95 p-1 shadow-[0_14px_38px_rgba(0,0,0,0.55)] backdrop-blur-xl"
                              >
                                {DESKTOP_LYRICS_FONTS.map((opt) => {
                                  const active = settings.desktop.lyrics.font === opt.value;
                                  const installed =
                                    installedLyricsFonts[opt.value] || Boolean(opt.isSystem);
                                  return (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      role="option"
                                      aria-selected={active}
                                      onClick={() => {
                                        updateSettings((prev) => ({
                                          ...prev,
                                          desktop: {
                                            ...prev.desktop,
                                            lyrics: {
                                              ...prev.desktop.lyrics,
                                              font: opt.value as DesktopLyricsFont,
                                            },
                                          },
                                        }));
                                        setFontMenuOpen(false);
                                      }}
                                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[13px] transition-colors ${
                                        active
                                          ? 'bg-white/14 text-white'
                                          : 'text-white/85 hover:bg-white/[0.08] hover:text-white'
                                      }`}
                                    >
                                      <span className="min-w-0 truncate">
                                        <span
                                          style={{
                                            fontFamily: installed
                                              ? opt.stack
                                              : GEORGIA_FALLBACK_STACK,
                                            fontWeight: opt.weight,
                                          }}
                                        >
                                          {opt.label}
                                        </span>
                                        {!installed && (
                                          <span className="ml-1.5 font-sans text-[10.5px] font-normal text-white/45">
                                            (non installée)
                                          </span>
                                        )}
                                      </span>
                                      {active && (
                                        <CheckIcon
                                          size={13}
                                          className="shrink-0 text-white/85"
                                        />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <Toggle
                            label="Italique"
                            checked={settings.desktop.lyrics.italic}
                            accentColor={accentColor}
                            onChange={(italic) =>
                              updateSettings((prev) => ({
                                ...prev,
                                desktop: {
                                  ...prev.desktop,
                                  lyrics: { ...prev.desktop.lyrics, italic },
                                },
                              }))
                            }
                          />

                          {/* Disposition : Une ligne / Empilée */}
                          <div className="space-y-1.5">
                            <span className="block text-[13px] leading-tight text-white/85">
                              Disposition
                            </span>
                            <div
                              role="group"
                              aria-label="Disposition des paroles géantes"
                              className="flex gap-0.5 rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                            >
                              {GIANT_LYRICS_LAYOUTS.map((item) => {
                                const active = settings.desktop.lyrics.layout === item.value;
                                return (
                                  <button
                                    key={item.value}
                                    type="button"
                                    aria-pressed={active}
                                    disabled={!settings.desktop.lyrics.enabled}
                                    onClick={() =>
                                      updateSettings((prev) => ({
                                        ...prev,
                                        desktop: {
                                          ...prev.desktop,
                                          lyrics: {
                                            ...prev.desktop.lyrics,
                                            layout: item.value,
                                          },
                                        },
                                      }))
                                    }
                                    className={`flex-1 cursor-pointer rounded-[8px] px-2.5 py-1.5 text-[12px] font-medium transition-all duration-150 disabled:cursor-not-allowed ${
                                      active
                                        ? 'bg-white text-[#050608] shadow-sm'
                                        : 'text-white/65 hover:bg-white/[0.06] hover:text-white/95'
                                    }`}
                                  >
                                    {item.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <Toggle
                            label="Mots en couleur"
                            checked={settings.desktop.lyrics.accentWords}
                            accentColor={accentColor}
                            onChange={(accentWords) =>
                              updateSettings((prev) => ({
                                ...prev,
                                desktop: {
                                  ...prev.desktop,
                                  lyrics: { ...prev.desktop.lyrics, accentWords },
                                },
                              }))
                            }
                          />

                          <Toggle
                            label="Titre au début du morceau"
                            checked={settings.desktop.lyrics.showTitle}
                            accentColor={accentColor}
                            onChange={(showTitle) =>
                              updateSettings((prev) => ({
                                ...prev,
                                desktop: {
                                  ...prev.desktop,
                                  lyrics: { ...prev.desktop.lyrics, showTitle },
                                },
                              }))
                            }
                          />

                          {/* Style des paroles géantes + aperçu en direct */}
                          <div className="space-y-1.5 pt-1.5">
                            <div className="flex items-center justify-between gap-2.5">
                              <label
                                htmlFor="desktop-lyrics-style-select"
                                className="text-[13px] leading-tight text-white/85"
                              >
                                Style
                              </label>
                              <select
                                id="desktop-lyrics-style-select"
                                value={settings.desktop.lyrics.style}
                                disabled={!settings.desktop.lyrics.enabled}
                                onChange={(e) =>
                                  updateSettings((prev) => ({
                                    ...prev,
                                    desktop: {
                                      ...prev.desktop,
                                      lyrics: {
                                        ...prev.desktop.lyrics,
                                        style: e.target.value as DesktopLyricsStyle,
                                      },
                                    },
                                  }))
                                }
                                className="cursor-pointer rounded-[9px] border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[12px] text-white/90 focus:border-white/30 focus:outline-none disabled:cursor-not-allowed"
                              >
                                {DESKTOP_LYRICS_STYLES.map((opt) => (
                                  <option
                                    key={opt.value}
                                    value={opt.value}
                                    className="bg-[#141418] text-white"
                                  >
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <LyricsStylePreview
                              style={settings.desktop.lyrics.style}
                              text={previewLyricLine}
                              color={settings.desktop.lyrics.color}
                              uppercase={settings.desktop.lyrics.uppercase}
                              font={settings.desktop.lyrics.font}
                              italic={settings.desktop.lyrics.italic}
                              layout={settings.desktop.lyrics.layout}
                              accentWords={settings.desktop.lyrics.accentWords}
                              palette={palette}
                              artGradient={lyricsPreviewGradient}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Sous-section Fond d'écran animé */}
                      {isAppMode ? (
                        <div className="pt-2">
                          <p className="text-[12px] leading-snug text-white/55">
                            En mode application, le fond se choisit dans Application → Fond{' '}
                            <button
                              type="button"
                              onClick={() => navigateToSection('app', 'appBg')}
                              className="cursor-pointer font-medium text-white/85 underline decoration-white/35 underline-offset-2 transition-colors hover:text-white hover:decoration-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                            >
                              Choisir le fond
                            </button>
                          </p>
                        </div>
                      ) : (
                        <div className="pt-2">
                          <div className="mb-1 text-[10.5px] font-normal uppercase tracking-[0.11em] text-white/40">
                            Fond d&apos;écran animé
                          </div>
                          <div className="space-y-1.5">
                            <span className="block text-[13px] leading-tight text-white/85">
                              Fond
                            </span>
                            <div
                              role="group"
                              aria-label="Fond d'écran animé"
                              className="flex gap-0.5 rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                            >
                              {DESKTOP_WALLPAPERS.map((item) => {
                                const active = settings.desktop.wallpaper === item.value;
                                return (
                                  <button
                                    key={item.value}
                                    type="button"
                                    onClick={() =>
                                      updateSettings((prev) =>
                                        withComputedVideoEnabled({
                                          ...prev,
                                          desktop: { ...prev.desktop, wallpaper: item.value },
                                        })
                                      )
                                    }
                                    className={`flex-1 cursor-pointer whitespace-nowrap rounded-[8px] px-2 py-1 text-[11.5px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                      active
                                        ? 'font-semibold text-[#050608] shadow-sm'
                                        : 'font-normal text-white/65 hover:text-white'
                                    }`}
                                    style={
                                      active
                                        ? {
                                            backgroundColor: accentColor,
                                            boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                          }
                                        : undefined
                                    }
                                  >
                                    {item.label}
                                  </button>
                                );
                              })}
                            </div>
                            {settings.desktop.wallpaper === 'video' && !youtubeStatus.configured && (
                              <button
                                type="button"
                                onClick={() => navigateToSection('general', 'clips')}
                                className="cursor-pointer text-left text-[11.5px] leading-snug text-[#FBBF24] underline decoration-[#FBBF24]/40 underline-offset-2 transition-colors hover:decoration-[#FBBF24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                              >
                                Ajoute ta clé YouTube dans Clips
                              </button>
                            )}
                            <p className="text-[11px] leading-snug text-white/40">
                              Derrière les icônes du bureau (modes lecteur en verre et mini)
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </section>

                  <div className="h-px bg-white/[0.07]" />

                  {/* Lecteur toujours au premier plan (mode lecteur en verre) */}
                  <div
                    className={`transition-opacity duration-300 ease-out ${
                      isGlassMode ? 'opacity-100' : 'opacity-50'
                    }`}
                  >
                    <div className="mb-0.5 text-[10.5px] font-normal uppercase tracking-[0.12em] text-white/40">
                      Mode lecteur en verre
                    </div>
                    <Toggle
                      label="Lecteur toujours au premier plan"
                      checked={settings.glass.alwaysOnTop}
                      accentColor={accentColor}
                      onChange={(alwaysOnTop) =>
                        updateSettings((prev) => ({
                          ...prev,
                          glass: { ...prev.glass, alwaysOnTop },
                        }))
                      }
                    />
                  </div>

                  <div className="h-px bg-white/[0.07]" />

                  {/* Mini-mode sections: Lecteur & Paroles */}
                  <div
                    className={`space-y-3.5 transition-opacity duration-300 ease-out ${
                      isMiniMode ? 'opacity-100' : 'opacity-50'
                    }`}
                  >
                    <div className="text-[10.5px] font-normal uppercase tracking-[0.12em] text-white/40">
                      Mode mini-lecteur
                    </div>

                    <section>
                      <h2 className="mb-1 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                        Lecteur
                      </h2>
                      <div className="space-y-0.5">
                        <Toggle
                          label="Afficher le lecteur"
                          checked={settings.player.enabled}
                          accentColor={accentColor}
                          onChange={(enabled) =>
                            updateSettings((prev) => ({
                              ...prev,
                              player: { ...prev.player, enabled },
                            }))
                          }
                        />
                        <Toggle
                          label="Toujours au premier plan"
                          checked={settings.player.alwaysOnTop}
                          accentColor={accentColor}
                          onChange={(alwaysOnTop) =>
                            updateSettings((prev) => ({
                              ...prev,
                              player: { ...prev.player, alwaysOnTop },
                            }))
                          }
                        />
                      </div>
                    </section>

                    <section>
                      <h2 className="mb-1 text-[11px] font-normal uppercase tracking-[0.12em] text-white/45">
                        Paroles
                      </h2>
                      <div className="space-y-2">
                        <Toggle
                          label="Afficher les paroles"
                          checked={settings.lyrics.enabled}
                          accentColor={accentColor}
                          onChange={(enabled) =>
                            updateSettings((prev) => ({
                              ...prev,
                              lyrics: { ...prev.lyrics, enabled },
                            }))
                          }
                        />

                        <div className="flex items-center justify-between gap-3 pt-0.5">
                          <span
                            className={`text-[14px] leading-tight transition-colors duration-300 ${
                              settings.lyrics.enabled ? 'text-white/85' : 'text-white/40'
                            }`}
                          >
                            Taille
                          </span>
                          <div
                            role="group"
                            aria-label="Taille des paroles"
                            className={`inline-flex rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5 ${
                              !settings.lyrics.enabled ? 'pointer-events-none opacity-45' : ''
                            }`}
                          >
                            {LYRICS_SIZES.map((item) => {
                              const active = settings.lyrics.size === item.value;
                              return (
                                <button
                                  key={item.value}
                                  type="button"
                                  onClick={() =>
                                    updateSettings((prev) => ({
                                      ...prev,
                                      lyrics: { ...prev.lyrics, size: item.value },
                                    }))
                                  }
                                  className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[12px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                    active
                                      ? 'font-semibold text-[#050608] shadow-sm'
                                      : 'font-normal text-white/65 hover:text-white'
                                  }`}
                                  style={
                                    active
                                      ? {
                                          backgroundColor: accentColor,
                                          boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                        }
                                      : undefined
                                  }
                                >
                                  {item.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </section>
                  </div>
                </>
              )}

              {activeTab === 'app' && (
                <section
                  className={`transition-opacity duration-300 ease-out ${
                    isAppMode ? 'opacity-100' : 'opacity-50'
                  }`}
                >
                  <div className="space-y-2">
                    <div
                      ref={appBgControlRef}
                      className="-m-1.5 space-y-1.5 rounded-[12px] p-1.5 transition-shadow duration-500 ease-out"
                      style={highlightStyle('appBg')}
                    >
                      <span className="block text-[13px] leading-tight text-white/85">Fond</span>
                      <div
                        role="group"
                        aria-label="Fond de l'application"
                        className="flex flex-wrap gap-0.5 rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                      >
                        {availableBackgrounds.map((item) => {
                          const active = settings.app.background === item.value;
                          return (
                            <button
                              key={item.value}
                              type="button"
                              onClick={() => setAppBackground(item.value)}
                              className={`flex-1 cursor-pointer whitespace-nowrap rounded-[8px] px-2 py-1 text-[11.5px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                active
                                  ? 'font-semibold text-[#050608] shadow-sm'
                                  : 'font-normal text-white/65 hover:text-white'
                              }`}
                              style={
                                active
                                  ? {
                                      backgroundColor: accentColor,
                                      boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                    }
                                  : undefined
                              }
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-0.5">
                      <Toggle
                        label="Lumière autour de la fenêtre"
                        checked={settings.app.halo}
                        accentColor={accentColor}
                        onChange={(halo) =>
                          updateSettings((prev) => ({
                            ...prev,
                            app: { ...prev.app, halo },
                          }))
                        }
                      />
                      <Toggle
                        label="Horloge"
                        checked={settings.app.clock}
                        accentColor={accentColor}
                        onChange={(clock) =>
                          updateSettings((prev) => ({
                            ...prev,
                            app: { ...prev.app, clock },
                          }))
                        }
                      />
                      <Toggle
                        label="Paroles géantes"
                        checked={settings.app.lyrics}
                        accentColor={accentColor}
                        onChange={(lyrics) =>
                          updateSettings((prev) => ({
                            ...prev,
                            app: { ...prev.app, lyrics },
                          }))
                        }
                      />
                      <Toggle
                        label="Masquer les commandes au repos"
                        checked={settings.app.autoHide}
                        accentColor={accentColor}
                        onChange={(autoHide) =>
                          updateSettings((prev) => ({
                            ...prev,
                            app: { ...prev.app, autoHide },
                          }))
                        }
                      />
                      <Toggle
                        label="Ouvrir en plein écran"
                        checked={settings.app.startFullscreen}
                        accentColor={accentColor}
                        onChange={(startFullscreen) =>
                          updateSettings((prev) => ({
                            ...prev,
                            app: { ...prev.app, startFullscreen },
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-2.5 border-t border-white/[0.06] pt-2.5">
                      <div className="space-y-1.5">
                        <span className="block text-[13px] leading-tight text-white/85">
                          Position du carrousel
                        </span>
                        <div
                          role="group"
                          aria-label="Position du carrousel"
                          className="flex gap-0.5 rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                        >
                          {APP_CAROUSEL_POSITIONS.map((item) => {
                            const active = settings.app.carousel.position === item.value;
                            return (
                              <button
                                key={item.value}
                                type="button"
                                onClick={() =>
                                  updateSettings((prev) => ({
                                    ...prev,
                                    app: {
                                      ...prev.app,
                                      carousel: {
                                        ...prev.app.carousel,
                                        position: item.value,
                                      },
                                    },
                                  }))
                                }
                                className={`flex-1 cursor-pointer whitespace-nowrap rounded-[8px] px-2 py-1 text-[11.5px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                  active
                                    ? 'font-semibold text-[#050608] shadow-sm'
                                    : 'font-normal text-white/65 hover:text-white'
                                }`}
                                style={
                                  active
                                    ? {
                                        backgroundColor: accentColor,
                                        boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                      }
                                    : undefined
                                }
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Toggle
                          label="Paroles avec les pochettes"
                          checked={settings.app.carousel.lyrics}
                          accentColor={accentColor}
                          onChange={(lyrics) =>
                            updateSettings((prev) => ({
                              ...prev,
                              app: {
                                ...prev.app,
                                carousel: {
                                  ...prev.app.carousel,
                                  lyrics,
                                },
                              },
                            }))
                          }
                        />
                        <p className="text-[12px] leading-snug text-white/55">
                          En haut : paroles en dessous · Au centre : paroles à droite · En bas :
                          paroles au-dessus
                        </p>
                      </div>

                      <Slider
                        label="Taille du carrousel"
                        value={settings.app.carousel.size}
                        min={70}
                        max={130}
                        unit="%"
                        accentColor={accentColor}
                        onChange={(size) =>
                          updateSettings((prev) => ({
                            ...prev,
                            app: {
                              ...prev.app,
                              carousel: {
                                ...prev.app.carousel,
                                size: Math.round(size),
                              },
                            },
                          }))
                        }
                      />

                      <div className="space-y-1.5">
                        <span className="block text-[13px] leading-tight text-white/85">
                          Taille du lecteur
                        </span>
                        <div
                          role="group"
                          aria-label="Taille du lecteur"
                          className="flex gap-0.5 rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                        >
                          {APP_PLAYER_SIZES.map((item) => {
                            const active = settings.app.player.size === item.value;
                            return (
                              <button
                                key={item.value}
                                type="button"
                                onClick={() =>
                                  updateSettings((prev) => ({
                                    ...prev,
                                    app: {
                                      ...prev.app,
                                      player: {
                                        ...prev.app.player,
                                        size: item.value,
                                      },
                                    },
                                  }))
                                }
                                className={`flex-1 cursor-pointer whitespace-nowrap rounded-[8px] px-2 py-1 text-[11.5px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                  active
                                    ? 'font-semibold text-[#050608] shadow-sm'
                                    : 'font-normal text-white/65 hover:text-white'
                                }`}
                                style={
                                  active
                                    ? {
                                        backgroundColor: accentColor,
                                        boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                      }
                                    : undefined
                                }
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <span className="block text-[13px] leading-tight text-white/85">
                          Taille de la liste
                        </span>
                        <div
                          role="group"
                          aria-label="Taille de la liste"
                          className="flex gap-0.5 rounded-[10px] border border-white/10 bg-white/[0.05] p-0.5"
                        >
                          {APP_PANEL_SIZES.map((item) => {
                            const active = settings.app.panelSize === item.value;
                            return (
                              <button
                                key={item.value}
                                type="button"
                                onClick={() =>
                                  updateSettings((prev) => ({
                                    ...prev,
                                    app: {
                                      ...prev.app,
                                      panelSize: item.value,
                                    },
                                  }))
                                }
                                className={`flex-1 cursor-pointer whitespace-nowrap rounded-[8px] px-2 py-1 text-[11.5px] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                  active
                                    ? 'font-semibold text-[#050608] shadow-sm'
                                    : 'font-normal text-white/65 hover:text-white'
                                }`}
                                style={
                                  active
                                    ? {
                                        backgroundColor: accentColor,
                                        boxShadow: `0 2px 10px ${hexWithAlpha(accentColor, 0.35)}`,
                                      }
                                    : undefined
                                }
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {hasCustomAppLayout(settings.app.layout) && (
                      <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] pt-3">
                        <span className="text-[13px] leading-tight text-white/85">
                          Disposition personnalisée
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateSettings((prev) => ({
                              ...prev,
                              app: {
                                ...prev.app,
                                layout: {},
                              },
                            }))
                          }
                          className="shrink-0 cursor-pointer rounded-[10px] border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[12px] font-medium text-white/85 transition-colors hover:border-white/25 hover:bg-white/[0.13] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                        >
                          Réinitialiser la disposition
                        </button>
                      </div>
                    )}

                    <p className="text-[11.5px] leading-snug text-white/45">
                      Le style de l&apos;horloge et des paroles se règle dans{' '}
                      <button
                        type="button"
                        onClick={() => navigateToSection('desktop')}
                        className="cursor-pointer text-white/70 underline decoration-white/30 underline-offset-2 transition-colors hover:text-white hover:decoration-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                      >
                        Bureau
                      </button>
                      .
                    </p>
                  </div>
                </section>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.06] pt-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-white/35">
              <span>Lazy Ice v{footerVersion}</span>
              {hasUpdateDot && (
                <span
                  aria-label="Mise à jour disponible"
                  title="Mise à jour disponible"
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: accentColor,
                    boxShadow: `0 0 6px ${accentColor}`,
                  }}
                />
              )}
            </span>
            {canRelaunch && (
              <button
                type="button"
                onClick={handleRelaunch}
                disabled={relaunching}
                title="Ferme et rouvre Lazy Ice"
                aria-label="Relancer Lazy Ice"
                className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-white/60 transition-colors hover:text-white disabled:cursor-wait disabled:opacity-75 focus-visible:outline-none focus-visible:underline"
              >
                {relaunching ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 shrink-0 animate-spin rounded-full border-[1.5px] border-white/25 border-t-white"
                    />
                    <span>Relance…</span>
                  </>
                ) : (
                  <span>Relancer</span>
                )}
              </button>
            )}
          </div>
        </div>
      </GlassCard>
    </div>
  );
};
