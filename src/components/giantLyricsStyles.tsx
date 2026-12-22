import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  ClockColor,
  DesktopLyricsFont,
  DesktopLyricsLayout,
  DesktopLyricsStyle,
} from '../engine/types';
import {
  getDominantColor,
  hexToRgb,
  hexWithAlpha,
  lerpRgb,
} from '../utils/color';

export const LYRICS_WORD_REVEAL_MS = 180;
export const LYRICS_EXIT_MS = 400;
export const LYRICS_TYPEWRITER_EXIT_MS = 220;
export const LYRICS_GLITCH_DURATION_MS = 120;
export const LYRICS_DEMO_LINE = 'Les lumières de la ville';

export const DESKTOP_LYRICS_STYLES: ReadonlyArray<{
  value: DesktopLyricsStyle;
  label: string;
}> = [
  { value: 'classic', label: 'Classique' },
  { value: 'fisheye', label: 'Fisheye' },
  { value: 'spread', label: 'Éventail' },
  { value: 'karaoke', label: 'Karaoké' },
  { value: 'typewriter', label: 'Machine à écrire' },
  { value: 'neon', label: 'Néon' },
  { value: 'echo', label: 'Écho' },
  { value: 'glitch', label: 'Glitch' },
  { value: 'cinema', label: 'Cinéma' },
];

export const DEFAULT_LYRICS_FONT_STACK =
  '"Segoe UI Variable Display", "Segoe UI Variable", Inter, system-ui, sans-serif';
export const GEORGIA_FALLBACK_STACK = 'Georgia, serif';

export type LyricsFontDefinition = {
  value: DesktopLyricsFont;
  label: string;
  stack: string;
  primaryFamilies: string[];
  weight: number;
  isSystem?: boolean;
};

export const DESKTOP_LYRICS_FONTS: ReadonlyArray<LyricsFontDefinition> = [
  {
    value: 'segoe',
    label: 'Segoe',
    stack: DEFAULT_LYRICS_FONT_STACK,
    primaryFamilies: ['Segoe UI Variable Display', 'Segoe UI Variable', 'Inter'],
    weight: 800,
    isSystem: true,
  },
  {
    value: 'rockwell',
    label: 'Rockwell',
    stack: '"Rockwell", "Rockwell Nova", Georgia, serif',
    primaryFamilies: ['Rockwell', 'Rockwell Nova'],
    weight: 700,
  },
  {
    value: 'bodoni',
    label: 'Bodoni',
    stack: '"Bodoni MT", "Bodoni 72", Georgia, serif',
    primaryFamilies: ['Bodoni MT', 'Bodoni 72'],
    weight: 700,
  },
  {
    value: 'baskerville',
    label: 'Baskerville',
    stack: '"Baskerville Old Face", "Libre Baskerville", Georgia, serif',
    primaryFamilies: ['Baskerville Old Face', 'Libre Baskerville'],
    weight: 400,
  },
  {
    value: 'georgia',
    label: 'Georgia',
    stack: 'Georgia, serif',
    primaryFamilies: ['Georgia'],
    weight: 700,
  },
  {
    value: 'cooper',
    label: 'Cooper',
    stack: '"Cooper Black", Georgia, serif',
    primaryFamilies: ['Cooper Black'],
    weight: 400,
  },
  {
    value: 'century',
    label: 'Century',
    stack: '"Century Schoolbook", Georgia, serif',
    primaryFamilies: ['Century Schoolbook'],
    weight: 700,
  },
  {
    value: 'bookman',
    label: 'Bookman',
    stack: '"Bookman Old Style", Georgia, serif',
    primaryFamilies: ['Bookman Old Style'],
    weight: 700,
  },
];

export function getLyricsFontDef(font: DesktopLyricsFont): LyricsFontDefinition {
  return DESKTOP_LYRICS_FONTS.find((f) => f.value === font) ?? DESKTOP_LYRICS_FONTS[1];
}

export function isLyricsFontInstalled(font: DesktopLyricsFont): boolean {
  const def = getLyricsFontDef(font);
  if (def.isSystem) return true;
  if (typeof document === 'undefined' || !document.fonts || typeof document.fonts.check !== 'function') {
    return true;
  }
  try {
    return def.primaryFamilies.some((family) =>
      document.fonts.check(`${def.weight} 24px "${family}"`)
    );
  } catch {
    return true;
  }
}

export function useInstalledLyricsFonts(): Record<DesktopLyricsFont, boolean> {
  const compute = (): Record<DesktopLyricsFont, boolean> => {
    const map = {} as Record<DesktopLyricsFont, boolean>;
    for (const def of DESKTOP_LYRICS_FONTS) {
      map[def.value] = isLyricsFontInstalled(def.value);
    }
    return map;
  };

  const [installed, setInstalled] = useState<Record<DesktopLyricsFont, boolean>>(compute);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts?.ready) return;
    let active = true;
    document.fonts.ready
      .then(() => {
        if (active) setInstalled(compute());
      })
      .catch(() => {
        // Ignore font check errors
      });
    return () => {
      active = false;
    };
  }, []);

  return installed;
}

export function resolveLyricsFontCss(
  font: DesktopLyricsFont,
  italic: boolean,
  installedMap?: Record<DesktopLyricsFont, boolean>
): { fontFamily: string; fontWeight: number; fontStyle: 'normal' | 'italic' } {
  const def = getLyricsFontDef(font);
  const installed = installedMap ? installedMap[font] : isLyricsFontInstalled(font);
  return {
    fontFamily: installed || def.isSystem ? def.stack : GEORGIA_FALLBACK_STACK,
    fontWeight: def.weight,
    fontStyle: italic ? 'italic' : 'normal',
  };
}

export const MAX_LINE_ROWS = 3;
export const MAX_STACK_ROWS = 5;
export const LYRICS_SIDE_MARGIN_FRAC = 0.06;

const STACK_ROW_TARGET_CHARS = 14;

/**
 * Splits words into short centred rows (2-3 words, <= 14 chars when possible)
 * without rebalancing leftover words onto the last row.
 */
