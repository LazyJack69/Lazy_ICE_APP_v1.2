import type {
  AppCarouselPosition,
  AppLayoutOverrides,
  AppPanelSize,
  AppPlayerSize,
  AppView,
  ClockPosition,
  ClockSize,
  ClockStyle,
  DesktopLyricsPosition,
  DesktopLyricsSize,
} from '../engine/types';

export type LayoutSurface = 'app' | 'desktop';

export const CLOCK_SIZE_VW: Record<ClockSize, number> = {
  medium: 9,
  large: 13,
  huge: 18,
};

/** Glyph height (% of window height) when clock is in position 'left' (§5.7) */
export const LEFT_CLOCK_GLYPH_HEIGHT_VH: Record<ClockSize, number> = {
  medium: 18,
  large: 26,
  huge: 34,
};

export const CLOCK_POSITION_TOP_PCT: Record<ClockPosition, number> = {
  left: 10,
  top: 22,
  center: 50,
  bottom: 74,
};

export const LYRICS_POSITION_TOP_PCT: Record<DesktopLyricsPosition, number> = {
  top: 30,
  center: 50,
  bottom: 68,
};

export const CAROUSEL_POSITION_TOP_PCT: Record<AppCarouselPosition, number> = {
  top: 30,
  center: 44,
  bottom: 58,
};

export const PLAYER_SCALE_MAP: Record<AppPlayerSize, number> = {
  small: 0.85,
  medium: 1,
  large: 1.18,
};

export const CLOCK_LYRICS_GAP_PX = 24;
export const CAROUSEL_CAPSULE_GAP_PX = 16;
export const CAROUSEL_CLOCK_GAP_PX = 24;
export const CAROUSEL_DOTS_BAND_PX = 22;
export const CAROUSEL_LYRICS_GAP_PX = 16;
export const CAROUSEL_BOTTOM_LYRICS_GAP_PX = 24;
export const LIST_CAROUSEL_GAP_PX = 24;
export const RIGHT_LYRICS_EDGE_MARGIN_PX = 32;
export const CAPSULE_BOTTOM_PX = 28;
export const CAPSULE_HEIGHT_PX = 60;
export const FLOATING_LIST_BOTTOM_PX = CAPSULE_BOTTOM_PX + CAPSULE_HEIGHT_PX + 24; // 112px at medium
export const FLOATING_LIST_CLOCK_GAP_PX = 12;
export const FLOATING_LIST_COLLAPSED_HEIGHT_PX = 52;

export const PANEL_SIZE_CONFIG: Record<
  AppPanelSize,
  { width: number; coverPx: number; miniCoverPx: number; textScale: number; headerHeightPx: number }
> = {
  small: { width: 240, coverPx: 30, miniCoverPx: 24, textScale: 0.88, headerHeightPx: 48 },
  medium: { width: 300, coverPx: 36, miniCoverPx: 28, textScale: 1, headerHeightPx: 54 },
  large: { width: 360, coverPx: 42, miniCoverPx: 32, textScale: 1.12, headerHeightPx: 60 },
};

export function resolveEffectiveClockPosition(
  position: ClockPosition,
  viewportWidth: number
): ClockPosition {
  if (position === 'left' && viewportWidth < 1100) {
    return 'top';
  }
  return position;
}

