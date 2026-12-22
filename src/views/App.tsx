import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArtworkBackground,
  VideoClipBackground,
  getVideoStatusMessage,
} from '../components/AppBackgrounds';
import { CleanDesktopButton, useCleanDesktop } from '../components/CleanDesktopButton';
import { CoverCardsCarousel } from '../components/CoverCardsCarousel';
import { FloatingListenList } from '../components/FloatingListenList';
import {
  LYRICS_OFFSET_STEP_MS,
  clampLyricsOffset,
  formatLyricsOffset,
} from '../components/InstrumentalCountdown';
import { Logo } from '../components/Logo';
import { SearchOverlay } from '../components/SearchOverlay';
import { SidePanelContent, type SidePanelTab } from '../components/SidePanelContent';
import { SourceActiveIcon, buildSourceOptions, getActiveSourceItem } from '../components/SourceChoices';
import { SpotifyDevicePicker } from '../components/SpotifyDevicePicker';
import { ToastContainer } from '../components/ToastContainer';
import {
  BrushIcon,
  CheckIcon,
  CloseIcon,
  EyeIcon,
  ExitFullscreenIcon,
  FullscreenIcon,
  HeartIcon,
  LyricsPanelIcon,
  MinimizeIcon,
  MusicNoteIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PreviousIcon,
  RepeatIcon,
  SearchIcon,
  SettingsIcon,
  ShuffleIcon,
  SpeechBubbleIcon,
} from '../components/icons';
import { VolumeSlider } from '../components/VolumeSlider';
import { getInterpolatedPositionMs, useEngine } from '../engine/EngineProvider';
import { withComputedVideoEnabled } from '../engine/settingsStorage';
import type {
  AppBackground,
  AppBlockId,
  AppLayoutOverrides,
  AppPanel,
  RepeatMode,
} from '../engine/types';
import { getDominantColor, hexWithAlpha } from '../utils/color';
import { formatSourceApp, formatTimeMs } from '../utils/format';
import {
  CinemaLetterboxBars,
  usePrefersReducedMotion,
} from '../components/giantLyricsStyles';
import {
  CAPSULE_BOTTOM_PX,
  type ClockBounds,
  clampCenterToViewport,
  resolveLayout,
} from '../utils/layout';
import { DesktopClock, GiantLyrics, useViewportSize } from './Desktop';
import { Halo } from './Halo';
import {
  Settings,
  type SettingsFocusTarget,
  type SettingsSectionId,
  type SettingsTab,
} from './Settings';

export interface AppViewProps {
  embedded?: boolean;
  virtualWidth?: number;
  virtualHeight?: number;
}

const AUTO_HIDE_DELAY_MS = 3000;
const IDLE_SOURCE_START_MS = 4000;