export function splitWordsIntoRows(words: string[], maxRows = MAX_STACK_ROWS): string[][] {
  if (words.length <= 1) return words.length === 1 ? [[words[0]]] : [];
  if (words.length <= 3 && words.join(' ').length <= STACK_ROW_TARGET_CHARS) return [words];

  const rows: string[][] = [];
  let i = 0;
  while (i < words.length) {
    const remaining = words.length - i;
    if (remaining <= 2) {
      const pair = words.slice(i);
      if (pair.length === 2 && pair.join(' ').length > STACK_ROW_TARGET_CHARS) {
        rows.push([pair[0]]);
        rows.push([pair[1]]);
      } else {
        rows.push(pair);
      }
      break;
    }
    if (remaining === 3) {
      const w0 = words[i];
      const w1 = words[i + 1];
      const w2 = words[i + 2];
      const lenAll = `${w0} ${w1} ${w2}`.length;
      if (lenAll <= STACK_ROW_TARGET_CHARS) {
        rows.push([w0, w1, w2]);
      } else if (`${w0} ${w1}`.length <= STACK_ROW_TARGET_CHARS) {
        rows.push([w0, w1]);
        rows.push([w2]);
      } else if (`${w1} ${w2}`.length <= STACK_ROW_TARGET_CHARS) {
        rows.push([w0]);
        rows.push([w1, w2]);
      } else {
        rows.push([w0]);
        rows.push([w1]);
        rows.push([w2]);
      }
      break;
    }
    // remaining >= 4
    const len3 = words.slice(i, i + 3).join(' ').length;
    if (len3 <= STACK_ROW_TARGET_CHARS && remaining >= 5) {
      rows.push(words.slice(i, i + 3));
      i += 3;
      continue;
    }
    const len2 = `${words[i]} ${words[i + 1]}`.length;
    if (len2 <= STACK_ROW_TARGET_CHARS) {
      rows.push(words.slice(i, i + 2));
      i += 2;
      continue;
    }
    rows.push([words[i]]);
    i += 1;
  }

  // Never dump leftover words onto the last row; callers check rows.length > maxRows
  // and split the lyric into two halves when needed.
  void maxRows;
  return rows.filter((row) => row.length > 0);
}

export interface BuiltLyricRows {
  rows: string[][];
  maxRows: number;
  exceedsMaxRows: boolean;
}

/**
 * Single shared row builder used by BOTH the hidden fit-measurement copy and
 * LyricLineRenderer so measured and displayed rows are guaranteed identical.
 */
export function buildLyricRows(words: string[], layout: DesktopLyricsLayout): BuiltLyricRows {
  if (layout === 'stack') {
    const rows = splitWordsIntoRows(words, MAX_STACK_ROWS);
    return {
      rows,
      maxRows: MAX_STACK_ROWS,
      exceedsMaxRows: rows.length > MAX_STACK_ROWS,
    };
  }
  return {
    rows: words.length > 0 ? [words] : [],
    maxRows: MAX_LINE_ROWS,
    exceedsMaxRows: false,
  };
}