export interface ClockBounds {
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export const VIEWPORT_MARGIN_PX = 16;

export function clampCenterToViewport(
  centerX: number,
  centerY: number,
  blockW: number,
  blockH: number,
  viewportW: number,
  viewportH: number,
  margin: number = VIEWPORT_MARGIN_PX
): { centerX: number; centerY: number } {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const minX = margin + blockW * 0.5;
  const maxX = safeW - margin - blockW * 0.5;
  const minY = margin + blockH * 0.5;
  const maxY = safeH - margin - blockH * 0.5;

  const clampedX = minX > maxX ? safeW * 0.5 : Math.min(maxX, Math.max(minX, centerX));
  const clampedY = minY > maxY ? safeH * 0.5 : Math.min(maxY, Math.max(minY, centerY));
  return { centerX: clampedX, centerY: clampedY };
}

export interface LayoutBox {
  centerX: number;
  centerY: number;
  top: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
  maxHeight?: number;
  leftCss: string;
  topCss: string;
  widthCss: string;
  anchorY: 'top' | 'center';
  hasUserPosition?: boolean;
}

export interface ResolvedLayout {
  effectiveClockPosition: ClockPosition;
  clock: LayoutBox;
  lyrics: LayoutBox;
  carousel: LayoutBox & { cardWidth: number; cardHeight: number; sideCardCount: 1 | 2 };
  floatingList: LayoutBox & { bottomOffsetPx: number };
  capsule: {
    centerX: number;
    centerY: number;
    left: number;
    top: number;
    width: number;
    height: number;
    leftCss: string;
    topCss: string;
    bottomOffsetPx: number;
    heightPx: number;
    scale: number;
    restWidthPx: number;
    expandedWidthPx: number;
    hasUserPosition: boolean;
  };
}

export interface LayoutResolverInput {
  surface: LayoutSurface;
  viewportWidth: number;
  viewportHeight: number;
  appView?: AppView;
  userLayout?: AppLayoutOverrides;
  carouselPosition?: AppCarouselPosition;
  carouselSizePct?: number;
  carouselLyricsEnabled?: boolean;
  listOpen?: boolean;
  listCollapsed?: boolean;
  listSize?: AppPanelSize;
  playerSize?: AppPlayerSize;
  capsuleMeasuredWidthPx?: number | null;
  capsuleMeasuredHeightPx?: number | null;
  focusMode?: boolean;
  cinemaMode?: boolean;
  clockEnabled: boolean;
  clockPosition: ClockPosition;
  clockSize: ClockSize;
  clockStyle: ClockStyle;
  clockHeightPct: number;
  clockShowDate: boolean;
  clockShowSeconds?: boolean;
  clockMeasuredBounds?: ClockBounds | null;
  lyricsEnabled: boolean;
  lyricsPosition: DesktopLyricsPosition;
  lyricsSize?: DesktopLyricsSize;
  lyricsMeasuredHeightPx?: number | null;
}

const LYRICS_EST_HEIGHT_VH: Record<DesktopLyricsSize, number> = {
  large: 12,
  huge: 16,
  giant: 20,
};

function formatPct(value: number): string {
  return `${Number(value.toFixed(2))}%`;
}

export function resolveClockFontSizeCss(params: {
  isLeft: boolean;
  isGlass: boolean;
  size: ClockSize;
  glassHeight: number;
  showSeconds: boolean;
}): string {
  const { isLeft, isGlass, size, glassHeight, showSeconds } = params;
  const scaleY = Math.min(2.2, Math.max(1, glassHeight / 100));

  if (isLeft) {
    const glyphVh = LEFT_CLOCK_GLYPH_HEIGHT_VH[size] ?? LEFT_CLOCK_GLYPH_HEIGHT_VH.large;
    // Keep left-anchored digits inside the left column (0..42% width) without clipping
    const maxWidthVw = showSeconds ? 11.5 : isGlass ? 16.5 : 17.8;
    if (isGlass) {
      // Stretched rendered height = fontSize * lineHeight(0.9) * scaleY === glyphVh * vh
      const baseVh = glyphVh / (0.9 * scaleY);
      return `min(calc(var(--desktop-vh, 1vh) * ${baseVh.toFixed(2)}), calc(var(--desktop-vw, 1vw) * ${maxWidthVw}))`;
    }
    return `min(calc(var(--desktop-vh, 1vh) * ${glyphVh}), calc(var(--desktop-vw, 1vw) * ${maxWidthVw}))`;
  }

  const sizeVw = CLOCK_SIZE_VW[size] ?? CLOCK_SIZE_VW.large;
  if (isGlass) {
    return `min(calc(var(--desktop-vw, 1vw) * ${sizeVw}), calc(var(--desktop-vh, 1vh) * ${(26 / Math.max(1, scaleY)).toFixed(2)}))`;
  }
  return `min(calc(var(--desktop-vw, 1vw) * ${sizeVw}), calc(var(--desktop-vh, 1vh) * 40))`;
}

function estimateClockDimensions(params: {
  w: number;
  h: number;
  isLeft: boolean;
  isGlass: boolean;
  size: ClockSize;
  scaleY: number;
  showDate: boolean;
  showSeconds: boolean;
}): { width: number; height: number } {
  const { w, h, isLeft, isGlass, size, scaleY, showDate, showSeconds } = params;
  const vw = w / 100;
  const vh = h / 100;
  const dateH = showDate ? (isGlass ? 24 : Math.max(16, vw * 1.6) * 1.45) : 0;

  let fontPx: number;
  let glyphH: number;
  if (isLeft) {
    const glyphVh = LEFT_CLOCK_GLYPH_HEIGHT_VH[size] ?? LEFT_CLOCK_GLYPH_HEIGHT_VH.large;
    const maxWidthVw = showSeconds ? 11.5 : isGlass ? 16.5 : 17.8;
    fontPx = isGlass
      ? Math.min((glyphVh / (0.9 * scaleY)) * vh, maxWidthVw * vw)
      : Math.min(glyphVh * vh, maxWidthVw * vw);
    glyphH = isGlass ? fontPx * 0.9 * scaleY : fontPx;
  } else {
    const sizeVw = CLOCK_SIZE_VW[size] ?? CLOCK_SIZE_VW.large;
    fontPx = isGlass
      ? Math.min(sizeVw * vw, (26 / Math.max(1, scaleY)) * vh)
      : Math.min(sizeVw * vw, 40 * vh);
    glyphH = isGlass ? fontPx * 0.9 * scaleY : fontPx;
  }

  const charFactor = showSeconds ? 3.8 : 2.45;
  return {
    width: Math.round(fontPx * charFactor),
    height: Math.round(glyphH + dateH),
  };
}

export function resolveLayout(input: LayoutResolverInput): ResolvedLayout {
  const w = Math.max(320, input.viewportWidth || 1280);
  const h = Math.max(240, input.viewportHeight || 720);
  const scaleY = Math.min(2.2, Math.max(1, (input.clockHeightPct ?? 160) / 100));
  const isGlass = input.clockStyle === 'glass';
  const showSeconds = Boolean(input.clockShowSeconds);
  const isFocusMode = input.surface === 'app' && Boolean(input.focusMode);
  const isCinemaMode = input.surface === 'app' && Boolean(input.cinemaMode);

  const effectiveClockPosition = resolveEffectiveClockPosition(input.clockPosition, w);
  const isClockLeft = effectiveClockPosition === 'left';

  const userLayout = input.surface === 'app' ? input.userLayout : undefined;
  const uClock = userLayout?.clock;
  const uCapsule = userLayout?.capsule;
  const uCarousel = userLayout?.carousel;
  const uList = userLayout?.list;
  const uLyrics = userLayout?.lyrics;

  // 1. Clock box (§5.7 & §5.9)
  const estClock = estimateClockDimensions({
    w,
    h,
    isLeft: isClockLeft,
    isGlass,
    size: input.clockSize,
    scaleY,
    showDate: input.clockShowDate,
    showSeconds,
  });

  const measuredClock = input.clockMeasuredBounds;
  const clockW =
    measuredClock && measuredClock.width > 0 ? measuredClock.width : estClock.width;
  const clockH =
    measuredClock && measuredClock.height > 0 ? measuredClock.height : estClock.height;

  const autoClockCenterXPct = isClockLeft ? 22 : 50;
  const autoClockTopPctVal = CLOCK_POSITION_TOP_PCT[effectiveClockPosition] ?? 50;

  let clockCenterX: number;
  let clockCenterY: number;
  let clockTop: number;
  let clockBottom: number;
  let clockAnchorY: 'top' | 'center';
  let clockLeftCss: string;
  let clockTopCss: string;
  let clockHasUserPos = false;

  if (uClock && Number.isFinite(uClock.x) && Number.isFinite(uClock.y)) {
    const clamped = clampCenterToViewport(
      w * (uClock.x / 100),
      h * (uClock.y / 100),
      clockW,
      clockH,
      w,
      h
    );
    clockCenterX = clamped.centerX;
    clockCenterY = clamped.centerY;
    clockTop = clockCenterY - clockH * 0.5;
    clockBottom = clockCenterY + clockH * 0.5;
    clockAnchorY = 'center';
    clockLeftCss = formatPct((clockCenterX / w) * 100);
    clockTopCss = formatPct((clockCenterY / h) * 100);
    clockHasUserPos = true;
  } else {
    clockCenterX = w * (autoClockCenterXPct / 100);
    clockAnchorY = isClockLeft ? 'top' : 'center';
    if (isClockLeft) {
      clockTop = h * 0.1;
      clockCenterY = clockTop + clockH * 0.5;
      clockBottom = clockTop + clockH;
    } else {
      clockCenterY = h * (autoClockTopPctVal / 100);
      clockTop = clockCenterY - clockH * 0.5;
      clockBottom = clockCenterY + clockH * 0.5;
    }
    clockLeftCss = formatPct(autoClockCenterXPct);
    clockTopCss = formatPct(autoClockTopPctVal);
  }

  const clock: LayoutBox = {
    centerX: clockCenterX,
    centerY: clockCenterY,
    top: clockTop,
    bottom: clockBottom,
    left: clockCenterX - clockW * 0.5,
    width: clockW,
    height: clockH,
    leftCss: clockLeftCss,
    topCss: clockTopCss,
    widthCss: `${Math.round(clockW)}px`,
    anchorY: clockAnchorY,
    hasUserPosition: clockHasUserPos,
  };

  // 2. Capsule (§5.9 item 5 & user positions)
  const playerScale = PLAYER_SCALE_MAP[input.playerSize ?? 'medium'] ?? 1;
  const baseCapsuleHeightPx = Math.round(CAPSULE_HEIGHT_PX * playerScale);
  const capsuleHeightPx =
    input.capsuleMeasuredHeightPx && input.capsuleMeasuredHeightPx > 0
      ? Math.round(input.capsuleMeasuredHeightPx)
      : baseCapsuleHeightPx;
  const restWidthPx = Math.min(760, w * 0.82);
  const expandedWidthPx = Math.min(980, w * 0.92, Math.max(0, w - 140));
  const capsuleWidthPx =
    input.capsuleMeasuredWidthPx && input.capsuleMeasuredWidthPx > 0
      ? Math.round(input.capsuleMeasuredWidthPx)
      : Math.round(Math.min(expandedWidthPx, Math.max(540, restWidthPx)));

  let capsuleCenterX = w * 0.5;
  let capsuleTop = h - CAPSULE_BOTTOM_PX - baseCapsuleHeightPx;
  let capsuleCenterY = capsuleTop + baseCapsuleHeightPx * 0.5;
  let capsuleBottomOffsetPx = CAPSULE_BOTTOM_PX;
  let capsuleHasUserPos = false;

  if (uCapsule && Number.isFinite(uCapsule.x) && Number.isFinite(uCapsule.y)) {
    const clamped = clampCenterToViewport(
      w * (uCapsule.x / 100),
      h * (uCapsule.y / 100),
      capsuleWidthPx,
      capsuleHeightPx,
      w,
      h
    );
    capsuleCenterX = clamped.centerX;
    capsuleCenterY = clamped.centerY;
    capsuleTop = capsuleCenterY - capsuleHeightPx * 0.5;
    capsuleBottomOffsetPx = Math.max(
      VIEWPORT_MARGIN_PX,
      Math.round(h - (capsuleCenterY + capsuleHeightPx * 0.5))
    );
    capsuleHasUserPos = true;
  }

  const capsule = {
    centerX: capsuleCenterX,
    centerY: capsuleCenterY,
    left: capsuleCenterX - capsuleWidthPx * 0.5,
    top: capsuleTop,
    width: capsuleWidthPx,
    height: capsuleHasUserPos ? capsuleHeightPx : baseCapsuleHeightPx,
    leftCss: formatPct((capsuleCenterX / w) * 100),
    topCss: formatPct((capsuleCenterY / h) * 100),
    bottomOffsetPx: capsuleBottomOffsetPx,
    heightPx: baseCapsuleHeightPx,
    scale: playerScale,
    restWidthPx,
    expandedWidthPx,
    hasUserPosition: capsuleHasUserPos,
  };

  // 3. Floating « Continuer l'écoute » list (§5.9 item 6 & user positions)
  const panelSizeKey: AppPanelSize = input.listSize ?? 'medium';
  const panelCfg = PANEL_SIZE_CONFIG[panelSizeKey] ?? PANEL_SIZE_CONFIG.medium;
  const listCollapsed = Boolean(input.listCollapsed);
  const autoListBottomOffsetPx = CAPSULE_BOTTOM_PX + baseCapsuleHeightPx + 24;
  const autoListWidth = Math.min(panelCfg.width, Math.max(0, Math.round(w * 0.5 - 160)));
  const autoListLeft = 28;
  const clockOverlapsLeftList =
    input.clockEnabled &&
    clock.left < autoListLeft + autoListWidth &&
    clock.left + clock.width > autoListLeft &&
    clock.top < h - autoListBottomOffsetPx;
  const autoListTop =
    isClockLeft && input.clockEnabled && (!clockHasUserPos || clockOverlapsLeftList)
      ? Math.round(clockBottom + FLOATING_LIST_CLOCK_GAP_PX)
      : clockHasUserPos && clockOverlapsLeftList && clock.top < 140
        ? Math.round(clockBottom + FLOATING_LIST_CLOCK_GAP_PX)
        : 64;
  const autoListBottom = Math.max(autoListTop, h - autoListBottomOffsetPx);
  const expandedListHeight = autoListBottom - autoListTop;
  const collapsedListHeight = Math.min(expandedListHeight, panelCfg.headerHeightPx);
  const autoListHeight = listCollapsed ? collapsedListHeight : expandedListHeight;

  let listLeft = autoListLeft;
  let listTop = autoListTop;
  let listHeight = autoListHeight;
  let listBottom = listTop + listHeight;
  let listBottomOffsetPx = listCollapsed
    ? Math.max(VIEWPORT_MARGIN_PX, Math.round(h - listBottom))
    : autoListBottomOffsetPx;
  let listAnchorY: 'top' | 'center' =
    listCollapsed || (isClockLeft && input.clockEnabled) ? 'top' : 'center';
  let listHasUserPos = false;

  if (uList && Number.isFinite(uList.x) && Number.isFinite(uList.y)) {
    const targetH = listCollapsed
      ? collapsedListHeight
      : Math.min(Math.max(120, expandedListHeight), Math.max(120, h - VIEWPORT_MARGIN_PX * 2));
    const clamped = clampCenterToViewport(
      w * (uList.x / 100),
      h * (uList.y / 100),
      autoListWidth,
      targetH,
      w,
      h
    );
    listLeft = clamped.centerX - autoListWidth * 0.5;
    listTop = clamped.centerY - targetH * 0.5;
    listHeight = targetH;
    listBottom = listTop + targetH;
    listBottomOffsetPx = Math.max(VIEWPORT_MARGIN_PX, Math.round(h - listBottom));
    listAnchorY = 'center';
    listHasUserPos = true;
  }

  const floatingList = {
    centerX: listLeft + autoListWidth * 0.5,
    centerY: listTop + listHeight * 0.5,
    top: listTop,
    bottom: listBottom,
    left: listLeft,
    width: autoListWidth,
    height: listHeight,
    leftCss: `${Math.round(listLeft)}px`,
    topCss: `${Math.round(listTop)}px`,
    widthCss: `${autoListWidth}px`,
    anchorY: listAnchorY,
    bottomOffsetPx: listBottomOffsetPx,
    hasUserPosition: listHasUserPos,
  };

  // 4. Cover cards carousel (§5.9 item 4b, Layout resolver, Lyrics with carousel & user positions)
  const isAppCoversLayout = input.surface === 'app' && input.appView === 'covers';
  const isAppLyricsLayout = input.surface === 'app' && input.appView === 'lyrics';
  const carouselPosition: AppCarouselPosition = input.carouselPosition ?? 'center';
  const coversWithLyrics =
    isAppCoversLayout && Boolean(input.lyricsEnabled) && Boolean(input.carouselLyricsEnabled);
  const carouselCenterSplit = coversWithLyrics && carouselPosition === 'center';
  const sideCardCount: 1 | 2 = carouselCenterSplit ? 1 : 2;
  const carouselWidthFactor = isAppLyricsLayout ? 1 : carouselCenterSplit ? 2.15 : 3.15;

  const carouselSizeScale = Math.min(
    1.3,
    Math.max(0.7, (input.carouselSizePct ?? 100) / 100)
  );
  const baseCardWidth = isAppLyricsLayout
    ? Math.min(260, Math.max(180, Math.round(h * 0.22)))
    : Math.min(300, Math.max(200, Math.round(h * 0.24)));

  const listShown = Boolean(input.listOpen);
  const leftAreaStart = listShown
    ? floatingList.left + floatingList.width + LIST_CAROUSEL_GAP_PX
    : VIEWPORT_MARGIN_PX;
  const leftAreaEnd = w * 0.56;
  const leftAreaWidth = Math.max(0, leftAreaEnd - leftAreaStart);

  let effectiveCarouselScale = carouselSizeScale;
  if (carouselCenterSplit && leftAreaWidth > 0) {
    const neededWidth = baseCardWidth * carouselSizeScale * carouselWidthFactor;
    if (neededWidth > leftAreaWidth) {
      effectiveCarouselScale = Math.max(
        0.7,
        Math.min(carouselSizeScale, leftAreaWidth / (baseCardWidth * carouselWidthFactor))
      );
    }
  }

  const cardWidth = Math.round(baseCardWidth * effectiveCarouselScale);
  const cardHeight = cardWidth + 50;
  const carouselWidth = isAppLyricsLayout
    ? cardWidth
    : Math.round(cardWidth * carouselWidthFactor);

  let carouselCenterX: number;
  let carouselCenterY: number;
  let carouselHasUserPos = false;

  if (uCarousel && Number.isFinite(uCarousel.x) && Number.isFinite(uCarousel.y)) {
    const clamped = clampCenterToViewport(
      w * (uCarousel.x / 100),
      h * (uCarousel.y / 100),
      carouselWidth,
      cardHeight,
      w,
      h
    );
    carouselCenterX = clamped.centerX;
    carouselCenterY = clamped.centerY;
    carouselHasUserPos = true;
  } else {
    if (isAppLyricsLayout) {
      carouselCenterX = w * 0.34;
    } else if (carouselCenterSplit) {
      carouselCenterX = leftAreaStart + leftAreaWidth * 0.5;
    } else {
      carouselCenterX = w * 0.5;
    }

    const baseCarouselCenterYPct =
      coversWithLyrics && carouselPosition === 'bottom'
        ? 62
        : (CAROUSEL_POSITION_TOP_PCT[carouselPosition] ?? 44);
    carouselCenterY = h * (baseCarouselCenterYPct / 100);

    // Never cover the clock (move down if overlapping)
    if (input.clockEnabled && !isFocusMode) {
      const carouselLeft = carouselCenterX - carouselWidth * 0.5;
      const carouselRight = carouselCenterX + carouselWidth * 0.5;
      const clockLeft = clock.left;
      const clockRight = clock.left + clock.width;
      const overlapsX = carouselLeft < clockRight && carouselRight > clockLeft;
      const overlapsY =
        carouselCenterY - cardHeight * 0.5 < clock.bottom + CAROUSEL_CLOCK_GAP_PX &&
        carouselCenterY + cardHeight * 0.5 > clock.top - CAROUSEL_CLOCK_GAP_PX;
      if (overlapsX && overlapsY) {
        carouselCenterY = clock.bottom + CAROUSEL_CLOCK_GAP_PX + cardHeight * 0.5;
      }
    }

    // Keep at least 16px above the capsule when horizontally overlapping it
    const capsuleLeft = capsule.centerX - capsule.width * 0.5;
    const capsuleRight = capsule.centerX + capsule.width * 0.5;
    const carouselLeft = carouselCenterX - carouselWidth * 0.5;
    const carouselRight = carouselCenterX + carouselWidth * 0.5;
    const overlapsCapsuleX = carouselLeft < capsuleRight && carouselRight > capsuleLeft;
    if (overlapsCapsuleX) {
      const maxCarouselBottom = capsule.top - CAROUSEL_CAPSULE_GAP_PX;
      if (
        carouselCenterY + cardHeight * 0.5 > maxCarouselBottom &&
        carouselCenterY - cardHeight * 0.5 < capsule.top + capsule.height
      ) {
        carouselCenterY = Math.max(
          cardHeight * 0.5 + VIEWPORT_MARGIN_PX,
          maxCarouselBottom - cardHeight * 0.5
        );
      }
    }
  }

  const carousel = {
    centerX: carouselCenterX,
    centerY: carouselCenterY,
    top: carouselCenterY - cardHeight * 0.5,
    bottom: carouselCenterY + cardHeight * 0.5,
    left: carouselCenterX - carouselWidth * 0.5,
    width: carouselWidth,
    height: cardHeight,
    leftCss: formatPct((carouselCenterX / w) * 100),
    topCss: formatPct((carouselCenterY / h) * 100),
    widthCss: `${carouselWidth}px`,
    anchorY: 'center' as const,
    cardWidth,
    cardHeight,
    sideCardCount,
    hasUserPosition: carouselHasUserPos,
  };

  // 5. Giant Lyrics box (§5.8, §5.9, lyrics with carousel, focus mode, cinema auto-hide & user positions)
  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);
  const LYRICS_VIEWPORT_MARGIN_PX = VIEWPORT_MARGIN_PX;