export const AppView: React.FC<AppViewProps> = ({
  embedded = false,
  virtualWidth,
  virtualHeight,
}) => {
  const {
    track,
    history,
    trackChangeSeq,
    palette,
    playing,
    playbackRef,
    beatRef,
    lyrics,
    settings,
    spotifyAuth,
    playback,
    queue,
    contextTracks,
    contextTracksLoading,
    recentItems,
    recentLoading,
    recentError,
    sources,
    video,
    volumeState,
    sendCommand,
    updateSettings,
    searchSpotify,
    clearSearch,
    loadTracks,
    loadContextTracks,
    clearContextTracks,
    refreshQueue,
    loadRecent,
    loadArtist,
    playUri,
    seekTo,
    setShuffle,
    setRepeat,
    toggleLike,
    setVolume,
    setVolumeMuted,
    setLyricsOffset,
    pushToast,
  } = useEngine();

  const dominantColor = getDominantColor(palette);
  const {
    available: canCleanDesktop,
    cleanDesktop,
    toggleCleanDesktop,
  } = useCleanDesktop(pushToast);
  const durationMs = track?.durationMs ?? 0;
  const isSpotifyConnected = spotifyAuth.connected;
  const appSettings = settings.app;
  const effectiveView = appSettings.lyrics && appSettings.view === 'lyrics' ? 'lyrics' : 'covers';
  const showGiantLyrics =
    appSettings.focus ||
    (appSettings.lyrics && (effectiveView === 'lyrics' || appSettings.carousel.lyrics));

  // Bridge capabilities (wallpaper + fullscreen)
  const [hasWallpaperBridge, setHasWallpaperBridge] = useState<boolean>(
    () => typeof window !== 'undefined' && typeof window.lazyIce?.getWallpaper === 'function'
  );
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const bridge = typeof window !== 'undefined' ? window.lazyIce : undefined;
    setHasWallpaperBridge(typeof bridge?.getWallpaper === 'function');

    if (bridge?.getWallpaper) {
      bridge
        .getWallpaper()
        .then((url) => {
          if (active) setWallpaperUrl(url ?? null);
        })
        .catch(() => {
          if (active) setWallpaperUrl(null);
        });
    }

    const unsubWallpaper = bridge?.onWallpaperChange?.((url) => {
      if (active) setWallpaperUrl(url ?? null);
    });

    if (bridge?.isFullscreen) {
      try {
        setIsFullscreen(Boolean(bridge.isFullscreen()));
      } catch {
        // Ignore bridge errors
      }
    }

    const unsubFs = bridge?.onFullscreenChange?.((fs) => {
      if (active) setIsFullscreen(Boolean(fs));
    });

    return () => {
      active = false;
      if (typeof unsubWallpaper === 'function') unsubWallpaper();
      if (typeof unsubFs === 'function') unsubFs();
    };
  }, []);

  // Drawers & overlays (left floating list persisted via settings.app.panelOpen)
  const leftPanelOpen = appSettings.panelOpen;
  const [listenMenuOpen, setListenMenuOpen] = useState<boolean>(false);
  const setLeftPanelOpen = useCallback(
    (open: boolean) => {
      updateSettings((prev) => ({
        ...prev,
        app: {
          ...prev.app,
          panelOpen: open,
        },
      }));
    },
    [updateSettings]
  );
  const toggleFocus = useCallback(() => {
    updateSettings((prev) => ({
      ...prev,
      app: {
        ...prev.app,
        focus: !prev.app.focus,
      },
    }));
  }, [updateSettings]);
  const setFocusMode = useCallback(
    (focus: boolean) => {
      updateSettings((prev) => ({
        ...prev,
        app: {
          ...prev.app,
          focus,
        },
      }));
    },
    [updateSettings]
  );
  const isFocusMode = appSettings.focus;
  const changeLeftPanel = useCallback(
    (panel: AppPanel) => {
      updateSettings((prev) => ({
        ...prev,
        app: {
          ...prev.app,
          panel,
        },
      }));
    },
    [updateSettings]
  );
  const [rightDrawerOpen, setRightDrawerOpen] = useState<boolean>(false);
  const [rightTab, setRightTab] = useState<SidePanelTab>('lyrics');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settingsFocusTarget, setSettingsFocusTarget] = useState<SettingsFocusTarget | null>(null);
  const settingsFocusSeqRef = useRef<number>(0);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sourceMenuOpen, setSourceMenuOpen] = useState<boolean>(false);
  const [devicePickerOpen, setDevicePickerOpen] = useState<boolean>(false);
  const [capsuleHovered, setCapsuleHovered] = useState<boolean>(false);
  const [capsuleFocused, setCapsuleFocused] = useState<boolean>(false);
  const [searchInputFocused, setSearchInputFocused] = useState<boolean>(false);
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const compactSearchInputRef = useRef<HTMLInputElement | null>(null);
  const sourcePickerRef = useRef<HTMLDivElement | null>(null);

  // Capsule content-fitted width measurement refs (for crisp 300ms CSS width transitions)
  const appRootRef = useRef<HTMLDivElement | null>(null);
  const capsuleOuterRef = useRef<HTMLDivElement | null>(null);
  const capsuleLeftRef = useRef<HTMLDivElement | null>(null);
  const capsuleTrackMeasureRef = useRef<HTMLDivElement | null>(null);
  const capsuleExtraInnerRef = useRef<HTMLDivElement | null>(null);
  const capsuleViewBtnRef = useRef<HTMLButtonElement | null>(null);
  const capsuleRightRef = useRef<HTMLDivElement | null>(null);
  const lastVolSliderWRef = useRef<number>(80);
  const [capsuleMeasuredSize, setCapsuleMeasuredSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [capsuleWidths, setCapsuleWidths] = useState<{
    left: number;
    titleText: number;
    extraFixed: number;
    viewBtn: number;
  }>({ left: 0, titleText: 0, extraFixed: 0, viewBtn: 0 });

  // Customise mode state (§5.9 item 13)
  const [customiseMode, setCustomiseMode] = useState<boolean>(false);
  const [hoveredBlock, setHoveredBlock] = useState<AppBlockId | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<AppBlockId | null>(null);
  const [dragState, setDragState] = useState<{
    block: AppBlockId;
    startClientX: number;
    startClientY: number;
    startCenterX: number;
    startCenterY: number;
    currentX: number;
    currentY: number;
    blockW: number;
    blockH: number;
    scaleX: number;
    scaleY: number;
  } | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ vertical: boolean; horizontal: boolean }>({
    vertical: false,
    horizontal: false,
  });

  // Focus mode eye reveal (200ms in, hidden again after 2s idle)
  const [focusEyeVisible, setFocusEyeVisible] = useState<boolean>(false);
  const focusEyeTimerRef = useRef<number | null>(null);

  const wakeFocusEye = useCallback(() => {
    setFocusEyeVisible(true);
    if (focusEyeTimerRef.current !== null) {
      window.clearTimeout(focusEyeTimerRef.current);
      focusEyeTimerRef.current = null;
    }
    focusEyeTimerRef.current = window.setTimeout(() => {
      setFocusEyeVisible(false);
    }, 2000);
  }, []);

  useEffect(() => {
    if (!isFocusMode) {
      setFocusEyeVisible(false);
      if (focusEyeTimerRef.current !== null) {
        window.clearTimeout(focusEyeTimerRef.current);
        focusEyeTimerRef.current = null;
      }
      return;
    }

    // Close open overlays/menus when entering « Paroles seules »
    setRightDrawerOpen(false);
    setSettingsOpen(false);
    setSearchOpen(false);
    setSourceMenuOpen(false);
    setDevicePickerOpen(false);
    setListenMenuOpen(false);
    setCustomiseMode(false);
    setFocusEyeVisible(false);

    const onMouseMove = () => wakeFocusEye();
    window.addEventListener('mousemove', onMouseMove);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      if (focusEyeTimerRef.current !== null) {
        window.clearTimeout(focusEyeTimerRef.current);
        focusEyeTimerRef.current = null;
      }
    };
  }, [isFocusMode, wakeFocusEye]);

  // Clear transient drag/selection state when leaving customise mode
  useEffect(() => {
    if (!customiseMode) {
      setDragState(null);
      setHoveredBlock(null);
      setSelectedBlock(null);
      setSnapGuides({ vertical: false, horizontal: false });
      return;
    }
    setRightDrawerOpen(false);
    setSettingsOpen(false);
    setSearchOpen(false);
    setSourceMenuOpen(false);
    setDevicePickerOpen(false);
    setListenMenuOpen(false);
  }, [customiseMode]);

  // Auto-hide controls & cursor after 3s idle (only when nothing is open and not in focus/customise mode)
  const anyOverlayOpen =
    rightDrawerOpen ||
    settingsOpen ||
    searchOpen ||
    sourceMenuOpen ||
    devicePickerOpen ||
    listenMenuOpen ||
    customiseMode;
  const [controlsHidden, setControlsHidden] = useState<boolean>(false);
  const idleTimerRef = useRef<number | null>(null);

  // Video background state & refs
  const prevNonVideoBgRef = useRef<Exclude<AppBackground, 'video'>>('artwork');
  const [videoActive, setVideoActive] = useState<boolean>(false);
  const [videoEmbedError, setVideoEmbedError] = useState<boolean>(false);
  const [artistVideoPillVisible, setArtistVideoPillVisible] = useState<boolean>(false);
  const artistVideoPillTimerRef = useRef<number | null>(null);
  const [giantLyricsVisible, setGiantLyricsVisible] = useState<boolean>(false);
  const [clockBounds, setClockBounds] = useState<ClockBounds | null>(null);
  const { width: viewportWidth, height: viewportHeight } = useViewportSize(
    virtualWidth,
    virtualHeight
  );

  const savedViewLayout = useMemo<AppLayoutOverrides>(
    () => appSettings.layout?.[effectiveView] ?? {},
    [appSettings.layout, effectiveView]
  );

  const effectiveUserLayout = useMemo<AppLayoutOverrides>(() => {
    if (!dragState) return savedViewLayout;
    return {
      ...savedViewLayout,
      [dragState.block]: { x: dragState.currentX, y: dragState.currentY },
    };
  }, [savedViewLayout, dragState]);

  const layout = useMemo(
    () =>
      resolveLayout({
        surface: 'app',
        viewportWidth,
        viewportHeight,
        appView: effectiveView,
        userLayout: effectiveUserLayout,
        carouselPosition: appSettings.carousel.position,
        carouselSizePct: appSettings.carousel.size,
        carouselLyricsEnabled: appSettings.carousel.lyrics,
        listOpen: leftPanelOpen,
        playerSize: appSettings.player.size,
        capsuleMeasuredWidthPx: capsuleMeasuredSize?.width ?? null,
        capsuleMeasuredHeightPx: capsuleMeasuredSize?.height ?? null,
        focusMode: isFocusMode,
        cinemaMode: controlsHidden && !isFocusMode && !customiseMode,
        clockEnabled: appSettings.clock,
        clockPosition: settings.desktop.clock.position,
        clockSize: settings.desktop.clock.size,
        clockStyle: settings.desktop.clock.style,
        clockHeightPct: settings.desktop.clock.height,
        clockShowDate: settings.desktop.clock.showDate,
        clockShowSeconds: settings.desktop.clock.showSeconds,
        clockMeasuredBounds: clockBounds,
        lyricsEnabled: showGiantLyrics,
        lyricsPosition: settings.desktop.lyrics.position,
        lyricsSize: settings.desktop.lyrics.size,
      }),
    [
      viewportWidth,
      viewportHeight,
      effectiveView,
      effectiveUserLayout,
      appSettings.carousel.position,
      appSettings.carousel.size,
      appSettings.carousel.lyrics,
      leftPanelOpen,
      appSettings.player.size,
      capsuleMeasuredSize?.width,
      capsuleMeasuredSize?.height,
      isFocusMode,
      controlsHidden,
      customiseMode,
      appSettings.clock,
      settings.desktop.clock.position,
      settings.desktop.clock.size,
      settings.desktop.clock.style,
      settings.desktop.clock.height,
      settings.desktop.clock.showDate,
      settings.desktop.clock.showSeconds,
      clockBounds,
      showGiantLyrics,
      settings.desktop.lyrics.position,
      settings.desktop.lyrics.size,
    ]
  );
  const effectiveClockPosition = layout.effectiveClockPosition;
  const [lastKnownCover, setLastKnownCover] = useState<string | null>(() => track?.cover ?? null);
  const [startingSourceName, setStartingSourceName] = useState<string | null>(null);
  const prevSourcesActiveRef = useRef<string | null>(sources.active);
  const startingSourceTimerRef = useRef<number | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const lastVideoToastKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (appSettings.background !== 'video') {
      prevNonVideoBgRef.current = appSettings.background;
    }
  }, [appSettings.background]);

  useEffect(() => {
    if (track?.cover) {
      setLastKnownCover(track.cover);
    }
  }, [track?.cover]);

  useEffect(() => {
    const prev = prevSourcesActiveRef.current;
    prevSourcesActiveRef.current = sources.active;

    if (prev === sources.active) return;

    if (startingSourceTimerRef.current !== null) {
      window.clearTimeout(startingSourceTimerRef.current);
      startingSourceTimerRef.current = null;
    }

    if (!track && sources.active) {
      const matched = sources.items.find((item) => item.id === sources.active);
      const nextName = matched?.name?.trim() || formatSourceApp(sources.active);
      setStartingSourceName(nextName);
      startingSourceTimerRef.current = window.setTimeout(() => {
        setStartingSourceName(null);
        startingSourceTimerRef.current = null;
      }, IDLE_SOURCE_START_MS);
    } else {
      setStartingSourceName(null);
    }
  }, [sources.active, sources.items, track]);

  useEffect(() => {
    if (track && startingSourceName) {
      if (startingSourceTimerRef.current !== null) {
        window.clearTimeout(startingSourceTimerRef.current);
        startingSourceTimerRef.current = null;
      }
      setStartingSourceName(null);
    }
  }, [track, startingSourceName]);

  useEffect(() => {
    return () => {
      if (startingSourceTimerRef.current !== null) {
        window.clearTimeout(startingSourceTimerRef.current);
      }
    };
  }, []);

  const toggleVideoBackground = useCallback(() => {
    updateSettings((prev) => {
      if (prev.app.background === 'video') {
        const restoreBg = prevNonVideoBgRef.current || 'artwork';
        return withComputedVideoEnabled({
          ...prev,
          app: { ...prev.app, background: restoreBg },
        });
      }
      prevNonVideoBgRef.current = prev.app.background;
      return withComputedVideoEnabled({
        ...prev,
        app: { ...prev.app, background: 'video' },
      });
    });
  }, [updateSettings]);

  const isVideoBgRequested = appSettings.background === 'video';

  // 4s toast for none / quota / not_configured when background is 'video'
  useEffect(() => {
    if (!isVideoBgRequested) {
      lastVideoToastKeyRef.current = null;
      return;
    }
    const status = video.status;
    if (status !== 'none' && status !== 'quota' && status !== 'not_configured') {
      lastVideoToastKeyRef.current = null;
      return;
    }
    const toastKey = `${status}:${trackChangeSeq}`;
    if (lastVideoToastKeyRef.current === toastKey) return;
    lastVideoToastKeyRef.current = toastKey;

    if (status === 'none') {
      pushToast({
        kind: 'error',
        message: 'Pas de clip officiel pour ce morceau',
      });
    } else if (status === 'quota') {
      pushToast({
        kind: 'error',
        message: 'Quota YouTube du jour épuisé, retour demain',
      });
    } else {
      pushToast({
        kind: 'error',
        message: 'Ajoute ta clé YouTube dans Réglages → Clips',
      });
    }
  }, [isVideoBgRequested, video.status, trackChangeSeq, pushToast]);

  // Show artist fallback video pill for 5 seconds when active, then hide
  useEffect(() => {
    if (artistVideoPillTimerRef.current !== null) {
      window.clearTimeout(artistVideoPillTimerRef.current);
      artistVideoPillTimerRef.current = null;
    }
    const isArtistActive =
      isVideoBgRequested &&
      video.status === 'found' &&
      video.match === 'artist' &&
      !videoEmbedError;
    if (!isArtistActive) {
      setArtistVideoPillVisible(false);
      return;
    }
    setArtistVideoPillVisible(true);
    artistVideoPillTimerRef.current = window.setTimeout(() => {
      artistVideoPillTimerRef.current = null;
      setArtistVideoPillVisible(false);
    }, 5000);
    return () => {
      if (artistVideoPillTimerRef.current !== null) {
        window.clearTimeout(artistVideoPillTimerRef.current);
        artistVideoPillTimerRef.current = null;
      }
    };
  }, [isVideoBgRequested, video.status, video.match, video.videoId, videoEmbedError, trackChangeSeq]);

  useEffect(() => {
    if (!sourceMenuOpen) return;
    const onMouseDown = (event: MouseEvent) => {
      const node = sourcePickerRef.current;
      if (node && event.target instanceof Node && !node.contains(event.target)) {
        setSourceMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    return () => window.removeEventListener('mousedown', onMouseDown);
  }, [sourceMenuOpen]);

  const openRightSidePanel = useCallback((tab?: SidePanelTab) => {
    setSettingsOpen(false);
    if (tab) setRightTab(tab);
    setRightDrawerOpen(true);
  }, []);

  const toggleRightDrawer = useCallback(() => {
    setRightDrawerOpen((prev) => {
      const next = !prev;
      if (next) setSettingsOpen(false);
      return next;
    });
  }, []);

  const toggleSettingsDrawer = useCallback(() => {
    setSettingsOpen((prev) => {
      const next = !prev;
      if (next) setRightDrawerOpen(false);
      return next;
    });
  }, []);

  const [openVersionsSeq, setOpenVersionsSeq] = useState<number>(0);

  const handleOpenLyricsVersions = useCallback(() => {
    setSettingsOpen(false);
    setRightTab('lyrics');
    setRightDrawerOpen(true);
    setOpenVersionsSeq((prev) => prev + 1);
  }, []);

  const toggleAppView = useCallback(() => {
    updateSettings((prev) => ({
      ...prev,
      app: {
        ...prev.app,
        view: prev.app.view === 'lyrics' ? 'covers' : 'lyrics',
      },
    }));
  }, [updateSettings]);

  const openSettingsAt = useCallback((tab: SettingsTab, section?: SettingsSectionId) => {
    setRightDrawerOpen(false);
    settingsFocusSeqRef.current += 1;
    setSettingsFocusTarget({
      tab,
      section,
      seq: settingsFocusSeqRef.current,
    });
    setSettingsOpen(true);
  }, []);

  const handleOpenCollection = useCallback(
    (uri: string) => {
      openRightSidePanel();
      loadTracks(uri, 0);
    },
    [openRightSidePanel, loadTracks]
  );

  const handleOpenArtist = useCallback(
    (artistId: string) => {
      openRightSidePanel();
      loadArtist(artistId);
    },
    [openRightSidePanel, loadArtist]
  );

  const currentArtistId = isSpotifyConnected ? (queue.current?.artistId ?? null) : null;

  const handleToggleFullscreen = useCallback(() => {
    const bridge = typeof window !== 'undefined' ? window.lazyIce : undefined;
    if (bridge?.toggleFullscreen) {
      bridge.toggleFullscreen();
    }
  }, []);

  // Debounced Spotify search
  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      clearSearch();
      return;
    }
    const timer = window.setTimeout(() => {
      searchSpotify(trimmed);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery, searchOpen, searchSpotify, clearSearch]);

  // Auto-hide controls & cursor after 3s idle (only when nothing is open and not in focus mode)
  const wakeControls = useCallback(() => {
    setControlsHidden(false);
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (!appSettings.autoHide || anyOverlayOpen || isFocusMode) return;
    idleTimerRef.current = window.setTimeout(() => {
      setControlsHidden(true);
    }, AUTO_HIDE_DELAY_MS);
  }, [appSettings.autoHide, anyOverlayOpen, isFocusMode]);

  useEffect(() => {
    if (!appSettings.autoHide || anyOverlayOpen || isFocusMode) {
      setControlsHidden(false);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      return;
    }

    wakeControls();

    const onActivity = () => wakeControls();
    window.addEventListener('mousemove', onActivity);
    window.addEventListener('keydown', onActivity);
    return () => {
      window.removeEventListener('mousemove', onActivity);
      window.removeEventListener('keydown', onActivity);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };
  }, [appSettings.autoHide, anyOverlayOpen, isFocusMode, wakeControls]);

  // Measure capsule groups so width fits content and animates smoothly (300ms) on track change & hover
  const playerScale = layout.capsule.scale;
  const pxScale = useCallback((n: number) => `${Math.round(n * playerScale)}px`, [playerScale]);
  const aboveCapsuleBottomPx = Math.max(
    16,
    Math.min(
      Math.max(16, viewportHeight - 100),
      Math.round(viewportHeight - layout.capsule.top + 16)
    )
  );
  const hasExtraControls = Boolean(track) && (isSpotifyConnected || volumeState.available);
  const extraControlsOpen =
    hasExtraControls && (capsuleHovered || capsuleFocused || devicePickerOpen);

  const capsulePlan = useMemo(() => {
    const gapPx = Math.round(10 * playerScale);
    const padX = Math.round(10 * playerScale);
    const coverW = Math.round(38 * playerScale);
    const borderPx = 2;
    const isWideSearchViewport = viewportWidth >= 1100;
    const minSearchBtnW = Math.round(34 * playerScale);
    const fullSearchW = isWideSearchViewport ? Math.round(176 * playerScale) : minSearchBtnW;
    const collapseSearchFloorW = Math.round(92 * playerScale);
    const fullVolW = Math.round(80 * playerScale);
    const minVolW = Math.round(48 * playerScale);
    const maxTitleTextW = Math.round(380 * playerScale);
    const minTitleTextW = Math.round(140 * playerScale);
    const maxCapW = Math.min(980, Math.round(viewportWidth * 0.92));
    const minCapW = Math.min(540, maxCapW);

    const measuredReady =
      capsuleWidths.left > 0 && capsuleWidths.viewBtn > 0 && capsuleWidths.titleText > 0;
    const desiredTitleTextW = Math.min(maxTitleTextW, capsuleWidths.titleText);

    const fixedBaseW =
      capsuleWidths.left +
      gapPx +
      coverW +
      gapPx +
      (extraControlsOpen ? gapPx + capsuleWidths.extraFixed : 0) +
      gapPx +
      capsuleWidths.viewBtn +
      gapPx +
      padX * 2 +
      borderPx;

    let searchW = fullSearchW;
    let volW = extraControlsOpen ? fullVolW : 0;
    let titleTextW = desiredTitleTextW;
    let overflow = measuredReady
      ? Math.max(0, fixedBaseW + titleTextW + volW + searchW - maxCapW)
      : 0;

    // 1. Shrink search field first (down to 34px*scale round button; keep >= 92px*scale while actively typing)
    if (overflow > 0 && isWideSearchViewport) {
      const searchFloor = searchInputFocused ? collapseSearchFloorW : minSearchBtnW;
      const take = Math.min(overflow, Math.max(0, searchW - searchFloor));
      searchW -= take;
      overflow -= take;
    }

    // 2. Shrink volume slider next (80 -> 48 * scale)
    if (overflow > 0 && extraControlsOpen) {
      const take = Math.min(overflow, Math.max(0, volW - minVolW));
      volW -= take;
      overflow -= take;
    }

    // 3. Shrink title block last (never below 140 * scale, or its natural width if shorter)
    if (overflow > 0) {
      const floorTitle = Math.min(desiredTitleTextW, minTitleTextW);
      const take = Math.min(overflow, Math.max(0, titleTextW - floorTitle));
      titleTextW -= take;
      overflow -= take;
    }

    // Collapse narrow input cleanly into the 34px*scale round button and reclaim freed space
    const showCompactSearchBtn =
      !isWideSearchViewport || (!searchInputFocused && searchW < collapseSearchFloorW);
    const effectiveSearchW = showCompactSearchBtn ? minSearchBtnW : searchW;

    if (showCompactSearchBtn && isWideSearchViewport) {
      const freed = searchW - minSearchBtnW;
      if (freed > 0) {
        const giveTitle = Math.min(freed, Math.max(0, desiredTitleTextW - titleTextW));
        titleTextW += giveTitle;
        const rem = freed - giveTitle;
        if (rem > 0 && extraControlsOpen) {
          volW = Math.min(fullVolW, volW + rem);
        }
      }
    }

    const volWRendered = extraControlsOpen ? volW : fullVolW;
    const rawTargetW = fixedBaseW + titleTextW + volW + effectiveSearchW;
    const targetCapsuleW = measuredReady
      ? Math.min(maxCapW, Math.max(minCapW, Math.ceil(rawTargetW)))
      : null;

    return {
      gapPx,
      padX,
      coverW,
      minCapW,
      maxCapW,
      measuredReady,
      desiredTitleTextW,
      titleTextW,
      searchW: effectiveSearchW,
      showCompactSearchBtn,
      showSearchHint: effectiveSearchW >= Math.round(138 * playerScale),
      volWRendered,
      targetCapsuleW,
    };
  }, [capsuleWidths, extraControlsOpen, playerScale, searchInputFocused, viewportWidth]);

  useLayoutEffect(() => {
    lastVolSliderWRef.current = capsulePlan.volWRendered;
  }, [capsulePlan.volWRendered]);

  const measureCapsuleGroups = useCallback(() => {
    const left = Math.ceil(capsuleLeftRef.current?.getBoundingClientRect().width ?? 0);
    const titleMeasureEl = capsuleTrackMeasureRef.current;
    const titleText = titleMeasureEl
      ? Math.ceil(titleMeasureEl.getBoundingClientRect().width) + 2
      : 0;
    const extraRaw = Math.ceil(capsuleExtraInnerRef.current?.scrollWidth ?? 0);
    const extraFixed = extraRaw > 0 ? Math.max(0, extraRaw - lastVolSliderWRef.current) : 0;
    const viewBtn = Math.ceil(capsuleViewBtnRef.current?.getBoundingClientRect().width ?? 0);
    const outerW = capsuleOuterRef.current?.offsetWidth ?? 0;
    const outerH = capsuleOuterRef.current?.offsetHeight ?? 0;
    if (outerW > 0 && outerH > 0) {
      setCapsuleMeasuredSize((prev) =>
        prev && prev.width === outerW && prev.height === outerH
          ? prev
          : { width: outerW, height: outerH }
      );
    }
    setCapsuleWidths((prev) =>
      prev.left === left &&
      prev.titleText === titleText &&
      prev.extraFixed === extraFixed &&
      prev.viewBtn === viewBtn
        ? prev
        : { left, titleText, extraFixed, viewBtn }
    );
  }, []);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(measureCapsuleGroups);
    if (typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(rafId);
    }
    const ro = new ResizeObserver(measureCapsuleGroups);
    if (capsuleOuterRef.current) ro.observe(capsuleOuterRef.current);
    if (capsuleLeftRef.current) ro.observe(capsuleLeftRef.current);
    if (capsuleTrackMeasureRef.current) ro.observe(capsuleTrackMeasureRef.current);
    if (capsuleExtraInnerRef.current) ro.observe(capsuleExtraInnerRef.current);
    if (capsuleViewBtnRef.current) ro.observe(capsuleViewBtnRef.current);
    if (capsuleRightRef.current) ro.observe(capsuleRightRef.current);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [
    measureCapsuleGroups,
    track?.title,
    track?.artist,
    track?.source,
    trackChangeSeq,
    playerScale,
    isSpotifyConnected,
    volumeState.available,
    viewportWidth,
    effectiveView,
  ]);

  // Interactive seek bar state (always enabled even without Spotify)
  const seekBarRef = useRef<HTMLDivElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const seekHandleRef = useRef<HTMLDivElement | null>(null);
  const coverGlowRef = useRef<HTMLDivElement | null>(null);

  const [isSeeking, setIsSeeking] = useState(false);
  const isSeekingRef = useRef(false);
  const [hoverSeek, setHoverSeek] = useState<{ pct: number; timeMs: number } | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    setElapsedSec(0);
  }, [trackChangeSeq]);

  const computePctFromClientX = useCallback((clientX: number): number => {
    const el = seekBarRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
  }, []);

  const handleSeekPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!track || durationMs <= 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pct = computePctFromClientX(e.clientX);
    isSeekingRef.current = true;
    setIsSeeking(true);
    setHoverSeek({ pct, timeMs: (pct / 100) * durationMs });
    if (progressFillRef.current) progressFillRef.current.style.width = `${pct.toFixed(2)}%`;
    if (seekHandleRef.current) seekHandleRef.current.style.left = `${pct.toFixed(2)}%`;
    setElapsedSec(Math.floor(((pct / 100) * durationMs) / 1000));
  };

  const handleSeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!track || durationMs <= 0) return;
    const pct = computePctFromClientX(e.clientX);
    setHoverSeek({ pct, timeMs: (pct / 100) * durationMs });
    if (isSeekingRef.current) {
      if (progressFillRef.current) progressFillRef.current.style.width = `${pct.toFixed(2)}%`;
      if (seekHandleRef.current) seekHandleRef.current.style.left = `${pct.toFixed(2)}%`;
      setElapsedSec(Math.floor(((pct / 100) * durationMs) / 1000));
    }
  };

  const handleSeekPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isSeekingRef.current) return;
    const pct = computePctFromClientX(e.clientX);
    isSeekingRef.current = false;
    setIsSeeking(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture already released
    }
    if (track && durationMs > 0) {
      const targetMs = Math.round((pct / 100) * durationMs);
      seekTo(targetMs);
      setElapsedSec(Math.floor(targetMs / 1000));
    }
  };

  const handleSeekPointerLeave = () => {
    if (!isSeekingRef.current) setHoverSeek(null);
  };

  // Single rAF loop for progress bar, 1/sec elapsed timer, and CoverFlow bass glow
  useEffect(() => {
    let rafId = 0;
    let smoothedBass = 0;
    let lastSec = -1;
    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!isSeekingRef.current) {
        const posMs = track ? getInterpolatedPositionMs(playbackRef.current, durationMs) : 0;
        const pct = durationMs > 0 ? Math.min(100, Math.max(0, (posMs / durationMs) * 100)) : 0;
        if (progressFillRef.current) {
          progressFillRef.current.style.width = `${pct.toFixed(2)}%`;
        }
        if (seekHandleRef.current) {
          seekHandleRef.current.style.left = `${pct.toFixed(2)}%`;
        }
        const sec = Math.floor(posMs / 1000);
        if (sec !== lastSec) {
          lastSec = sec;
          setElapsedSec(sec);
        }
      }

      const beat = beatRef.current;
      const isSilent = beat.lastReceivedAt === 0 || now - beat.lastReceivedAt > 100 || !playing;
      const targetBass = isSilent ? 0 : beat.bass;
      smoothedBass += (targetBass - smoothedBass) * (1 - Math.exp(-dt * 9.5));

      if (coverGlowRef.current) {
        const scale = 1 + smoothedBass * 0.16;
        const opacity = 0.24 + smoothedBass * 0.44;
        coverGlowRef.current.style.transform = `scale(${scale.toFixed(3)})`;
        coverGlowRef.current.style.opacity = opacity.toFixed(3);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [track, durationMs, playing, playbackRef, beatRef]);

  const lyricsRef = useRef(lyrics);
  lyricsRef.current = lyrics;
  const localLyricsOffsetRef = useRef<number>(lyrics.offsetMs);
  useEffect(() => {
    localLyricsOffsetRef.current = lyrics.offsetMs;
  }, [lyrics.offsetMs, trackChangeSeq]);

  const commitBlockPosition = useCallback(
    (block: AppBlockId, x: number, y: number) => {
      const rx = Math.round(Math.min(100, Math.max(0, x)) * 10) / 10;
      const ry = Math.round(Math.min(100, Math.max(0, y)) * 10) / 10;
      updateSettings((prev) => ({
        ...prev,
        app: {
          ...prev.app,
          layout: {
            ...prev.app.layout,
            [effectiveView]: {
              ...(prev.app.layout?.[effectiveView] ?? {}),
              [block]: { x: rx === 0 ? 0 : rx, y: ry === 0 ? 0 : ry },
            },
          },
        },
      }));
    },
    [effectiveView, updateSettings]
  );

  const resetCurrentViewLayout = useCallback(() => {
    updateSettings((prev) => {
      const nextLayout = { ...(prev.app.layout ?? {}) };
      delete nextLayout[effectiveView];
      return {
        ...prev,
        app: {
          ...prev.app,
          layout: nextLayout,
        },
      };
    });
  }, [effectiveView, updateSettings]);

  const toggleCustomiseMode = useCallback(() => {
    if (isFocusMode) return;
    setCustomiseMode((prev) => !prev);
  }, [isFocusMode]);

  const getBlockBox = useCallback(
    (block: AppBlockId): { left: number; top: number; width: number; height: number; centerX: number; centerY: number } => {
      switch (block) {
        case 'clock':
          return {
            left: layout.clock.left,
            top: layout.clock.top,
            width: layout.clock.width,
            height: layout.clock.height,
            centerX: layout.clock.centerX,
            centerY: layout.clock.centerY,
          };
        case 'lyrics':
          return {
            left: layout.lyrics.left,
            top: layout.lyrics.top,
            width: layout.lyrics.width,
            height: layout.lyrics.height,
            centerX: layout.lyrics.centerX,
            centerY: layout.lyrics.centerY,
          };
        case 'carousel':
          return {
            left: layout.carousel.left,
            top: layout.carousel.top,
            width: layout.carousel.width,
            height: layout.carousel.height,
            centerX: layout.carousel.centerX,
            centerY: layout.carousel.centerY,
          };
        case 'list':
          return {
            left: layout.floatingList.left,
            top: layout.floatingList.top,
            width: layout.floatingList.width,
            height: layout.floatingList.height,
            centerX: layout.floatingList.centerX,
            centerY: layout.floatingList.centerY,
          };
        case 'capsule': {
          const w = capsuleMeasuredSize?.width ?? layout.capsule.width;
          const h = capsuleMeasuredSize?.height ?? layout.capsule.height;
          return {
            left: layout.capsule.centerX - w * 0.5,
            top: layout.capsule.centerY - h * 0.5,
            width: w,
            height: h,
            centerX: layout.capsule.centerX,
            centerY: layout.capsule.centerY,
          };
        }
      }
    },
    [layout, capsuleMeasuredSize]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        handleToggleFullscreen();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (customiseMode) return;
        e.preventDefault();
        setSearchOpen(true);
        window.requestAnimationFrame(() => {
          (compactSearchInputRef.current ?? searchInputRef.current)?.focus();
        });
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        if (customiseMode) return;
        e.preventDefault();
        toggleSettingsDrawer();
        return;
      }

      if (e.key === 'Escape') {
        if (customiseMode) {
          e.preventDefault();
          setCustomiseMode(false);
          return;
        }
        if (isFocusMode) {
          e.preventDefault();
          setFocusMode(false);
          return;
        }
        if (sourceMenuOpen) {
          e.preventDefault();
          setSourceMenuOpen(false);
          return;
        }
        if (searchOpen) {
          e.preventDefault();
          setSearchOpen(false);
          searchInputRef.current?.blur();
          return;
        }
        if (settingsOpen) {
          e.preventDefault();
          setSettingsOpen(false);
          return;
        }
        if (rightDrawerOpen) {
          e.preventDefault();
          setRightDrawerOpen(false);
          return;
        }
        if (leftPanelOpen) {
          e.preventDefault();
          setLeftPanelOpen(false);
          return;
        }
        if (isFullscreen) {
          e.preventDefault();
          handleToggleFullscreen();
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key.toLowerCase() === 'e' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (!isFocusMode) {
          e.preventDefault();
          toggleCustomiseMode();
        }
        return;
      }

      if (
        customiseMode &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown')
      ) {
        const activeBlock = selectedBlock ?? hoveredBlock;
        if (!activeBlock) return;
        e.preventDefault();
        const stepPct = e.shiftKey ? 2 : 0.5;
        const box = getBlockBox(activeBlock);
        const curX = savedViewLayout[activeBlock]?.x ?? (box.centerX / Math.max(1, viewportWidth)) * 100;
        const curY = savedViewLayout[activeBlock]?.y ?? (box.centerY / Math.max(1, viewportHeight)) * 100;
        let nextX = curX;
        let nextY = curY;
        if (e.key === 'ArrowLeft') nextX -= stepPct;
        if (e.key === 'ArrowRight') nextX += stepPct;
        if (e.key === 'ArrowUp') nextY -= stepPct;
        if (e.key === 'ArrowDown') nextY += stepPct;
        const clamped = clampCenterToViewport(
          viewportWidth * (nextX / 100),
          viewportHeight * (nextY / 100),
          box.width,
          box.height,
          viewportWidth,
          viewportHeight
        );
        commitBlockPosition(
          activeBlock,
          (clamped.centerX / Math.max(1, viewportWidth)) * 100,
          (clamped.centerY / Math.max(1, viewportHeight)) * 100
        );
        return;
      }

      if (customiseMode) {
        return;
      }

      if (e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        sendCommand('toggle');
      } else if (e.ctrlKey && e.code === 'ArrowRight') {
        e.preventDefault();
        sendCommand('next');
      } else if (e.ctrlKey && e.code === 'ArrowLeft') {
        e.preventDefault();
        sendCommand('previous');
      } else if (e.key.toLowerCase() === 'l' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleRightDrawer();
      } else if (e.key.toLowerCase() === 'p' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleAppView();
      } else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleFocus();
      } else if (e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleVideoBackground();
      } else if (
        canCleanDesktop &&
        e.key.toLowerCase() === 'd' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        void toggleCleanDesktop();
      } else if (
        (e.key === '[' || e.key === ']') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        const currLyrics = lyricsRef.current;
        if (track && currLyrics.synced && !currLyrics.instrumental && currLyrics.lines.length > 0) {
          e.preventDefault();
          const delta = e.key === ']' ? LYRICS_OFFSET_STEP_MS : -LYRICS_OFFSET_STEP_MS;
          const next = clampLyricsOffset(localLyricsOffsetRef.current + delta);
          localLyricsOffsetRef.current = next;
          setLyricsOffset(next);
          pushToast({
            kind: 'success',
            message: `Paroles : ${formatLyricsOffset(next)}`,
          });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleToggleFullscreen,
    toggleSettingsDrawer,
    toggleRightDrawer,
    toggleAppView,
    toggleFocus,
    toggleCustomiseMode,
    setFocusMode,
    isFocusMode,
    customiseMode,
    selectedBlock,
    hoveredBlock,
    savedViewLayout,
    getBlockBox,
    commitBlockPosition,
    viewportWidth,
    viewportHeight,
    toggleVideoBackground,
    canCleanDesktop,
    toggleCleanDesktop,
    sendCommand,
    track,
    setLyricsOffset,
    pushToast,
    searchOpen,
    sourceMenuOpen,
    settingsOpen,
    rightDrawerOpen,
    leftPanelOpen,
    setLeftPanelOpen,
    isFullscreen,
  ]);

  const cycleRepeat = () => {
    const next: RepeatMode =
      playback.repeat === 'off' ? 'context' : playback.repeat === 'context' ? 'track' : 'off';
    setRepeat(next);
  };

  const markCoverFailed = (id: string) => {
    setFailedCovers((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const sourceLabel = track ? formatSourceApp(track.source) : 'En attente';
  const activeSourceItem = getActiveSourceItem(sources);
  const idleSourceName =
    activeSourceItem?.name?.trim() ||
    (sources.active ? formatSourceApp(sources.active) : 'Spotify');

  const effectiveBackground =
    appSettings.background === 'wallpaper' && hasWallpaperBridge && wallpaperUrl
      ? 'wallpaper'
      : appSettings.background === 'dark'
        ? 'dark'
        : 'artwork';

  const containerStyle: React.CSSProperties = {
    backgroundColor: '#030304',
    cursor: ((controlsHidden || (isFocusMode && !focusEyeVisible)) && !embedded) ? 'none' : 'default',
    ...(embedded && virtualWidth && virtualHeight
      ? ({
          '--desktop-vw': `${virtualWidth / 100}px`,
          '--desktop-vh': `${virtualHeight / 100}px`,
        } as React.CSSProperties)
      : {}),
  };

  const controlsTransitionClass = controlsHidden
    ? 'pointer-events-none opacity-0 transition-opacity duration-[600ms] ease-out'
    : 'opacity-100 transition-opacity duration-[200ms] ease-out';

  const focusFadeClass = 'pointer-events-none opacity-0 transition-opacity duration-[600ms] ease-out';
  const elementTransitionClass = isFocusMode ? focusFadeClass : controlsTransitionClass;
  const focusEyeTransitionClass = isFocusMode
    ? focusEyeVisible
      ? 'opacity-100 transition-opacity duration-[200ms] ease-out'
      : 'pointer-events-none opacity-0 transition-opacity duration-[600ms] ease-out'
    : controlsTransitionClass;

  const renderSourcePicker = () => (
    <div ref={sourcePickerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setSourceMenuOpen((prev) => !prev)}
        aria-label="Source de lecture"
        title="Source de lecture"
        aria-haspopup="menu"
        aria-expanded={sourceMenuOpen}
        style={{ width: pxScale(34), height: pxScale(34) }}
        className={`flex shrink-0 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
          sourceMenuOpen
            ? 'border-white/25 bg-white/18 text-white'
            : 'border-white/12 bg-white/[0.08] text-white/80 hover:bg-white/[0.15] hover:text-white'
        }`}
      >
        <SourceActiveIcon
          sources={sources}
          fallbackSource={track?.source ?? null}
          size={Math.round(15 * playerScale)}
        />
      </button>

      {sourceMenuOpen && (
        <div
          role="menu"
          aria-label="Choisir la source de lecture"
          className="absolute bottom-full left-0 z-50 mb-3 w-[276px] overflow-hidden rounded-[16px] border border-white/15 bg-[#101218]/92 p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
        >
          <div className="space-y-0.5">
            {buildSourceOptions(sources, settings.source).map((opt) => {
              const selected = (settings.source.trim() || 'auto') === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    updateSettings((prev) => ({
                      ...prev,
                      source: opt.value,
                    }));
                    setSourceMenuOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center gap-2 rounded-[10px] px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35 ${
                    selected
                      ? 'bg-white/[0.12] text-white'
                      : 'text-white/80 hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                    {selected && <CheckIcon size={13} className="text-white" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[12.5px] font-medium leading-tight">
                        {opt.label}
                      </span>
                      {opt.isActive && (
                        <span
                          title="Lecteur suivi"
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
            <p className="px-2.5 pb-1 pt-1.5 text-[11px] leading-snug text-white/45">
              Aucun lecteur ouvert
            </p>
          )}

          <div className="my-1.5 h-px bg-white/10" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setSourceMenuOpen(false);
              openSettingsAt('general', 'source');
            }}
            className="flex w-full cursor-pointer items-center rounded-[10px] px-2.5 py-2 text-left text-[12px] text-white/75 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35"
          >
            <span className="pl-6">Réglages des sources…</span>
          </button>
        </div>
      )}
    </div>
  );

  const resetContainerScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollLeft !== 0) el.scrollLeft = 0;
    if (el.scrollTop !== 0) el.scrollTop = 0;
  }, []);

  return (
    <div
      ref={appRootRef}
      className="relative h-full w-full overflow-clip bg-[#030304] text-white"
      style={containerStyle}
      onScroll={resetContainerScroll}
      onMouseMove={
        embedded
          ? () => {
              if (isFocusMode) {
                wakeFocusEye();
              } else {
                wakeControls();
              }
            }
          : undefined
      }
    >
      {/* Layer 1: Background */}
      <div
        className="pointer-events-none absolute inset-0 z-0 overflow-clip bg-[#030304]"
        onScroll={resetContainerScroll}
      >
        {effectiveBackground === 'wallpaper' && wallpaperUrl ? (
          <>
            <img
              src={wallpaperUrl}
              alt=""
              className="h-full w-full object-cover"
              style={{ filter: 'brightness(0.85)' }}
            />
            <div className="absolute inset-0 bg-black/15" />
          </>
        ) : effectiveBackground === 'dark' ? (
          <div
            className="absolute inset-0 transition-[background] duration-1000"
            style={{
              background: `radial-gradient(ellipse 70% 60% at 50% 45%, ${hexWithAlpha(
                dominantColor,
                0.14
              )} 0%, transparent 70%), #030304`,
            }}
          />
        ) : (
          <>
            <ArtworkBackground />
            <VideoClipBackground
              enabled={isVideoBgRequested}
              onActiveChange={setVideoActive}
              onEmbedErrorChange={setVideoEmbedError}
            />
            {!videoActive && (
              <div
                className="absolute inset-0 z-20"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(3,3,4,0.18) 0%, rgba(3,3,4,0.08) 45%, rgba(3,3,4,0.42) 100%)',
                }}
              />
            )}
          </>
        )}
      </div>

      {/* Layer 2: Inner Halo (wide diffuse inward glow 8%-18% of shorter window side) */}
      {appSettings.halo && (
        <div
          className="pointer-events-none absolute inset-0 z-10 overflow-clip"
          onScroll={resetContainerScroll}
        >
          <Halo embedded innerAppMode />
        </div>
      )}

      {/* Background darken layer in customise mode (25%) */}
      {customiseMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[15] bg-black/25 transition-opacity duration-200"
        />
      )}

      {/* Layer 3: Clock (positioned by shared layout resolver; stays in cinema auto-hide, fades out in focus mode) */}
      <div
        className={`pointer-events-none absolute inset-0 z-20 ${
          isFocusMode ? focusFadeClass : 'opacity-100 transition-opacity duration-[200ms] ease-out'
        }`}
      >
        <DesktopClock
          enabledOverride={appSettings.clock}
          layoutBox={layout.clock}
          virtualWidth={virtualWidth}
          virtualHeight={virtualHeight}
          disablePositionTransition={dragState?.block === 'clock'}
          onBoundsChange={setClockBounds}
        />
      </div>

      {/* Layer 4: Giant Lyrics (positioned by shared layout resolver) OR « Rien en lecture » card */}
      <div className="pointer-events-none absolute inset-0 z-20">
        {track ? (
          <GiantLyrics
            enabledOverride={showGiantLyrics}
            layoutBox={layout.lyrics}
            virtualWidth={virtualWidth}
            virtualHeight={virtualHeight}
            disablePositionTransition={dragState?.block === 'lyrics'}
            onLyricsVisibleChange={setGiantLyricsVisible}
          />
        ) : (
          <div
            className={`absolute left-1/2 top-[57%] -translate-x-1/2 -translate-y-1/2 animate-[fadeSlideIn_500ms_ease-out] ${
              isFocusMode ? focusFadeClass : ''
            }`}
          >
            <div
              className="lazyice-glass flex w-[320px] flex-col items-center p-6 text-center"
              style={{ borderRadius: '26px' }}
            >
              <div
                className="mb-4 flex h-[200px] w-[200px] shrink-0 items-center justify-center overflow-hidden rounded-[16px] border border-white/12 shadow-[0_18px_42px_rgba(0,0,0,0.45)]"
                style={
                  !lastKnownCover || failedCovers[`idle-cover-${lastKnownCover}`]
                    ? {
                        background: `linear-gradient(135deg, ${hexWithAlpha(
                          dominantColor,
                          0.38
                        )} 0%, ${hexWithAlpha(
                          palette[1] ?? dominantColor,
                          0.22
                        )} 52%, rgba(16,18,26,0.92) 100%)`,
                      }
                    : undefined
                }
              >
                {lastKnownCover && !failedCovers[`idle-cover-${lastKnownCover}`] ? (
                  <img
                    src={lastKnownCover}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => markCoverFailed(`idle-cover-${lastKnownCover}`)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Logo size={68} />
                )}
              </div>
              <h1 className="text-[17px] font-semibold leading-snug tracking-tight text-white">
                Rien en lecture
              </h1>
              <p className="mt-1 text-[13px] leading-snug text-white/60">
                {startingSourceName
                  ? `Démarrage sur ${startingSourceName}…`
                  : `Lance un morceau sur ${idleSourceName}`}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Layer 4b: Cover Cards Carousel (replaces small cover flow above capsule) */}
      {track && (
        <div
          className={`pointer-events-none absolute inset-0 z-[26] ${elementTransitionClass}`}
        >
          <CoverCardsCarousel
            track={track}
            history={history}
            trackChangeSeq={trackChangeSeq}
            playing={playing}
            dominantColor={dominantColor}
            isSpotifyConnected={isSpotifyConnected}
            playback={playback}
            queueItems={queue.items}
            contextTracks={contextTracks}
            contextTracksLoading={contextTracksLoading}
            view={effectiveView}
            layoutBox={layout.carousel}
            virtualHeight={virtualHeight}
            disablePositionTransition={dragState?.block === 'carousel'}
            coverGlowRef={coverGlowRef}
            onLoadContextTracks={loadContextTracks}
            onClearContextTracks={clearContextTracks}
            onPlayUri={playUri}
            onTogglePlay={() => sendCommand('toggle')}
            onOpenLyricsVersions={handleOpenLyricsVersions}
          />
        </div>
      )}

      {/* Cinema letterbox bars under top bar, player bar, and drawers */}
      <CinemaLetterboxBars
        visible={
          !reducedMotion &&
          settings.desktop.lyrics.style === 'cinema' &&
          Boolean(track) &&
          showGiantLyrics &&
          giantLyricsVisible
        }
        zIndexClass="z-[25]"
      />

      {/* Layer 5: Invisible top drag strip + top-right round glass buttons */}
      {!embedded && (
        <div
          aria-hidden="true"
          className="app-drag absolute inset-x-0 top-0 z-30 h-[32px]"
        />
      )}

      {/* Clip status pill (top-left, hides with auto-hide; shows artist video title for 5s) */}
      {isVideoBgRequested && (() => {
        const isArtistPill =
          video.status === 'found' &&
          video.match === 'artist' &&
          !videoEmbedError &&
          artistVideoPillVisible;
        const message =
          video.status !== 'found' || videoEmbedError
            ? getVideoStatusMessage(video.status, videoEmbedError)
            : isArtistPill
              ? video.title
                ? `Clip de l'artiste : ${video.title}`
                : "Clip de l'artiste"
              : '';
        if (!message) return null;
        return (
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-none absolute left-[12px] top-[12px] z-40 max-w-[min(360px,calc(100%-180px))] rounded-full border border-white/12 bg-[rgba(20,20,24,0.55)] px-3 py-1.5 text-[12px] leading-tight text-white/70 shadow-lg backdrop-blur-xl ${elementTransitionClass}`}
          >
            {message}
          </div>
        );
      })()}

      <div
        className={`app-no-drag absolute right-[14px] top-[14px] z-40 flex h-[40px] items-center gap-[4px] rounded-[20px] border border-white/12 bg-[rgba(20,20,24,0.55)] px-[4px] shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl ${elementTransitionClass}`}
      >
        <button
          type="button"
          onClick={toggleRightDrawer}
          aria-label="Paroles"
          title="Paroles (L)"
          aria-pressed={rightDrawerOpen}
          className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
            rightDrawerOpen
              ? 'bg-white/20 text-white'
              : 'text-white/80 hover:bg-white/14 hover:text-white'
          }`}
        >
          <LyricsPanelIcon size={15} />
        </button>

        <button
          type="button"
          onClick={toggleSettingsDrawer}
          aria-label="Réglages"
          title="Réglages (Ctrl+,)"
          aria-pressed={settingsOpen}
          className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
            settingsOpen
              ? 'bg-white/20 text-white'
              : 'text-white/80 hover:bg-white/14 hover:text-white'
          }`}
        >
          <SettingsIcon size={15} />
        </button>

        {canCleanDesktop && (
          <CleanDesktopButton
            on={cleanDesktop}
            dominantColor={dominantColor}
            onClick={() => void toggleCleanDesktop()}
            variant="appCapsule"
          />
        )}

        <button
          type="button"
          onClick={handleToggleFullscreen}
          aria-label={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
          title={isFullscreen ? 'Quitter le plein écran (F11)' : 'Plein écran (F11)'}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/80 transition-all duration-200 hover:bg-white/14 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          {isFullscreen ? <ExitFullscreenIcon size={14} /> : <FullscreenIcon size={14} />}
        </button>

        <div aria-hidden="true" className="mx-0.5 h-[18px] w-px shrink-0 bg-white/12" />

        <button
          type="button"
          onClick={() => window.lazyIce?.minimize?.()}
          aria-label="Réduire"
          title="Réduire"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/80 transition-all duration-200 hover:bg-white/14 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <MinimizeIcon size={15} />
        </button>

        <button
          type="button"
          onClick={() => window.lazyIce?.close?.()}
          aria-label="Fermer"
          title="Fermer"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/80 transition-all duration-200 hover:bg-[#F87171]/80 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <CloseIcon size={14} />
        </button>
      </div>

      {/* Click-outside backdrop when Settings drawer is open */}
      {settingsOpen && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-35 bg-black/20"
          onClick={() => setSettingsOpen(false)}
        />
      )}

      {/* Search Overlay (veil covers the entire window behind the capsule player) */}
      <SearchOverlay
        open={searchOpen}
        query={searchQuery}
        accentColor={dominantColor}
        onClose={() => setSearchOpen(false)}
        onOpenCollection={handleOpenCollection}
        onOpenArtist={handleOpenArtist}
        onOpenSettings={() => {
          setSearchOpen(false);
          openSettingsAt('general', 'spotify');
        }}
        className="inset-0 items-end px-6 pt-16"
        style={{ paddingBottom: `${aboveCapsuleBottomPx}px` }}
      />

      {/* Compact floating search input when the capsule shows only the round search button */}
      {searchOpen && (!track ? viewportWidth < 1100 : capsulePlan.showCompactSearchBtn) && (
        <div
          className="absolute inset-x-0 z-50 flex justify-center px-6"
          style={{ bottom: `${aboveCapsuleBottomPx}px` }}
        >
          <div className="lazyice-glass relative flex w-full max-w-[360px] items-center px-3 py-1.5" style={{ borderRadius: '9999px' }}>
            <SearchIcon size={14} className="pointer-events-none shrink-0 text-white/55" />
            <input
              ref={compactSearchInputRef}
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher sur Spotify…"
              aria-label="Rechercher sur Spotify"
              className="h-[30px] min-w-0 flex-1 bg-transparent px-2.5 text-[13px] text-white placeholder:text-white/40 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Effacer la recherche"
                onClick={() => {
                  setSearchQuery('');
                  clearSearch();
                }}
                className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/55 hover:bg-white/10 hover:text-white"
              >
                <CloseIcon size={11} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Floating Left List: « Continuer l'écoute » (no panel background, rotated toward centre) */}
      <FloatingListenList
        open={leftPanelOpen}
        panel={appSettings.panel}
        onChangePanel={changeLeftPanel}
        clockPosition={effectiveClockPosition}
        layoutBox={layout.floatingList}
        disablePositionTransition={dragState?.block === 'list'}
        controlsTransitionClass={elementTransitionClass}
        dominantColor={dominantColor}
        playing={playing}
        beatRef={beatRef}
        track={track}
        history={history}
        isSpotifyConnected={isSpotifyConnected}
        playback={playback}
        queueItems={queue.items}
        contextTracks={contextTracks}
        contextTracksLoading={contextTracksLoading}
        recentItems={recentItems}
        recentLoading={recentLoading}
        recentError={recentError}
        onRefreshQueue={refreshQueue}
        onLoadContextTracks={loadContextTracks}
        onLoadRecent={loadRecent}
        onPlayUri={playUri}
        onOpenSpotifySettings={() => openSettingsAt('general', 'spotify')}
        onMenuOpenChange={setListenMenuOpen}
        onSetOpen={setLeftPanelOpen}
      />

      {/* Right Glass Drawer: SidePanelContent (360px) */}
      <aside
        aria-label="Panneau latéral"
        aria-hidden={!rightDrawerOpen}
        className={`lazyice-glass absolute bottom-[24px] right-[16px] top-[68px] z-40 flex w-[360px] flex-col overflow-hidden transition-transform duration-[400ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          rightDrawerOpen ? 'translate-x-0' : 'pointer-events-none translate-x-[392px]'
        }`}
      >
        <SidePanelContent
          open={rightDrawerOpen}
          activeTab={rightTab}
          onChangeTab={setRightTab}
          dominantColor={dominantColor}
          openVersionsSeq={openVersionsSeq}
          onOpenSettings={() => {
            openSettingsAt('general', 'spotify');
          }}
          onOpenCollection={handleOpenCollection}
        />
      </aside>

      {/* Right Settings Drawer (380px) */}
      <aside
        aria-label="Réglages"
        aria-hidden={!settingsOpen}
        className={`absolute bottom-[24px] right-[16px] top-[68px] z-40 w-[380px] transition-transform duration-[400ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          settingsOpen ? 'translate-x-0' : 'pointer-events-none translate-x-[412px]'
        }`}
      >
        <Settings embedded inDrawer active={settingsOpen} focusTarget={settingsFocusTarget} />
      </aside>

      {/* Layer 6: Toasts bottom center above player bar */}
      <div
        className="pointer-events-none absolute inset-x-0 z-50 px-4"
        style={{ bottom: `${aboveCapsuleBottomPx}px` }}
      >
        <ToastContainer className="w-full" />
      </div>

      {/* Bottom-left Eye toggle button for « Paroles seules » + Brush button for « Personnaliser l'affichage » */}
      <div
        style={{
          bottom: `${Math.round(CAPSULE_BOTTOM_PX + (layout.capsule.heightPx - 34) / 2)}px`,
        }}
        className="app-no-drag absolute left-[24px] z-[35] flex items-center gap-[8px]"
      >
        <button
          type="button"
          onClick={toggleFocus}
          aria-label={isFocusMode ? 'Tout afficher' : 'Paroles seules'}
          title={isFocusMode ? 'Tout afficher' : 'Paroles seules'}
          aria-pressed={isFocusMode}
          className={`flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${focusEyeTransitionClass} ${
            isFocusMode
              ? 'border-white/25 bg-white/20 text-white'
              : 'border-white/12 bg-[rgba(20,20,24,0.55)] text-white/75 hover:bg-white/15 hover:text-white'
          }`}
        >
          <EyeIcon size={15} />
        </button>

        {!isFocusMode && (
          <button
            type="button"
            onClick={toggleCustomiseMode}
            aria-label="Personnaliser l'affichage"
            title="Personnaliser l'affichage"
            aria-pressed={customiseMode}
            className={`flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${controlsTransitionClass} ${
              customiseMode
                ? 'border-white/25 bg-white/20 text-white'
                : 'border-white/12 bg-[rgba(20,20,24,0.55)] text-white/75 hover:bg-white/15 hover:text-white'
            }`}
          >
            <BrushIcon size={15} />
          </button>
        )}
      </div>

      {/* Layer 7: One-row Glass Capsule Player (stays sharp above search veil) */}
      <div
        className={`pointer-events-none absolute z-[45] flex justify-center ${elementTransitionClass}`}
        style={{
          left: layout.capsule.leftCss,
          top: layout.capsule.topCss,
          transform: 'translate(-50%, -50%)',
          transition:
            dragState?.block === 'capsule'
              ? 'opacity 200ms ease-out'
              : 'left 450ms ease-out, top 450ms ease-out, opacity 200ms ease-out',
        }}
      >
        {/* Capsule Player */}
        {!track ? (
          <div
            ref={capsuleOuterRef}
            className="lazyice-glass pointer-events-auto relative flex items-center justify-between overflow-visible"
            style={{
              borderRadius: pxScale(30),
              height: `${layout.capsule.heightPx}px`,
              paddingInline: pxScale(10),
              gap: pxScale(10),
              width: 'max-content',
              minWidth: '540px',
              maxWidth: 'min(980px, 92%)',
            }}
          >
            {renderSourcePicker()}

            <div
              className="relative hidden shrink-0 items-center min-[1100px]:flex"
              style={{ width: pxScale(176) }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute flex items-center text-white/45"
                style={{ left: pxScale(12) }}
              >
                <SearchIcon size={Math.round(13 * playerScale)} />
              </span>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!searchOpen) setSearchOpen(true);
                }}
                placeholder="Rechercher"
                aria-label="Rechercher sur Spotify"
                style={{
                  height: pxScale(34),
                  paddingLeft: pxScale(32),
                  paddingRight: pxScale(44),
                  fontSize: `${(12 * playerScale).toFixed(1)}px`,
                }}
                className="w-full rounded-full border border-white/10 bg-white/[0.06] text-white placeholder:text-white/40 transition-colors focus:border-white/25 focus:bg-white/[0.1] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  aria-label="Effacer la recherche"
                  onClick={() => {
                    setSearchQuery('');
                    clearSearch();
                    searchInputRef.current?.focus();
                  }}
                  style={{
                    right: pxScale(8),
                    width: pxScale(20),
                    height: pxScale(20),
                  }}
                  className="absolute flex cursor-pointer items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
                >
                  <CloseIcon size={Math.round(10 * playerScale)} />
                </button>
              ) : (
                <span
                  style={{
                    right: pxScale(10),
                    fontSize: `${(9.5 * playerScale).toFixed(1)}px`,
                  }}
                  className="pointer-events-none absolute tracking-wide text-white/30"
                >
                  Ctrl+K
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Rechercher sur Spotify"
              title="Rechercher (Ctrl+K)"
              style={{ width: pxScale(34), height: pxScale(34) }}
              className="flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/75 transition-colors hover:bg-white/12 hover:text-white min-[1100px]:hidden"
            >
              <SearchIcon size={Math.round(14 * playerScale)} />
            </button>
          </div>
        ) : (
            <div
              ref={capsuleOuterRef}
              onMouseEnter={() => setCapsuleHovered(true)}
              onMouseLeave={() => setCapsuleHovered(false)}
              onFocus={(e) => {
                if (e.target !== searchInputRef.current) {
                  setCapsuleFocused(true);
                }
              }}
              onBlur={(e) => {
                const nextTarget = e.relatedTarget as Node | null;
                if (!e.currentTarget.contains(nextTarget) || nextTarget === searchInputRef.current) {
                  setCapsuleFocused(false);
                }
              }}
              className="lazyice-glass pointer-events-auto relative flex items-center justify-between overflow-visible pb-[3px]"
              style={{
                borderRadius: pxScale(30),
                height: `${layout.capsule.heightPx}px`,
                paddingInline: `${capsulePlan.padX}px`,
                gap: `${capsulePlan.gapPx}px`,
                width:
                  capsulePlan.targetCapsuleW !== null
                    ? `${capsulePlan.targetCapsuleW}px`
                    : 'max-content',
                minWidth: `${capsulePlan.minCapW}px`,
                maxWidth: 'min(980px, 92%)',
                transition: 'width 300ms ease-out',
              }}
            >
              {/* 1 & 2. Source button + Transport group */}
              <div
                ref={capsuleLeftRef}
                className="relative z-10 flex shrink-0 items-center"
                style={{ gap: `${capsulePlan.gapPx}px` }}
              >
                {renderSourcePicker()}

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    aria-label="Morceau précédent"
                    onClick={() => sendCommand('previous')}
                    style={{ width: pxScale(32), height: pxScale(32) }}
                    className="flex shrink-0 cursor-pointer items-center justify-center rounded-full text-white/80 transition-all hover:bg-white/10 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    <PreviousIcon size={Math.round(16 * playerScale)} />
                  </button>

                  <button
                    type="button"
                    aria-label={playing ? 'Pause' : 'Lecture'}
                    onClick={() => sendCommand('toggle')}
                    style={{ width: pxScale(42), height: pxScale(42) }}
                    className="relative flex shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-[#0b0c10] shadow-[0_6px_18px_rgba(0,0,0,0.45)] transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    <span
                      className={`absolute transition-all duration-200 ${
                        playing ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
                      }`}
                    >
                      <PauseIcon size={Math.round(18 * playerScale)} />
                    </span>
                    <span
                      className={`absolute translate-x-[1px] transition-all duration-200 ${
                        playing ? 'scale-75 opacity-0' : 'scale-100 opacity-100'
                      }`}
                    >
                      <PlayIcon size={Math.round(18 * playerScale)} />
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-label="Morceau suivant"
                    onClick={() => sendCommand('next')}
                    style={{ width: pxScale(32), height: pxScale(32) }}
                    className="flex shrink-0 cursor-pointer items-center justify-center rounded-full text-white/80 transition-all hover:bg-white/10 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    <NextIcon size={Math.round(16 * playerScale)} />
                  </button>
                </div>
              </div>

              {/* Hidden unconstrained mirror to measure the longer of title and artist */}
              <div
                ref={capsuleTrackMeasureRef}
                aria-hidden="true"
                className="pointer-events-none invisible fixed left-0 top-0 -z-10 flex w-max flex-col justify-center"
              >
                <div
                  className="whitespace-nowrap font-semibold leading-tight"
                  style={{ fontSize: `${(13.5 * playerScale).toFixed(1)}px` }}
                >
                  {track.title}
                </div>
                <div
                  className="mt-0.5 whitespace-nowrap leading-tight"
                  style={{ fontSize: `${(11.5 * playerScale).toFixed(1)}px` }}
                >
                  {track.artist || sourceLabel}
                </div>
              </div>

              {/* 3. Cover + title / artist (flex: 0 0 auto, fitted to longer of title/artist, max 380px * scale) + 4. Expandable extra controls */}
              <div className="flex shrink-0 items-center">
                <div
                  className="flex shrink-0 items-center"
                  style={{ gap: `${capsulePlan.gapPx}px` }}
                >
                  <div
                    className="shrink-0 overflow-hidden border border-white/10 bg-white/[0.06]"
                    style={{
                      width: `${capsulePlan.coverW}px`,
                      height: `${capsulePlan.coverW}px`,
                      borderRadius: pxScale(9),
                    }}
                  >
                    {track.cover && !failedCovers[`bar-${track.cover}`] ? (
                      <img
                        src={track.cover}
                        alt={track.title}
                        referrerPolicy="no-referrer"
                        onError={() => markCoverFailed(`bar-${track.cover}`)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <MusicNoteIcon size={Math.round(16 * playerScale)} className="text-white/45" />
                      </div>
                    )}
                  </div>

                  <div
                    className="flex flex-col justify-center overflow-hidden"
                    style={{
                      flex: '0 0 auto',
                      width: capsulePlan.measuredReady ? `${capsulePlan.titleTextW}px` : 'auto',
                      maxWidth: pxScale(380),
                      minWidth: capsulePlan.measuredReady
                        ? `${Math.min(
                            capsulePlan.desiredTitleTextW,
                            Math.round(140 * playerScale)
                          )}px`
                        : undefined,
                      transition: 'width 300ms ease-out',
                    }}
                  >
                    <div
                      className="truncate font-semibold leading-tight text-white"
                      style={{ fontSize: `${(13.5 * playerScale).toFixed(1)}px` }}
                      title={track.title}
                    >
                      {track.title}
                    </div>
                    <div
                      className="mt-0.5 truncate leading-tight text-white/60"
                      style={{ fontSize: `${(11.5 * playerScale).toFixed(1)}px` }}
                    >
                      {track.artist ? (
                        currentArtistId ? (
                          <button
                            type="button"
                            onClick={() => handleOpenArtist(currentArtistId)}
                            title={`Ouvrir la page de ${track.artist}`}
                            className="max-w-full cursor-pointer truncate align-bottom underline-offset-2 decoration-white/50 transition-colors hover:text-white hover:underline focus-visible:outline-none focus-visible:underline"
                          >
                            {track.artist}
                          </button>
                        ) : (
                          <span>{track.artist}</span>
                        )
                      ) : (
                        <span>{sourceLabel}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4. Extra controls group (heart, shuffle, repeat, volume + scaled slider, devices) */}
                {hasExtraControls && (
                  <div
                    aria-hidden={!extraControlsOpen}
                    className={`grid shrink-0 transition-[grid-template-columns,opacity,padding-left] duration-300 ease-out ${
                      extraControlsOpen
                        ? 'grid-cols-[1fr] opacity-100'
                        : 'pointer-events-none grid-cols-[0fr] pl-0 opacity-0'
                    }`}
                    style={extraControlsOpen ? { paddingLeft: `${capsulePlan.gapPx}px` } : undefined}
                  >
                    <div
                      ref={capsuleExtraInnerRef}
                      className={`flex min-w-0 items-center ${
                        devicePickerOpen ? 'overflow-visible' : 'overflow-hidden'
                      } ${extraControlsOpen ? 'visible' : 'invisible'}`}
                      style={{ gap: pxScale(6) }}
                    >
                      {isSpotifyConnected && (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleLike()}
                            aria-label={playback.liked ? 'Retirer des favoris' : "J'aime"}
                            title={playback.liked ? 'Retirer des favoris' : "J'aime"}
                            className="flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                            style={{
                              width: pxScale(32),
                              height: pxScale(32),
                              color: playback.liked ? dominantColor : 'rgba(255,255,255,0.55)',
                            }}
                          >
                            <HeartIcon size={Math.round(15 * playerScale)} filled={playback.liked} />
                          </button>

                          <button
                            type="button"
                            aria-label="Lecture aléatoire"
                            title="Lecture aléatoire"
                            aria-pressed={playback.shuffle}
                            onClick={() => setShuffle(!playback.shuffle)}
                            className="flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                            style={{
                              width: pxScale(32),
                              height: pxScale(32),
                              color: playback.shuffle ? dominantColor : 'rgba(255,255,255,0.55)',
                            }}
                          >
                            <ShuffleIcon size={Math.round(15 * playerScale)} />
                          </button>

                          <button
                            type="button"
                            aria-label="Répéter"
                            title="Répéter"
                            onClick={cycleRepeat}
                            className="flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                            style={{
                              width: pxScale(32),
                              height: pxScale(32),
                              color:
                                playback.repeat !== 'off' ? dominantColor : 'rgba(255,255,255,0.55)',
                            }}
                          >
                            <RepeatIcon size={Math.round(15 * playerScale)} mode={playback.repeat} />
                          </button>
                        </>
                      )}

                      <VolumeSlider
                        value={volumeState.value}
                        muted={volumeState.muted}
                        available={volumeState.available}
                        dominantColor={dominantColor}
                        onChangeVolume={setVolume}
                        onToggleMuted={setVolumeMuted}
                        iconSize={Math.round(14 * playerScale)}
                        sliderWidthPx={capsulePlan.volWRendered}
                        trackHeightClass="h-[3px]"
                        thumbSizeClass="h-2 w-2"
                        sliderContainerHeightClass="h-4"
                        gapClass="gap-1.5"
                        wrapperClassName="pl-0.5"
                        ariaLabel="Volume"
                      />

                      {isSpotifyConnected && (
                        <SpotifyDevicePicker
                          dominantColor={dominantColor}
                          buttonSizePx={Math.round(32 * playerScale)}
                          iconSizePx={Math.round(15 * playerScale)}
                          onOpenChange={setDevicePickerOpen}
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 5 & 6. Always-visible view toggle + Search field (shrinks first down to 34px*scale round button) */}
              <div
                ref={capsuleRightRef}
                className="flex shrink-0 items-center"
                style={{ gap: `${capsulePlan.gapPx}px` }}
              >
                <button
                  ref={capsuleViewBtnRef}
                  type="button"
                  onClick={toggleAppView}
                  aria-label={
                    effectiveView === 'lyrics'
                      ? 'Afficher les pochettes'
                      : 'Afficher les paroles'
                  }
                  title={
                    effectiveView === 'lyrics'
                      ? 'Afficher les pochettes'
                      : 'Afficher les paroles'
                  }
                  aria-pressed={effectiveView === 'lyrics'}
                  style={{ width: pxScale(34), height: pxScale(34) }}
                  className={`flex shrink-0 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                    effectiveView === 'lyrics'
                      ? 'border-white/25 bg-white/18 text-white'
                      : 'border-white/12 bg-white/[0.08] text-white/75 hover:bg-white/[0.15] hover:text-white'
                  }`}
                >
                  <SpeechBubbleIcon size={Math.round(15 * playerScale)} />
                </button>

                {!capsulePlan.showCompactSearchBtn ? (
                  <div
                    className="relative flex shrink-0 items-center"
                    style={{ width: `${capsulePlan.searchW}px`, transition: 'width 300ms ease-out' }}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute flex items-center text-white/45"
                      style={{ left: pxScale(10) }}
                    >
                      <SearchIcon size={Math.round(12.5 * playerScale)} />
                    </span>
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onFocus={() => {
                        setSearchInputFocused(true);
                        setSearchOpen(true);
                      }}
                      onBlur={() => setSearchInputFocused(false)}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        if (!searchOpen) setSearchOpen(true);
                      }}
                      placeholder="Rechercher"
                      aria-label="Rechercher sur Spotify"
                      style={{
                        height: pxScale(34),
                        paddingLeft: pxScale(28),
                        paddingRight: searchQuery
                          ? pxScale(26)
                          : capsulePlan.showSearchHint
                          ? pxScale(44)
                          : pxScale(10),
                        fontSize: `${(12 * playerScale).toFixed(1)}px`,
                      }}
                      className="w-full min-w-0 rounded-full border border-white/10 bg-white/[0.06] text-white placeholder:text-white/40 transition-colors focus:border-white/25 focus:bg-white/[0.1] focus:outline-none"
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        aria-label="Effacer la recherche"
                        onClick={() => {
                          setSearchQuery('');
                          clearSearch();
                          searchInputRef.current?.focus();
                        }}
                        style={{
                          right: pxScale(6),
                          width: pxScale(20),
                          height: pxScale(20),
                        }}
                        className="absolute flex cursor-pointer items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
                      >
                        <CloseIcon size={Math.round(10 * playerScale)} />
                      </button>
                    ) : (
                      capsulePlan.showSearchHint && (
                        <span
                          style={{
                            right: pxScale(10),
                            fontSize: `${(9.5 * playerScale).toFixed(1)}px`,
                          }}
                          className="pointer-events-none absolute tracking-wide text-white/30"
                        >
                          Ctrl+K
                        </span>
                      )
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSearchOpen((prev) => !prev)}
                    aria-label="Rechercher sur Spotify"
                    title="Rechercher (Ctrl+K)"
                    style={{ width: pxScale(34), height: pxScale(34) }}
                    className="flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/75 transition-colors hover:bg-white/12 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    <SearchIcon size={Math.round(14 * playerScale)} />
                  </button>
                )}
              </div>

              {/* Progress line along bottom inner edge (inset 22px, 6px above edge, 2px -> 4px on hover) */}
              <div
                ref={seekBarRef}
                role="slider"
                aria-label="Position de lecture"
                aria-valuemin={0}
                aria-valuemax={Math.round(durationMs / 1000)}
                aria-valuenow={elapsedSec}
                onPointerDown={handleSeekPointerDown}
                onPointerMove={handleSeekPointerMove}
                onPointerUp={handleSeekPointerUp}
                onPointerLeave={handleSeekPointerLeave}
                className="group absolute bottom-[1px] left-[22px] right-[22px] z-20 flex h-[12px] cursor-pointer touch-none items-center"
              >
                {/* Elapsed / total times (11px tabular, 55% white) shown on hover just above the two ends */}
                <span
                  className={`pointer-events-none absolute bottom-[12px] left-0 rounded bg-[#0a0b10]/85 px-1 py-[1px] text-[11px] tabular-nums leading-none text-white/55 backdrop-blur-md transition-opacity duration-200 ${
                    isSeeking ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {formatTimeMs(elapsedSec * 1000)}
                </span>
                <span
                  className={`pointer-events-none absolute bottom-[12px] right-0 rounded bg-[#0a0b10]/85 px-1 py-[1px] text-[11px] tabular-nums leading-none text-white/55 backdrop-blur-md transition-opacity duration-200 ${
                    isSeeking ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {formatTimeMs(durationMs)}
                </span>

                {hoverSeek && (
                  <div
                    className="pointer-events-none absolute -top-[28px] -translate-x-1/2 rounded-[6px] border border-white/15 bg-[#111216]/90 px-1.5 py-0.5 text-[10px] tabular-nums text-white/95 shadow-lg"
                    style={{ left: `${hoverSeek.pct}%` }}
                  >
                    {formatTimeMs(hoverSeek.timeMs)}
                  </div>
                )}

                <div
                  className={`relative w-full overflow-hidden rounded-full bg-white/15 transition-all duration-150 ${
                    isSeeking ? 'h-[4px]' : 'h-[2px] group-hover:h-[4px]'
                  }`}
                >
                  <div
                    ref={progressFillRef}
                    className="h-full rounded-full"
                    style={{
                      width: '0%',
                      backgroundColor: dominantColor,
                      boxShadow: `0 0 8px ${hexWithAlpha(dominantColor, 0.6)}`,
                    }}
                  />
                </div>
                <div
                  ref={seekHandleRef}
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow transition-opacity ${
                    hoverSeek || isSeeking ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                />
              </div>
            </div>
        )}
      </div>

      {/* Customise mode overlay: centre snap guides, dashed drag boxes (blocking inner clicks), top-centre toolbar */}
      {customiseMode && !isFocusMode && (
        <>
          {/* Centre snap guide lines */}
          {snapGuides.vertical && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 z-[44] w-px -translate-x-1/2"
              style={{ backgroundColor: dominantColor }}
            />
          )}
          {snapGuides.horizontal && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 z-[44] h-px -translate-y-1/2"
              style={{ backgroundColor: dominantColor }}
            />
          )}

          {/* Full-screen click blocker + per-block drag handles */}
          <div
            className="pointer-events-auto absolute inset-0 z-[45] touch-none select-none"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) {
                setSelectedBlock(null);
              }
            }}
          >
            {(
              [
                appSettings.clock ? { id: 'clock' as AppBlockId, label: 'Horloge' } : null,
                track && showGiantLyrics
                  ? { id: 'lyrics' as AppBlockId, label: 'Paroles' }
                  : null,
                track
                  ? {
                      id: 'carousel' as AppBlockId,
                      label: effectiveView === 'lyrics' ? 'Carte du titre' : 'Pochettes',
                    }
                  : null,
                leftPanelOpen
                  ? { id: 'list' as AppBlockId, label: "Continuer l'écoute" }
                  : null,
                { id: 'capsule' as AppBlockId, label: 'Lecteur' },
              ].filter(Boolean) as { id: AppBlockId; label: string }[]
            ).map(({ id, label }) => {
              const box = getBlockBox(id);
              const isDragging = dragState?.block === id;
              const isHighlighted = isDragging || hoveredBlock === id || selectedBlock === id;
              const labelInside = box.top < 34;

              return (
                <div
                  key={id}
                  role="button"
                  tabIndex={0}
                  aria-label={label}
                  onMouseEnter={() => setHoveredBlock(id)}
                  onMouseLeave={() => setHoveredBlock((prev) => (prev === id ? null : prev))}
                  onFocus={() => setSelectedBlock(id)}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelectedBlock(id);
                    const rootRect = appRootRef.current?.getBoundingClientRect();
                    const scaleX =
                      rootRect && viewportWidth > 0 ? rootRect.width / viewportWidth : 1;
                    const scaleY =
                      rootRect && viewportHeight > 0 ? rootRect.height / viewportHeight : 1;
                    const startPctX =
                      Math.round(((box.centerX / Math.max(1, viewportWidth)) * 100) * 10) / 10;
                    const startPctY =
                      Math.round(((box.centerY / Math.max(1, viewportHeight)) * 100) * 10) / 10;
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore capture errors
                    }
                    setDragState({
                      block: id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      startCenterX: box.centerX,
                      startCenterY: box.centerY,
                      currentX: startPctX,
                      currentY: startPctY,
                      blockW: box.width,
                      blockH: box.height,
                      scaleX: scaleX > 0 ? scaleX : 1,
                      scaleY: scaleY > 0 ? scaleY : 1,
                    });
                  }}
                  onPointerMove={(e) => {
                    if (!dragState || dragState.block !== id) return;
                    e.preventDefault();
                    const rawCX =
                      dragState.startCenterX + (e.clientX - dragState.startClientX) / dragState.scaleX;
                    const rawCY =
                      dragState.startCenterY + (e.clientY - dragState.startClientY) / dragState.scaleY;

                    const midX = viewportWidth * 0.5;
                    const midY = viewportHeight * 0.5;
                    const snapV = Math.abs(rawCX - midX) <= 8;
                    const snapH = Math.abs(rawCY - midY) <= 8;

                    const clamped = clampCenterToViewport(
                      snapV ? midX : rawCX,
                      snapH ? midY : rawCY,
                      dragState.blockW,
                      dragState.blockH,
                      viewportWidth,
                      viewportHeight
                    );

                    setSnapGuides({
                      vertical: snapV && Math.abs(clamped.centerX - midX) <= 1,
                      horizontal: snapH && Math.abs(clamped.centerY - midY) <= 1,
                    });

                    const nextX =
                      Math.round(((clamped.centerX / Math.max(1, viewportWidth)) * 100) * 10) / 10;
                    const nextY =
                      Math.round(((clamped.centerY / Math.max(1, viewportHeight)) * 100) * 10) / 10;
                    setDragState((prev) =>
                      prev && prev.block === id
                        ? { ...prev, currentX: nextX, currentY: nextY }
                        : prev
                    );
                  }}
                  onPointerUp={(e) => {
                    if (!dragState || dragState.block !== id) return;
                    e.preventDefault();
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // Ignore capture errors
                    }
                    commitBlockPosition(id, dragState.currentX, dragState.currentY);
                    setDragState(null);
                    setSnapGuides({ vertical: false, horizontal: false });
                  }}
                  onPointerCancel={(e) => {
                    if (!dragState || dragState.block !== id) return;
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // Ignore capture errors
                    }
                    commitBlockPosition(id, dragState.currentX, dragState.currentY);
                    setDragState(null);
                    setSnapGuides({ vertical: false, horizontal: false });
                  }}
                  style={{
                    left: `${box.left}px`,
                    top: `${box.top}px`,
                    width: `${Math.max(24, box.width)}px`,
                    height: `${Math.max(24, box.height)}px`,
                    borderRadius: '14px',
                    border: `1.5px dashed ${isHighlighted ? dominantColor : 'rgba(255,255,255,0.55)'}`,
                    cursor: isDragging ? 'grabbing' : 'grab',
                    transition: dragState
                      ? 'border-color 150ms ease-out'
                      : 'left 450ms ease-out, top 450ms ease-out, width 450ms ease-out, height 450ms ease-out, border-color 150ms ease-out',
                  }}
                  className="pointer-events-auto absolute box-border focus-visible:outline-none"
                >
                  <span
                    className={`pointer-events-none absolute left-2 whitespace-nowrap rounded-full border border-white/15 bg-[rgba(18,18,22,0.72)] px-2.5 py-0.5 text-[11px] font-medium text-white/90 shadow-md backdrop-blur-xl ${
                      labelInside ? 'top-2' : '-top-[26px]'
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Top-centre Customise toolbar (40px high glass pill) */}
          <div
            role="toolbar"
            aria-label="Personnaliser l'affichage"
            className="lazyice-glass app-no-drag absolute left-1/2 top-[16px] z-[55] flex h-[40px] -translate-x-1/2 items-center gap-3 whitespace-nowrap px-3.5 shadow-[0_14px_36px_rgba(0,0,0,0.55)]"
            style={{ borderRadius: '999px' }}
          >
            <span className="text-[12.5px] text-white/80">
              Glisse les éléments pour les placer
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={resetCurrentViewLayout}
                className="cursor-pointer rounded-full border border-white/15 bg-white/[0.08] px-3 py-1 text-[12px] font-medium text-white/85 transition-colors hover:border-white/25 hover:bg-white/[0.15] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                Réinitialiser
              </button>
              <button
                type="button"
                onClick={() => setCustomiseMode(false)}
                className="cursor-pointer rounded-full px-3 py-1 text-[12px] font-semibold text-[#050608] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                style={{
                  backgroundColor: dominantColor,
                  boxShadow: `0 2px 10px ${hexWithAlpha(dominantColor, 0.35)}`,
                }}
              >
                Terminé
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