export function findAccentWordIndex(words: string[]): number {
  let bestIdx = -1;
  let bestLen = 0;
  for (let i = 0; i < words.length; i++) {
    const stripped = words[i].replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    const len = stripped.length > 0 ? stripped.length : words[i].length;
    if (len >= bestLen) {
      bestLen = len;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export type ActiveLyricSlot = {
  index: number;
  text: string;
  words: string[];
  startMs: number;
  durationMs: number;
  key: number;
  exitSpreadOffsets?: number[];
  fitScale?: number;
  overflowsAtMin?: boolean;
};

export type ArtworkGradient = {
  top: string;
  bottom: string;
  glow: string;
};

export type LyricStyleRefs = {
  wordRefs: (HTMLSpanElement | null)[];
  echo1Refs: (HTMLSpanElement | null)[];
  echo2Refs: (HTMLSpanElement | null)[];
  charRefs: (HTMLSpanElement | null)[];
  caretRef: HTMLSpanElement | null;
  lineContainerRef: HTMLDivElement | null;
  glitchRedRef: HTMLDivElement | null;
  glitchCyanRef: HTMLDivElement | null;
  cinemaLineRef: HTMLDivElement | null;
  neonTextRef: HTMLDivElement | null;
  fisheyeScales: number[];
  spreadCenterDx: number[];
  spreadMeasuredKey: number;
  lineEnterAt: number;
  lastLineKey: number;
  lastOnsetCounter: number;
  onsetPulse: number;
  glitchUntil: number;
  glitchTick: number;
};

export function createLyricStyleRefs(): LyricStyleRefs {
  return {
    wordRefs: [],
    echo1Refs: [],
    echo2Refs: [],
    charRefs: [],
    caretRef: null,
    lineContainerRef: null,
    glitchRedRef: null,
    glitchCyanRef: null,
    cinemaLineRef: null,
    neonTextRef: null,
    fisheyeScales: [],
    spreadCenterDx: [],
    spreadMeasuredKey: -1,
    lineEnterAt: 0,
    lastLineKey: -1,
    lastOnsetCounter: 0,
    onsetPulse: 0,
    glitchUntil: 0,
    glitchTick: 0,
  };
}

export function resetLyricStyleWordRefs(refs: LyricStyleRefs): void {
  refs.wordRefs = [];
  refs.echo1Refs = [];
  refs.echo2Refs = [];
  refs.charRefs = [];
  refs.fisheyeScales = [];
  refs.spreadCenterDx = [];
  refs.spreadMeasuredKey = -1;
}

export function measureSpreadExitOffsets(refs: LyricStyleRefs, wordCount: number): number[] {
  const container = refs.lineContainerRef;
  if (!container || wordCount <= 0) return [];
  const centerX = container.offsetWidth / 2;
  const offsets: number[] = [];
  for (let i = 0; i < wordCount; i++) {
    const el = refs.wordRefs[i];
    if (!el) {
      offsets.push((i - (wordCount - 1) / 2) * 28);
      continue;
    }
    const wordCenterX = el.offsetLeft + el.offsetWidth / 2;
    const dxFromCenter = wordCenterX - centerX;
    const sign = dxFromCenter === 0 ? (i - (wordCount - 1) / 2 >= 0 ? 1 : -1) : Math.sign(dxFromCenter);
    offsets.push(dxFromCenter * 0.28 + sign * 26);
  }
  return offsets;
}

function rgbToCss(c: { r: number; g: number; b: number }): string {
  return `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export const CinemaLetterboxBars: React.FC<{
  visible: boolean;
  zIndexClass?: string;
  positionClass?: string;
}> = ({ visible, zIndexClass = 'z-20', positionClass = 'absolute' }) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none ${positionClass} inset-0 ${zIndexClass}`}
      style={{
        opacity: visible ? 1 : 0,
        transition: 'opacity 600ms ease-out',
      }}
    >
      <div className="absolute inset-x-0 top-0 h-[8%] bg-black" />
      <div className="absolute inset-x-0 bottom-0 h-[8%] bg-black" />
    </div>
  );
};

function computeNeonFlicker(elapsedMs: number): number {
  if (elapsedMs < 0) return 0;
  if (elapsedMs >= 420) return 1;
  if (elapsedMs >= 55 && elapsedMs <= 105) return 0.42;
  if (elapsedMs >= 165 && elapsedMs <= 215) return 0.56;
  return 1;
}

function updateClassicFrame(
  refs: LyricStyleRefs,
  slot: ActiveLyricSlot,
  posMs: number,
  isArtworkColor: boolean
): void {
  const wordStepMs = (slot.durationMs * 0.85) / slot.words.length;
  for (let i = 0; i < slot.words.length; i++) {
    const el = refs.wordRefs[i];
    if (!el) continue;

    const wordStart = slot.startMs + i * wordStepMs;
    const elapsed = posMs - (wordStart - 150);
    const rawP = Math.min(1, Math.max(0, elapsed / LYRICS_WORD_REVEAL_MS));
    const ease = 1 - Math.pow(1 - rawP, 3);
    const isBeingSung = posMs >= wordStart && posMs < wordStart + wordStepMs;

    const translateY = (1 - ease) * 12;
    el.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0)`;

    const settledOpacity = isBeingSung ? 1 : 0.92;
    el.style.opacity = (ease * settledOpacity).toFixed(3);
    if (isArtworkColor) {
      el.style.filter = isBeingSung ? 'brightness(1.22)' : 'brightness(1)';
    } else {
      el.style.filter = isBeingSung ? 'brightness(1.08)' : 'brightness(1)';
    }
  }
}

function updateFisheyeFrame(
  refs: LyricStyleRefs,
  slot: ActiveLyricSlot,
  posMs: number,
  dt: number,
  isArtworkColor: boolean
): void {
  const count = slot.words.length;
  const wordStepMs = (slot.durationMs * 0.85) / count;

  let activeIdx = -1;
  for (let i = 0; i < count; i++) {
    const wordStart = slot.startMs + i * wordStepMs;
    if (posMs >= wordStart - 150) {
      activeIdx = i;
    }
  }

  const blend = 1 - Math.exp(-dt * 15);
  for (let i = 0; i < count; i++) {
    const el = refs.wordRefs[i];
    if (!el) continue;

    const wordStart = slot.startMs + i * wordStepMs;
    const elapsed = posMs - (wordStart - 150);
    const rawP = Math.min(1, Math.max(0, elapsed / LYRICS_WORD_REVEAL_MS));
    const ease = 1 - Math.pow(1 - rawP, 3);

    const dist = activeIdx >= 0 ? Math.abs(i - activeIdx) : 99;
    const targetScale = dist === 0 ? 1.35 : dist === 1 ? 1.12 : 0.9;
    const prevScale = refs.fisheyeScales[i] ?? 0.9;
    const nextScale = prevScale + (targetScale - prevScale) * blend;
    refs.fisheyeScales[i] = nextScale;

    el.style.transform = `scale(${nextScale.toFixed(3)})`;
    const targetOpacity = dist === 0 ? 1 : dist === 1 ? 0.92 : 0.72;
    el.style.opacity = Math.max(0, Math.min(1, (0.28 + 0.72 * ease) * targetOpacity)).toFixed(3);
    if (isArtworkColor) {
      el.style.filter = dist === 0 ? 'brightness(1.22)' : 'brightness(1)';
    } else {
      el.style.filter = dist === 0 ? 'brightness(1.08)' : 'brightness(1)';
    }
  }
}

function updateSpreadFrame(
  refs: LyricStyleRefs,
  slot: ActiveLyricSlot,
  posMs: number,
  isArtworkColor: boolean
): void {
  const count = slot.words.length;
  const wordStepMs = (slot.durationMs * 0.85) / count;
  const container = refs.lineContainerRef;

  if (container && refs.spreadMeasuredKey !== slot.key && refs.wordRefs[0]) {
    const centerX = container.offsetWidth / 2;
    const dxs: number[] = [];
    for (let i = 0; i < count; i++) {
      const el = refs.wordRefs[i];
      if (!el) {
        dxs.push(0);
        continue;
      }
      dxs.push(centerX - (el.offsetLeft + el.offsetWidth / 2));
    }
    refs.spreadCenterDx = dxs;
    refs.spreadMeasuredKey = slot.key;
  }

  for (let i = 0; i < count; i++) {
    const el = refs.wordRefs[i];
    if (!el) continue;

    const spreadElapsed = posMs - (slot.startMs - 150) - i * 40;
    const rawP = Math.min(1, Math.max(0, spreadElapsed / 300));
    const ease = 1 - Math.pow(1 - rawP, 3);
    const dx = (1 - ease) * (refs.spreadCenterDx[i] ?? 0);

    const wordStart = slot.startMs + i * wordStepMs;
    const isBeingSung = posMs >= wordStart && posMs < wordStart + wordStepMs;

    el.style.transform = `translate3d(${dx.toFixed(2)}px, 0, 0)`;
    el.style.opacity = (ease * (isBeingSung ? 1 : 0.9)).toFixed(3);
    el.style.filter = isBeingSung
      ? isArtworkColor
        ? 'brightness(1.2)'
        : 'brightness(1.08)'
      : 'brightness(1)';
  }
}

function updateKaraokeFrame(
  refs: LyricStyleRefs,
  slot: ActiveLyricSlot,
  posMs: number,
  fillColor: string,
  accentIndex: number,
  accentFillColor: string
): void {
  const count = slot.words.length;
  const wordStepMs = (slot.durationMs * 0.85) / count;
  const sweepDuration = Math.max(LYRICS_WORD_REVEAL_MS, wordStepMs * 0.92);

  for (let i = 0; i < count; i++) {
    const el = refs.wordRefs[i];
    if (!el) continue;

    const wordStart = slot.startMs + i * wordStepMs;
    const rawP = Math.min(1, Math.max(0, (posMs - (wordStart - 150)) / sweepDuration));
    const pct = (rawP * 100).toFixed(1);
    const wordFill = i === accentIndex ? accentFillColor : fillColor;
    el.style.backgroundImage = `linear-gradient(90deg, ${wordFill} ${pct}%, rgba(255, 255, 255, 0.35) ${pct}%)`;
    el.style.opacity = '1';
    el.style.transform = 'translate3d(0, 0, 0)';
  }
}

function updateTypewriterFrame(
  refs: LyricStyleRefs,
  slot: ActiveLyricSlot,
  posMs: number
): void {
  const count = slot.words.length;
  const wordStepMs = (slot.durationMs * 0.85) / count;

  let charCursor = 0;
  let lastVisibleEl: HTMLSpanElement | null = null;
  let firstEl: HTMLSpanElement | null = null;

  for (let wi = 0; wi < count; wi++) {
    const chars = Array.from(slot.words[wi]);
    const wordStart = slot.startMs + wi * wordStepMs;
    const wordRevealSpan = Math.max(120, Math.min(wordStepMs * 0.85, 360));
    const charStep = wordRevealSpan / Math.max(1, chars.length);

    for (let ci = 0; ci < chars.length; ci++) {
      const el = refs.charRefs[charCursor];
      if (el) {
        if (!firstEl) firstEl = el;
        const charStart = wordStart - 150 + ci * charStep;
        const visible = posMs >= charStart;
        el.style.opacity = visible ? '1' : '0';
        if (visible) {
          lastVisibleEl = el;
        }
      }
      charCursor += 1;
    }
  }

  const caret = refs.caretRef;
  if (caret) {
    const anchor = lastVisibleEl ?? firstEl;
    if (anchor) {
      const x = lastVisibleEl ? anchor.offsetLeft + anchor.offsetWidth + 2 : anchor.offsetLeft - 2;
      const y = anchor.offsetTop + anchor.offsetHeight * 0.1;
      const h = Math.max(10, anchor.offsetHeight * 0.78);
      caret.style.opacity = '1';
      caret.style.height = `${h.toFixed(1)}px`;
      caret.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    } else {
      caret.style.opacity = '0';
    }
  }
}

function updateNeonFrame(
  refs: LyricStyleRefs,
  slot: ActiveLyricSlot,
  posMs: number,
  now: number,
  bass: number,
  dominantColor: string
): void {
  const flicker = computeNeonFlicker(now - refs.lineEnterAt);
  const r1 = 8 + bass * 8;
  const r2 = 22 + bass * 20;
  const r3 = 48 + bass * 38;
  const a1 = Math.min(1, 0.72 + bass * 0.28);
  const a2 = Math.min(1, 0.56 + bass * 0.34);
  const a3 = Math.min(1, 0.34 + bass * 0.34);
  const shadow = `0 0 ${r1.toFixed(1)}px ${hexWithAlpha(dominantColor, a1)}, 0 0 ${r2.toFixed(1)}px ${hexWithAlpha(dominantColor, a2)}, 0 0 ${r3.toFixed(1)}px ${hexWithAlpha(dominantColor, a3)}`;

  const wordStepMs = (slot.durationMs * 0.85) / slot.words.length;
  for (let i = 0; i < slot.words.length; i++) {
    const el = refs.wordRefs[i];
    if (!el) continue;
    const wordStart = slot.startMs + i * wordStepMs;
    const rawP = Math.min(1, Math.max(0, (posMs - (wordStart - 150)) / LYRICS_WORD_REVEAL_MS));
    const ease = 1 - Math.pow(1 - rawP, 3);
    const isBeingSung = posMs >= wordStart && posMs < wordStart + wordStepMs;

    el.style.transform = `translate3d(0, ${((1 - ease) * 8).toFixed(2)}px, 0)`;
    el.style.opacity = (ease * flicker * (isBeingSung ? 1 : 0.94)).toFixed(3);
    el.style.textShadow = shadow;
  }
}

function updateEchoFrame(
  refs: LyricStyleRefs,
  slot: ActiveLyricSlot,
  posMs: number,
  pulse: number,
  isArtworkColor: boolean
): void {
  const wordStepMs = (slot.durationMs * 0.85) / slot.words.length;
  const echo1Offset = 0.06 + pulse * 0.09;
  const echo2Offset = 0.12 + pulse * 0.2;
  const echo1Alpha = Math.min(0.65, 0.35 + pulse * 0.22);
  const echo2Alpha = Math.min(0.45, 0.15 + pulse * 0.16);

  for (let i = 0; i < slot.words.length; i++) {
    const el = refs.wordRefs[i];
    const e1 = refs.echo1Refs[i];
    const e2 = refs.echo2Refs[i];
    if (!el) continue;

    const wordStart = slot.startMs + i * wordStepMs;
    const elapsed = posMs - (wordStart - 150);
    const rawP = Math.min(1, Math.max(0, elapsed / LYRICS_WORD_REVEAL_MS));
    const ease = 1 - Math.pow(1 - rawP, 3);
    const isBeingSung = posMs >= wordStart && posMs < wordStart + wordStepMs;
    const translateY = (1 - ease) * 10;

    el.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0)`;
    el.style.opacity = (ease * (isBeingSung ? 1 : 0.94)).toFixed(3);
    el.style.filter = isBeingSung
      ? isArtworkColor
        ? 'brightness(1.2)'
        : 'brightness(1.08)'
      : 'brightness(1)';

    if (e1) {
      e1.style.transform = `translate3d(0, calc(${translateY.toFixed(2)}px + ${echo1Offset.toFixed(3)}em), 0)`;
      e1.style.opacity = (ease * echo1Alpha).toFixed(3);
    }
    if (e2) {
      e2.style.transform = `translate3d(0, calc(${translateY.toFixed(2)}px + ${echo2Offset.toFixed(3)}em), 0)`;
      e2.style.opacity = (ease * echo2Alpha).toFixed(3);
    }
  }
}