  const centerLyricsFullscreen = isFocusMode || isCinemaMode;
  const maxLyricsWidth = Math.max(0, safeW - LYRICS_VIEWPORT_MARGIN_PX * 2);

  let autoLyricsWidth: number;
  let autoLyricsCenterX: number;
  let autoLyricsCenterY: number;
  let autoLyricsMaxH = safeH * 0.46;

  if (centerLyricsFullscreen) {
    autoLyricsWidth = Math.min(maxLyricsWidth, safeW * 0.84);
    autoLyricsCenterX = safeW * 0.5;
    autoLyricsCenterY = safeH * 0.5;
  } else if (coversWithLyrics) {
    if (carouselPosition === 'top') {
      autoLyricsWidth = Math.min(maxLyricsWidth, safeW * 0.84);
      autoLyricsCenterX = safeW * 0.5;
      const bandTop = carousel.bottom + CAROUSEL_DOTS_BAND_PX + CAROUSEL_LYRICS_GAP_PX;
      const bandBottom = capsule.top - CAROUSEL_LYRICS_GAP_PX;
      const bandHeight = Math.max(0, bandBottom - bandTop);
      autoLyricsCenterY = bandTop + bandHeight * 0.5;
      autoLyricsMaxH = bandHeight > 0 ? Math.min(safeH * 0.46, bandHeight) : safeH * 0.16;
    } else if (carouselPosition === 'center') {
      const rightBoxLeft = safeW * 0.58;
      const rightBoxRight = safeW - RIGHT_LYRICS_EDGE_MARGIN_PX;
      autoLyricsWidth = Math.max(0, Math.min(maxLyricsWidth, rightBoxRight - rightBoxLeft));
      autoLyricsCenterX = rightBoxLeft + autoLyricsWidth * 0.5;
      autoLyricsCenterY = carousel.centerY;
      autoLyricsMaxH = safeH * 0.46;
    } else {
      // 'bottom': free band above the carousel
      autoLyricsWidth = Math.min(maxLyricsWidth, safeW * 0.84);
      autoLyricsCenterX = safeW * 0.5;
      const bandTop =
        input.clockEnabled && !isClockLeft
          ? clock.bottom + CAROUSEL_BOTTOM_LYRICS_GAP_PX
          : safeH * 0.08;
      const bandBottom = carousel.top - CAROUSEL_BOTTOM_LYRICS_GAP_PX;
      const bandHeight = Math.max(0, bandBottom - bandTop);
      autoLyricsCenterY = bandTop + bandHeight * 0.5;
      autoLyricsMaxH = bandHeight > 0 ? Math.min(safeH * 0.46, bandHeight) : safeH * 0.16;
    }
  } else {
    const lyricsWidthPct = isAppLyricsLayout ? 46 : 84;
    autoLyricsWidth = Math.min(maxLyricsWidth, safeW * (lyricsWidthPct / 100));
    const lyricsCenterXPct = isAppLyricsLayout ? 64 : 50;
    autoLyricsCenterX = safeW * (lyricsCenterXPct / 100);
    const baseLyricsTopPct = LYRICS_POSITION_TOP_PCT[input.lyricsPosition] ?? 50;
    autoLyricsCenterY = safeH * (baseLyricsTopPct / 100);
  }