function updateGlitchFrame(
  refs: LyricStyleRefs,
  slot: ActiveLyricSlot,
  posMs: number,
  now: number
): void {
  const wordStepMs = (slot.durationMs * 0.85) / slot.words.length;
  for (let i = 0; i < slot.words.length; i++) {
    const el = refs.wordRefs[i];
    if (!el) continue;
    const wordStart = slot.startMs + i * wordStepMs;
    const rawP = Math.min(1, Math.max(0, (posMs - (wordStart - 150)) / LYRICS_WORD_REVEAL_MS));
    const ease = 1 - Math.pow(1 - rawP, 3);
    el.style.opacity = (ease * 0.98).toFixed(3);
    el.style.transform = `translate3d(0, ${((1 - ease) * 6).toFixed(2)}px, 0)`;
  }

  const red = refs.glitchRedRef;
  const cyan = refs.glitchCyanRef;
  const container = refs.lineContainerRef;
  const active = now < refs.glitchUntil;

  if (active) {
    refs.glitchTick += 1;
    const t = refs.glitchTick;
    const shift = 2.4 + (t % 3) * 0.8;
    const dir = t % 2 === 0 ? 1 : -1;
    const sliceA = (t * 23) % 58;
    const sliceB = Math.max(0, 72 - sliceA);
    const sliceC = (t * 37) % 55;
    const sliceD = Math.max(0, 74 - sliceC);
    const mainJitter = ((t % 5) - 2) * 0.7;

    if (container) {
      container.style.transform = `translate3d(${mainJitter.toFixed(1)}px, 0, 0)`;
    }
    if (red) {
      red.style.opacity = '0.82';
      red.style.transform = `translate3d(${(-shift * dir).toFixed(1)}px, ${(dir * 0.8).toFixed(1)}px, 0)`;
      red.style.clipPath = `inset(${sliceA}% 0 ${sliceB}% 0)`;
    }
    if (cyan) {
      cyan.style.opacity = '0.82';
      cyan.style.transform = `translate3d(${(shift * dir).toFixed(1)}px, ${(-dir * 0.8).toFixed(1)}px, 0)`;
      cyan.style.clipPath = `inset(${sliceC}% 0 ${sliceD}% 0)`;
    }
  } else {
    if (container) {
      container.style.transform = 'translate3d(0, 0, 0)';
    }
    if (red) {
      red.style.opacity = '0';
      red.style.clipPath = 'none';
      red.style.transform = 'translate3d(0, 0, 0)';
    }
    if (cyan) {
      cyan.style.opacity = '0';
      cyan.style.clipPath = 'none';
      cyan.style.transform = 'translate3d(0, 0, 0)';
    }
  }
}

function updateCinemaFrame(
  refs: LyricStyleRefs,
  slot: ActiveLyricSlot,
  posMs: number,
  now: number
): void {
  const el = refs.cinemaLineRef;
  if (!el) return;
  const enterP = Math.min(1, Math.max(0, (now - refs.lineEnterAt) / 380));
  const enterEase = 1 - Math.pow(1 - enterP, 3);
  const zoomP = Math.min(1, Math.max(0, (posMs - slot.startMs) / Math.max(1200, slot.durationMs)));
  const scale = 1 + zoomP * 0.03;

  el.style.opacity = enterEase.toFixed(3);
  el.style.transform = `scale(${scale.toFixed(4)})`;
}

export function updateLyricStyleFrame(params: {
  refs: LyricStyleRefs;
  slot: ActiveLyricSlot;
  style: DesktopLyricsStyle;
  posMs: number;
  now: number;
  dt: number;
  bass: number;
  onsetCounter: number;
  isSilent: boolean;
  isArtworkColor: boolean;
  dominantColor: string;
  accentWords?: boolean;
}): void {
  const {
    refs,
    slot,
    style,
    posMs,
    now,
    dt,
    bass,
    onsetCounter,
    isSilent,
    isArtworkColor,
    dominantColor,
    accentWords = false,
  } = params;

  if (refs.lastLineKey !== slot.key) {
    refs.lastLineKey = slot.key;
    refs.lineEnterAt = now;
    if (style === 'glitch') {
      refs.glitchUntil = now + LYRICS_GLITCH_DURATION_MS;
    }
  }

  if (onsetCounter !== refs.lastOnsetCounter) {
    refs.lastOnsetCounter = onsetCounter;
    if (!isSilent) {
      refs.onsetPulse = 1;
      if (style === 'glitch') {
        refs.glitchUntil = now + LYRICS_GLITCH_DURATION_MS;
      }
    }
  } else {
    refs.onsetPulse *= Math.exp(-dt * 7.5);
    if (refs.onsetPulse < 0.005) refs.onsetPulse = 0;
  }

  if (slot.words.length === 0) return;

  switch (style) {
    case 'classic':
      updateClassicFrame(refs, slot, posMs, isArtworkColor);
      break;
    case 'fisheye':
      updateFisheyeFrame(refs, slot, posMs, dt, isArtworkColor);
      break;
    case 'spread':
      updateSpreadFrame(refs, slot, posMs, isArtworkColor);
      break;
    case 'karaoke': {
      const accentIdx = accentWords ? findAccentWordIndex(slot.words) : -1;
      const baseFill = isArtworkColor ? dominantColor : '#ffffff';
      const accentFill = isArtworkColor ? '#ffffff' : dominantColor;
      updateKaraokeFrame(refs, slot, posMs, baseFill, accentIdx, accentFill);
      break;
    }
    case 'typewriter':
      updateTypewriterFrame(refs, slot, posMs);
      break;
    case 'neon':
      updateNeonFrame(refs, slot, posMs, now, bass, dominantColor);
      break;
    case 'echo':
      updateEchoFrame(refs, slot, posMs, refs.onsetPulse, isArtworkColor);
      break;
    case 'glitch':
      updateGlitchFrame(refs, slot, posMs, now);
      break;
    case 'cinema':
      updateCinemaFrame(refs, slot, posMs, now);
      break;
  }
}

export interface LyricLineRenderProps {
  slot: ActiveLyricSlot;
  style: DesktopLyricsStyle;
  isArtwork: boolean;
  artGradient: ArtworkGradient;
  dominantColor: string;
  baseFontSize: string;
  uppercase: boolean;
  font?: DesktopLyricsFont;
  italic?: boolean;
  layout?: DesktopLyricsLayout;
  accentWords?: boolean;
  installedFonts?: Record<DesktopLyricsFont, boolean>;
  refs?: LyricStyleRefs;
  isExiting?: boolean;
  fitScale?: number;
  overflowsAtMin?: boolean;
}

export function getLyricWordBoxStyle(
  isStack: boolean,
  style: DesktopLyricsStyle = 'classic'
): Pick<React.CSSProperties, 'padding' | 'margin' | 'paddingInline' | 'marginInline'> {
  const padding = isStack ? '0.04em 0.03em 0.16em' : '0.06em 0.03em 0.2em';
  const margin = isStack ? '-0.04em -0.03em -0.16em' : '-0.06em -0.03em -0.2em';
  if (style === 'fisheye') {
    return {
      padding,
      margin,
      paddingInline: '0.09em',
      marginInline: '0.02em',
    };
  }
  return { padding, margin };
}

export function buildContainerTextStyle(
  style: DesktopLyricsStyle,
  baseFontSize: string,
  uppercase: boolean,
  isArtwork: boolean,
  font: DesktopLyricsFont,
  italic: boolean,
  layout: DesktopLyricsLayout,
  installedFonts?: Record<DesktopLyricsFont, boolean>,
  fitScale = 1
): React.CSSProperties {
  const safeScale = Math.min(1, Math.max(0.4, fitScale));
  const isStack = layout === 'stack';
  const fontCss = resolveLyricsFontCss(font, italic, installedFonts);

  if (style === 'cinema') {
    return {
      fontFamily: fontCss.fontFamily,
      fontStyle: fontCss.fontStyle,
      fontSize: `calc((${baseFontSize}) * ${(0.6 * safeScale).toFixed(4)})`,
      fontWeight: 600,
      letterSpacing: '0.01em',
      lineHeight: isStack ? 1.05 : 1.24,
      textAlign: 'center',
      textTransform: uppercase ? 'uppercase' : 'none',
      color: 'rgba(255, 255, 255, 0.96)',
      textShadow: '0 2px 18px rgba(0, 0, 0, 0.85), 0 1px 3px rgba(0, 0, 0, 0.9)',
      display: 'block',
      overflow: 'visible',
      overflowWrap: 'normal',
      wordBreak: 'normal',
      padding: isStack ? '0.04em 0.04em 0.16em' : '0.06em 0.04em 0.2em',
      margin: isStack ? '-0.04em -0.04em -0.16em' : '-0.06em -0.04em -0.2em',
    };
  }

  return {
    fontFamily: fontCss.fontFamily,
    fontStyle: fontCss.fontStyle,
    fontWeight: fontCss.fontWeight,
    fontSize: safeScale < 0.999 ? `calc((${baseFontSize}) * ${safeScale.toFixed(4)})` : baseFontSize,
    letterSpacing: style === 'typewriter' ? '0.04em' : '-0.01em',
    lineHeight: isStack ? 1.05 : 1.18,
    textAlign: 'center',
    textTransform: uppercase ? 'uppercase' : 'none',
    display: 'block',
    overflow: 'visible',
    overflowWrap: 'normal',
    wordBreak: 'normal',
    padding:
      style === 'fisheye'
        ? '0.2em 0.16em 0.28em'
        : isStack
          ? '0.04em 0.04em 0.16em'
          : '0.06em 0.04em 0.2em',
    margin:
      style === 'fisheye'
        ? '-0.2em -0.16em -0.28em'
        : isStack
          ? '-0.04em -0.04em -0.16em'
          : '-0.06em -0.04em -0.2em',
    filter:
      isArtwork && style !== 'neon' && style !== 'karaoke'
        ? 'drop-shadow(0 4px 40px rgba(0, 0, 0, 0.45))'
        : undefined,
  };
}