  const lyricsWidth = autoLyricsWidth;
  const lyricsSizeKey: DesktopLyricsSize = input.lyricsSize ?? 'huge';
  const estLyricsH = safeH * (LYRICS_EST_HEIGHT_VH[lyricsSizeKey] / 100);
  const rawLyricsH =
    input.lyricsMeasuredHeightPx && input.lyricsMeasuredHeightPx > 0
      ? input.lyricsMeasuredHeightPx
      : estLyricsH;
  const maxLyricsH = Math.max(0, Math.min(safeH - LYRICS_VIEWPORT_MARGIN_PX * 2, autoLyricsMaxH));
  const lyricsH = Math.min(maxLyricsH, rawLyricsH);

  let lyricsCenterX: number;
  let lyricsCenterY: number;
  let lyricsHasUserPos = false;

  if (!centerLyricsFullscreen && uLyrics && Number.isFinite(uLyrics.x) && Number.isFinite(uLyrics.y)) {
    const clamped = clampCenterToViewport(
      safeW * (uLyrics.x / 100),
      safeH * (uLyrics.y / 100),
      lyricsWidth,
      lyricsH,
      safeW,
      safeH
    );
    lyricsCenterX = clamped.centerX;
    lyricsCenterY = clamped.centerY;
    lyricsHasUserPos = true;
  } else {
    const minCenterX = LYRICS_VIEWPORT_MARGIN_PX + lyricsWidth * 0.5;
    const maxCenterX = Math.max(minCenterX, safeW - LYRICS_VIEWPORT_MARGIN_PX - lyricsWidth * 0.5);
    lyricsCenterX = Math.min(maxCenterX, Math.max(minCenterX, autoLyricsCenterX));
    lyricsCenterY = autoLyricsCenterY;

    // Move lyrics just below clock (24px gap) if they would overlap horizontally & vertically
    // (Skip for coversWithLyrics top/bottom/center where bands are already computed relative to clock/carousel)
    if (!centerLyricsFullscreen && !coversWithLyrics && input.clockEnabled && input.lyricsEnabled) {
      const lyricsLeft = lyricsCenterX - lyricsWidth * 0.5;
      const lyricsRight = lyricsCenterX + lyricsWidth * 0.5;
      const lyricsTopTmp = lyricsCenterY - lyricsH * 0.5;
      const lyricsBottomTmp = lyricsCenterY + lyricsH * 0.5;
      const clockLeft = clock.left;
      const clockRight = clock.left + clock.width;

      const overlapsX = lyricsLeft < clockRight && lyricsRight > clockLeft;
      const overlapsY =
        lyricsTopTmp < clock.bottom + CLOCK_LYRICS_GAP_PX &&
        lyricsBottomTmp > clock.top - CLOCK_LYRICS_GAP_PX;

      if (overlapsX && overlapsY) {
        const targetTop = clock.bottom + CLOCK_LYRICS_GAP_PX;
        const maxBottom = safeH - LYRICS_VIEWPORT_MARGIN_PX;
        const shiftedCenterY = targetTop + lyricsH * 0.5;
        lyricsCenterY =
          shiftedCenterY + lyricsH * 0.5 > maxBottom
            ? Math.max(lyricsH * 0.5 + LYRICS_VIEWPORT_MARGIN_PX, maxBottom - lyricsH * 0.5)
            : shiftedCenterY;
      }
    }

    // Also avoid a user-positioned carousel/title card when lyrics are automatic
    if (!centerLyricsFullscreen && carouselHasUserPos && input.lyricsEnabled) {
      const lyricsLeft = lyricsCenterX - lyricsWidth * 0.5;
      const lyricsRight = lyricsCenterX + lyricsWidth * 0.5;
      const lyricsTopTmp = lyricsCenterY - lyricsH * 0.5;
      const lyricsBottomTmp = lyricsCenterY + lyricsH * 0.5;
      const overlapsX = lyricsLeft < carousel.left + carousel.width && lyricsRight > carousel.left;
      const overlapsY =
        lyricsTopTmp < carousel.bottom + CLOCK_LYRICS_GAP_PX &&
        lyricsBottomTmp > carousel.top - CLOCK_LYRICS_GAP_PX;
      if (overlapsX && overlapsY) {
        const belowCenter = carousel.bottom + CLOCK_LYRICS_GAP_PX + lyricsH * 0.5;
        const aboveCenter = carousel.top - CLOCK_LYRICS_GAP_PX - lyricsH * 0.5;
        if (belowCenter + lyricsH * 0.5 <= safeH - LYRICS_VIEWPORT_MARGIN_PX) {
          lyricsCenterY = belowCenter;
        } else if (aboveCenter - lyricsH * 0.5 >= LYRICS_VIEWPORT_MARGIN_PX) {
          lyricsCenterY = aboveCenter;
        }
      }
    }

    const clampedY = clampCenterToViewport(lyricsCenterX, lyricsCenterY, lyricsWidth, lyricsH, safeW, safeH);
    lyricsCenterY = clampedY.centerY;
  }

  const lyricsTop = Math.max(LYRICS_VIEWPORT_MARGIN_PX, lyricsCenterY - lyricsH * 0.5);
  const lyricsBottom = Math.min(safeH - LYRICS_VIEWPORT_MARGIN_PX, lyricsCenterY + lyricsH * 0.5);

  const lyrics: LayoutBox = {
    centerX: lyricsCenterX,
    centerY: lyricsCenterY,
    top: lyricsTop,
    bottom: lyricsBottom,
    left: Math.max(LYRICS_VIEWPORT_MARGIN_PX, lyricsCenterX - lyricsWidth * 0.5),
    width: lyricsWidth,
    height: lyricsH,
    maxHeight: autoLyricsMaxH,
    leftCss: formatPct((lyricsCenterX / safeW) * 100),
    topCss: formatPct((lyricsCenterY / safeH) * 100),
    widthCss: formatPct((lyricsWidth / safeW) * 100),
    anchorY: 'center',
    hasUserPosition: lyricsHasUserPos,
  };

  return {
    effectiveClockPosition,
    clock,
    lyrics,
    carousel,
    floatingList,
    capsule,
  };
}