function getWordColorStyle(
  i: number,
  count: number,
  isArtwork: boolean,
  startRgb: { r: number; g: number; b: number },
  endRgb: { r: number; g: number; b: number },
  isAccent = false,
  dominantColor = '#7FD3FF',
  isStack = false
): React.CSSProperties {
  const { padding: pad, margin: marg } = getLyricWordBoxStyle(isStack);

  if (isAccent) {
    return {
      color: isArtwork ? 'rgba(255, 255, 255, 0.98)' : dominantColor,
      fontSize: '1.08em',
      textShadow: isArtwork
        ? '0 4px 40px rgba(0, 0, 0, 0.45)'
        : `0 4px 40px rgba(0, 0, 0, 0.45), 0 0 24px ${hexWithAlpha(dominantColor, 0.35)}`,
      padding: pad,
      margin: marg,
    };
  }

  if (!isArtwork) {
    return {
      color: 'rgba(255, 255, 255, 0.95)',
      textShadow: '0 4px 40px rgba(0, 0, 0, 0.45)',
      padding: pad,
      margin: marg,
    };
  }
  const t0 = count > 1 ? i / count : 0;
  const t1 = count > 1 ? (i + 1) / count : 1;
  const c0 = rgbToCss(lerpRgb(startRgb, endRgb, t0));
  const c1 = rgbToCss(lerpRgb(startRgb, endRgb, t1));
  return {
    backgroundImage: `linear-gradient(90deg, ${c0} 0%, ${c1} 100%)`,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    color: 'transparent',
    padding: pad,
    margin: marg,
  };
}

function buildIndexedRows(words: string[], layout: DesktopLyricsLayout): number[][] {
  const { rows } = buildLyricRows(words, layout);
  const indexed: number[][] = [];
  let cursor = 0;
  for (const row of rows) {
    const indices: number[] = [];
    for (let k = 0; k < row.length; k++) {
      indices.push(cursor++);
    }
    indexed.push(indices);
  }
  return indexed;
}

export const LyricLineRenderer: React.FC<LyricLineRenderProps> = ({
  slot,
  style,
  isArtwork,
  artGradient,
  dominantColor,
  baseFontSize,
  uppercase,
  font = 'rockwell',
  italic = false,
  layout = 'stack',
  accentWords = true,
  installedFonts,
  refs,
  isExiting = false,
  fitScale,
  overflowsAtMin,
}) => {
  const startRgb = hexToRgb(artGradient.top);
  const endRgb = hexToRgb(artGradient.bottom);
  const count = slot.words.length;
  const isStack = layout === 'stack';
  const accentIdx = accentWords ? findAccentWordIndex(slot.words) : -1;
  const indexedRows = buildIndexedRows(slot.words, layout);
  const resolvedScale = fitScale ?? slot.fitScale ?? 1;
  const containerTextStyle = buildContainerTextStyle(
    style,
    baseFontSize,
    uppercase,
    isArtwork,
    font,
    italic,
    layout,
    installedFonts,
    resolvedScale
  );
  const interactive = Boolean(refs) && !isExiting;

  const renderRows = (
    renderWord: (wordIndex: number) => React.ReactNode,
    isGhost = false
  ) => {
    const rowLineHeight = isStack ? 1.05 : style === 'cinema' ? 1.24 : 1.18;
    return indexedRows.map((rowIndices, rIdx) => (
      <div
        key={`${slot.key}-${isGhost ? 'ghost-' : ''}row-${rIdx}`}
        {...(isGhost ? { 'data-lyric-ghost': 'true' } : { 'data-lyric-row': 'true' })}
        className={isStack ? 'block whitespace-nowrap text-center' : 'block text-center'}
        style={{ lineHeight: rowLineHeight, overflow: 'visible' }}
      >
        {rowIndices.map((wordIndex, k) => (
          <React.Fragment key={`${slot.key}-rw-${wordIndex}`}>
            {renderWord(wordIndex)}
            {k < rowIndices.length - 1 ? ' ' : null}
          </React.Fragment>
        ))}
      </div>
    ));
  };

  if (style === 'cinema') {
    return (
      <div
        ref={interactive ? (el) => { if (refs) refs.cinemaLineRef = el; } : undefined}
        className="w-full will-change-transform"
        style={{
          ...containerTextStyle,
          opacity: interactive ? 0 : 1,
          transformOrigin: 'center center',
        }}
      >
        {renderRows((i) => {
          const isAccent = i === accentIdx;
          if (!isAccent) {
            return <span>{slot.words[i]}</span>;
          }
          return (
            <span
              style={{
                fontSize: '1.08em',
                color: isArtwork ? 'rgba(255, 255, 255, 0.98)' : dominantColor,
              }}
            >
              {slot.words[i]}
            </span>
          );
        })}
      </div>
    );
  }

  if (style === 'typewriter') {
    let charIdx = 0;
    return (
      <div
        ref={interactive ? (el) => { if (refs) refs.lineContainerRef = el; } : undefined}
        className="relative w-full"
      >
        <div style={containerTextStyle}>
          {renderRows((wi) => {
            const word = slot.words[wi];
            const chars = Array.from(word);
            const isAccent = wi === accentIdx;
            const wordColor = getWordColorStyle(
              wi,
              count,
              isArtwork,
              startRgb,
              endRgb,
              isAccent,
              dominantColor,
              isStack
            );
            return (
              <span className="inline-block whitespace-nowrap">
                {chars.map((ch, ci) => {
                  const idx = charIdx++;
                  return (
                    <span
                      key={`${slot.key}-tc-${wi}-${ci}`}
                      ref={
                        interactive
                          ? (el) => {
                              if (refs) refs.charRefs[idx] = el;
                            }
                          : undefined
                      }
                      className="inline-block"
                      style={{
                        ...wordColor,
                        opacity: interactive ? 0 : 1,
                      }}
                    >
                      {ch}
                    </span>
                  );
                })}
              </span>
            );
          })}
        </div>
        {interactive && (
          <span
            ref={(el) => {
              if (refs) refs.caretRef = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 w-[2px] rounded-full will-change-transform"
            style={{
              backgroundColor: isArtwork ? dominantColor : 'rgba(255,255,255,0.92)',
              opacity: 0,
              animation: 'lazyice-typewriter-blink 820ms steps(2, start) infinite',
            }}
          />
        )}
      </div>
    );
  }

  if (style === 'karaoke') {
    const baseFill = isArtwork ? dominantColor : '#ffffff';
    const accentFill = isArtwork ? '#ffffff' : dominantColor;
    const pad = isStack ? '0.04em 0.03em 0.16em' : '0.06em 0.03em 0.2em';
    const marg = isStack ? '-0.04em -0.03em -0.16em' : '-0.06em -0.03em -0.2em';
    return (
      <div style={containerTextStyle}>
        {renderRows((i) => {
          const isAccent = i === accentIdx;
          const fill = isAccent ? accentFill : baseFill;
          return (
            <span
              ref={
                interactive
                  ? (el) => {
                      if (refs) refs.wordRefs[i] = el;
                    }
                  : undefined
              }
              className="inline-block"
              style={{
                fontSize: isAccent ? '1.08em' : undefined,
                backgroundImage: isExiting
                  ? `linear-gradient(90deg, ${fill} 100%, rgba(255,255,255,0.35) 100%)`
                  : `linear-gradient(90deg, ${fill} 0%, rgba(255,255,255,0.35) 0%)`,
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
                padding: pad,
                margin: marg,
                filter: 'drop-shadow(0 4px 28px rgba(0, 0, 0, 0.42))',
              }}
            >
              {slot.words[i]}
            </span>
          );
        })}
      </div>
    );
  }

  if (style === 'neon') {
    const baseShadow = `0 0 8px ${hexWithAlpha(dominantColor, 0.72)}, 0 0 22px ${hexWithAlpha(dominantColor, 0.56)}, 0 0 48px ${hexWithAlpha(dominantColor, 0.34)}`;
    const pad = isStack ? '0.04em 0.03em 0.16em' : '0.06em 0.03em 0.2em';
    const marg = isStack ? '-0.04em -0.03em -0.16em' : '-0.06em -0.03em -0.2em';
    return (
      <div
        ref={interactive ? (el) => { if (refs) refs.neonTextRef = el; } : undefined}
        style={containerTextStyle}
      >
        {renderRows((i) => {
          const isAccent = i === accentIdx;
          return (
            <span
              ref={
                interactive
                  ? (el) => {
                      if (refs) refs.wordRefs[i] = el;
                    }
                  : undefined
              }
              className="inline-block will-change-transform"
              style={{
                color: isAccent
                  ? isArtwork
                    ? 'rgba(255, 255, 255, 1)'
                    : dominantColor
                  : 'rgba(255, 255, 255, 0.96)',
                fontSize: isAccent ? '1.08em' : undefined,
                textShadow: baseShadow,
                padding: pad,
                margin: marg,
                opacity: interactive ? 0 : 1,
                transform: interactive ? 'translate3d(0, 8px, 0)' : 'translate3d(0, 0, 0)',
              }}
            >
              {slot.words[i]}
            </span>
          );
        })}
      </div>
    );
  }

  if (style === 'echo') {
    return (
      <div style={containerTextStyle}>
        {renderRows((i) => {
          const word = slot.words[i];
          const isAccent = i === accentIdx;
          const colorStyle = getWordColorStyle(
            i,
            count,
            isArtwork,
            startRgb,
            endRgb,
            isAccent,
            dominantColor,
            isStack
          );
          return (
            <span className="relative inline-block">
              {!isExiting && (
                <>
                  <span
                    ref={
                      interactive
                        ? (el) => {
                            if (refs) refs.echo2Refs[i] = el;
                          }
                        : undefined
                    }
                    aria-hidden="true"
                    data-lyric-ghost="true"
                    className="pointer-events-none absolute inset-0 inline-block will-change-transform"
                    style={{
                      ...colorStyle,
                      opacity: 0,
                      transform: 'translate3d(0, 0.12em, 0)',
                    }}
                  >
                    {word}
                  </span>
                  <span
                    ref={
                      interactive
                        ? (el) => {
                            if (refs) refs.echo1Refs[i] = el;
                          }
                        : undefined
                    }
                    aria-hidden="true"
                    data-lyric-ghost="true"
                    className="pointer-events-none absolute inset-0 inline-block will-change-transform"
                    style={{
                      ...colorStyle,
                      opacity: 0,
                      transform: 'translate3d(0, 0.06em, 0)',
                    }}
                  >
                    {word}
                  </span>
                </>
              )}
              <span
                ref={
                  interactive
                    ? (el) => {
                        if (refs) refs.wordRefs[i] = el;
                      }
                    : undefined
                }
                className="relative inline-block will-change-transform"
                style={{
                  ...colorStyle,
                  opacity: interactive ? 0 : 1,
                  transform: interactive ? 'translate3d(0, 10px, 0)' : 'translate3d(0, 0, 0)',
                }}
              >
                {word}
              </span>
            </span>
          );
        })}
      </div>
    );
  }

  if (style === 'glitch') {
    const glitchCopyStyle: React.CSSProperties = {
      ...containerTextStyle,
      filter: undefined,
      textShadow: undefined,
      mixBlendMode: 'screen',
      opacity: 0,
    };
    const renderGhostText = () =>
      renderRows(
        (i) => (
          <span style={i === accentIdx ? { fontSize: '1.08em' } : undefined}>
            {slot.words[i]}
          </span>
        ),
        true
      );

    return (
      <div className="relative w-full">
        {interactive && (
          <>
            <div
              ref={(el) => {
                if (refs) refs.glitchRedRef = el;
              }}
              aria-hidden="true"
              data-lyric-ghost="true"
              className="pointer-events-none absolute inset-0 will-change-transform"
              style={{ ...glitchCopyStyle, color: 'rgba(255, 48, 88, 0.92)' }}
            >
              {renderGhostText()}
            </div>
            <div
              ref={(el) => {
                if (refs) refs.glitchCyanRef = el;
              }}
              aria-hidden="true"
              data-lyric-ghost="true"
              className="pointer-events-none absolute inset-0 will-change-transform"
              style={{ ...glitchCopyStyle, color: 'rgba(0, 240, 255, 0.92)' }}
            >
              {renderGhostText()}
            </div>
          </>
        )}
        <div
          ref={interactive ? (el) => { if (refs) refs.lineContainerRef = el; } : undefined}
          className="relative will-change-transform"
          style={containerTextStyle}
        >
          {renderRows((i) => {
            const isAccent = i === accentIdx;
            const colorStyle = getWordColorStyle(
              i,
              count,
              isArtwork,
              startRgb,
              endRgb,
              isAccent,
              dominantColor,
              isStack
            );
            return (
              <span
                ref={
                  interactive
                    ? (el) => {
                        if (refs) refs.wordRefs[i] = el;
                      }
                    : undefined
                }
                className="inline-block will-change-transform"
                style={{
                  ...colorStyle,
                  opacity: interactive ? 0 : 1,
                  transform: interactive ? 'translate3d(0, 6px, 0)' : 'translate3d(0, 0, 0)',
                }}
              >
                {slot.words[i]}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  if (style === 'spread') {
    return (
      <div
        ref={interactive ? (el) => { if (refs) refs.lineContainerRef = el; } : undefined}
        className="relative w-full"
        style={containerTextStyle}
      >
        {renderRows((i) => {
          const isAccent = i === accentIdx;
          const colorStyle = getWordColorStyle(
            i,
            count,
            isArtwork,
            startRgb,
            endRgb,
            isAccent,
            dominantColor,
            isStack
          );
          const exitDx = slot.exitSpreadOffsets?.[i] ?? (i - (count - 1) / 2) * 28;
          return (
            <span
              ref={
                interactive
                  ? (el) => {
                      if (refs) refs.wordRefs[i] = el;
                    }
                  : undefined
              }
              className="inline-block will-change-transform"
              style={
                isExiting
                  ? ({
                      ...colorStyle,
                      '--spread-dx': `${exitDx.toFixed(1)}px`,
                      animation: 'lazyice-spread-word-out 400ms ease-out forwards',
                    } as React.CSSProperties)
                  : {
                      ...colorStyle,
                      opacity: interactive ? 0 : 1,
                      transform: 'translate3d(0, 0, 0)',
                    }
              }
            >
              {slot.words[i]}
            </span>
          );
        })}
      </div>
    );
  }

  // 'classic' and 'fisheye'
  const isFisheye = style === 'fisheye';
  const wordBoxStyle = getLyricWordBoxStyle(isStack, style);
  return (
    <div style={containerTextStyle}>
      {renderRows((i) => {
        const isAccent = i === accentIdx;
        const colorStyle = getWordColorStyle(
          i,
          count,
          isArtwork,
          startRgb,
          endRgb,
          isAccent,
          dominantColor,
          isStack
        );
        return (
          <span
            ref={
              interactive
                ? (el) => {
                    if (refs) refs.wordRefs[i] = el;
                  }
                : undefined
            }
            className="inline-block will-change-transform"
            style={{
              ...colorStyle,
              ...wordBoxStyle,
              transformOrigin: isFisheye ? 'center center' : undefined,
              opacity: interactive ? (isFisheye ? 0.25 : 0) : 1,
              transform: interactive
                ? isFisheye
                  ? 'scale(0.9)'
                  : 'translate3d(0, 12px, 0)'
                : 'translate3d(0, 0, 0)',
            }}
          >
            {slot.words[i]}
          </span>
        );
      })}
    </div>
  );
};

export const GIANT_LYRICS_KEYFRAMES_CSS = `
  @keyframes lazyice-giant-lyric-out {
    0% {
      opacity: 1;
      transform: translateY(-50%) scale(1);
    }
    100% {
      opacity: 0;
      transform: translateY(-50%) scale(0.96);
    }
  }
  @keyframes lazyice-giant-lyric-fade-out {
    0% {
      opacity: 1;
      transform: translateY(-50%);
    }
    100% {
      opacity: 0;
      transform: translateY(-50%);
    }
  }
  @keyframes lazyice-spread-word-out {
    0% {
      opacity: 1;
      transform: translate3d(0, 0, 0);
    }
    100% {
      opacity: 0;
      transform: translate3d(var(--spread-dx, 0px), 0, 0);
    }
  }
  @keyframes lazyice-typewriter-blink {
    0%, 49% { opacity: 1; }
    50%, 100% { opacity: 0; }
  }
  @keyframes lazyice-title-card-in {
    0% {
      opacity: 0;
      transform: translate3d(0, 14px, 0) scale(0.985);
    }
    100% {
      opacity: 1;
      transform: translate3d(0, 0, 0) scale(1);
    }
  }
  @keyframes lazyice-title-card-out {
    0% {
      opacity: 1;
      transform: translate3d(0, 0, 0) scale(1);
    }
    100% {
      opacity: 0;
      transform: translate3d(0, -10px, 0) scale(0.98);
    }
  }
`;

export interface LyricsStylePreviewProps {
  style: DesktopLyricsStyle;
  text: string;
  color: ClockColor;
  uppercase: boolean;
  font?: DesktopLyricsFont;
  italic?: boolean;
  layout?: DesktopLyricsLayout;
  accentWords?: boolean;
  palette: string[];
  artGradient: ArtworkGradient;
}

export const LyricsStylePreview: React.FC<LyricsStylePreviewProps> = ({
  style,
  text,
  color,
  uppercase,
  font = 'rockwell',
  italic = false,
  layout = 'stack',
  accentWords = true,
  palette,
  artGradient,
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const installedFonts = useInstalledLyricsFonts();
  const effectiveStyle: DesktopLyricsStyle = reducedMotion ? 'classic' : style;
  const refsRef = useRef<LyricStyleRefs>(createLyricStyleRefs());

  const cleanText = text.trim() || LYRICS_DEMO_LINE;
  const words = useMemo(() => cleanText.split(/\s+/).filter(Boolean).slice(0, 7), [cleanText]);
  const slot: ActiveLyricSlot = useMemo(
    () => ({
      index: 0,
      text: words.join(' '),
      words,
      startMs: 150,
      durationMs: 2400,
      key:
        words.join('|').length * 1000 +
        DESKTOP_LYRICS_STYLES.findIndex((s) => s.value === effectiveStyle) * 10 +
        (layout === 'stack' ? 1 : 0),
    }),
    [words, effectiveStyle, layout]
  );

  const dominantColor = getDominantColor(palette);
  const isArtwork = color === 'artwork';

  useEffect(() => {
    resetLyricStyleWordRefs(refsRef.current);
    refsRef.current.lastLineKey = -1;
    refsRef.current.onsetPulse = 0;
    refsRef.current.glitchUntil = 0;
  }, [slot.key, effectiveStyle, layout, font, italic, accentWords]);

  useEffect(() => {
    const loopDurationMs = 3400;
    const cycleStart = performance.now();
    let lastNow = cycleStart;
    let lastBeatIdx = -1;
    let lastLoopIdx = 0;
    let rafId = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const totalElapsed = now - cycleStart;
      const loopIdx = Math.floor(totalElapsed / loopDurationMs);
      const localMs = totalElapsed % loopDurationMs;

      if (loopIdx !== lastLoopIdx) {
        lastLoopIdx = loopIdx;
        refsRef.current.lastLineKey = -1;
      }

      const beatIdx = Math.floor(totalElapsed / 900);
      const simulatedBass = Math.pow(Math.max(0, Math.sin((localMs / 900) * Math.PI)), 2) * 0.72;
      if (beatIdx !== lastBeatIdx) {
        lastBeatIdx = beatIdx;
      }

      updateLyricStyleFrame({
        refs: refsRef.current,
        slot,
        style: effectiveStyle,
        posMs: localMs,
        now,
        dt,
        bass: simulatedBass,
        onsetCounter: beatIdx,
        isSilent: false,
        isArtworkColor: isArtwork,
        dominantColor,
        accentWords,
      });
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [slot, effectiveStyle, isArtwork, dominantColor, accentWords]);

  return (
    <div
      aria-hidden="true"
      className="relative flex h-[86px] w-full items-center justify-center overflow-hidden rounded-[12px] border border-white/10 bg-[#050608] px-4 py-2 text-center"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 65% 65% at 50% 50%, ${hexWithAlpha(dominantColor, 0.16)} 0%, transparent 72%)`,
        }}
      />
      <CinemaLetterboxBars visible={effectiveStyle === 'cinema'} zIndexClass="z-10" />
      <div className="relative z-[5] w-full">
        <LyricLineRenderer
          key={`${slot.key}-${font}-${italic ? 'i' : 'n'}-${accentWords ? 'a' : 'p'}`}
          slot={slot}
          style={effectiveStyle}
          isArtwork={isArtwork}
          artGradient={artGradient}
          dominantColor={dominantColor}
          baseFontSize={layout === 'stack' ? (words.length > 5 ? '14px' : '15.5px') : words.length > 5 ? '14px' : '16.5px'}
          uppercase={uppercase}
          font={font}
          italic={italic}
          layout={layout}
          accentWords={accentWords}
          installedFonts={installedFonts}
          refs={refsRef.current}
        />
      </div>
      <style>{GIANT_LYRICS_KEYFRAMES_CSS}</style>
    </div>
  );
};
