import React, { useEffect, useRef } from 'react';
import { useEngine } from '../engine/EngineProvider';
import type { HaloPlacement, HaloStyle } from '../engine/types';
import { ICE_BLUE_FALLBACK, type RGB, hexToRgb, lerpRgb, rgbaStr } from '../utils/color';

const ROTATION_PERIOD_MS = 40000;
const PALETTE_FADE_MS = 1200;
const SILENCE_THRESHOLD_MS = 100;
const MAX_PARTICLES = 150;
const MAX_EDGE_DOTS = 160;

interface EdgeDot {
  t: number; // 0..1 along the lit edge or corner arc
  depthFrac: number; // 0..1 inward offset ratio
  speed: number; // edge fraction per second
  dir: 1 | -1;
  swayPhase: number;
  swayFreq: number;
  size: number;
  colorIndex: number;
  twinklePhase: number;
  twinkleSpeed: number;
  seed: number;
  cornerIndex: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  colorIndex: number;
  rotation: number;
  rotSpeed: number;
  swayPhase: number;
  swayAmp: number;
  swayFreq: number;
  prevX: number;
  prevY: number;
  seed: number;
  sparkle: boolean;
}

interface LavaBlob {
  baseT: number;
  speed: number;
  amp: number;
  phase: number;
  sizeFactor: number;
  colorIndex: number;
  cornerIndex: number;
}

interface SnakeConfig {
  offset: number;
  speedMul: number;
  wavePhase: number;
  colorIndex: number;
  lengthFrac: number;
  dir: 1 | -1;
}

const SNAKES: SnakeConfig[] = [
  { offset: 0.0, speedMul: 1.0, wavePhase: 0.0, colorIndex: 0, lengthFrac: 0.14, dir: 1 },
  { offset: 0.27, speedMul: 0.88, wavePhase: 1.8, colorIndex: 1, lengthFrac: 0.12, dir: -1 },
  { offset: 0.54, speedMul: 1.12, wavePhase: 3.5, colorIndex: 3, lengthFrac: 0.13, dir: 1 },
  { offset: 0.81, speedMul: 0.94, wavePhase: 5.1, colorIndex: 5, lengthFrac: 0.11, dir: -1 },
];

const LAVA_BLOBS: LavaBlob[] = [
  { baseT: 0.04, speed: 0.21, amp: 0.06, phase: 0.2, sizeFactor: 1.15, colorIndex: 0, cornerIndex: 0 },
  { baseT: 0.14, speed: 0.17, amp: 0.05, phase: 1.5, sizeFactor: 0.92, colorIndex: 1, cornerIndex: 1 },
  { baseT: 0.25, speed: 0.24, amp: 0.065, phase: 2.9, sizeFactor: 1.25, colorIndex: 2, cornerIndex: 2 },
  { baseT: 0.36, speed: 0.19, amp: 0.055, phase: 4.1, sizeFactor: 0.98, colorIndex: 3, cornerIndex: 3 },
  { baseT: 0.47, speed: 0.22, amp: 0.07, phase: 0.9, sizeFactor: 1.18, colorIndex: 0, cornerIndex: 0 },
  { baseT: 0.58, speed: 0.16, amp: 0.05, phase: 2.3, sizeFactor: 1.05, colorIndex: 5, cornerIndex: 1 },
  { baseT: 0.69, speed: 0.25, amp: 0.06, phase: 3.7, sizeFactor: 1.2, colorIndex: 2, cornerIndex: 2 },
  { baseT: 0.79, speed: 0.18, amp: 0.055, phase: 5.0, sizeFactor: 0.95, colorIndex: 1, cornerIndex: 3 },
  { baseT: 0.88, speed: 0.23, amp: 0.06, phase: 1.1, sizeFactor: 1.12, colorIndex: 3, cornerIndex: 0 },
  { baseT: 0.95, speed: 0.2, amp: 0.045, phase: 4.6, sizeFactor: 1.0, colorIndex: 5, cornerIndex: 2 },
];

function padPalette(colors: string[]): RGB[] {
  const safe = colors.length > 0 ? colors : [ICE_BLUE_FALLBACK];
  const dominant = hexToRgb(safe[0]);
  const c1 = hexToRgb(safe[1] ?? safe[0]);
  const c2 = hexToRgb(safe[2] ?? safe[0]);
  const c3 = hexToRgb(safe[3] ?? safe[1] ?? safe[0]);
  // Dominant color is most present around the perimeter (slots 0, 2, 4)
  return [dominant, c1, dominant, c2, dominant, c3];
}

function mixWithWhite(c: RGB, amount: number): RGB {
  const t = Math.min(1, Math.max(0, amount));
  return {
    r: Math.round(c.r + (255 - c.r) * t),
    g: Math.round(c.g + (255 - c.g) * t),
    b: Math.round(c.b + (255 - c.b) * t),
  };
}

function pointOnPerimeter(tNorm: number, w: number, h: number): { x: number; y: number; nx: number; ny: number } {
  const t = ((tNorm % 1) + 1) % 1;
  const perimeter = 2 * (w + h);
  const d = t * perimeter;
  if (d < w) {
    return { x: d, y: 0, nx: 0, ny: 1 };
  }
  if (d < w + h) {
    return { x: w, y: d - w, nx: -1, ny: 0 };
  }
  if (d < 2 * w + h) {
    return { x: w - (d - w - h), y: h, nx: 0, ny: -1 };
  }
  return { x: 0, y: h - (d - 2 * w - h), nx: 1, ny: 0 };
}

function pointOnCornerArc(
  cornerIndex: number,
  u: number,
  w: number,
  h: number
): { x: number; y: number; nx: number; ny: number } {
  const clamped = Math.min(1, Math.max(0, u));
  const segX = w * 0.25;
  const segY = h * 0.25;
  const total = segX + segY;
  const d = clamped * total;

  // 0: TL, 1: TR, 2: BR, 3: BL
  if (cornerIndex === 0) {
    if (d < segY) return { x: 0, y: segY - d, nx: 1, ny: 0 };
    return { x: d - segY, y: 0, nx: 0, ny: 1 };
  }
  if (cornerIndex === 1) {
    if (d < segX) return { x: w - segX + d, y: 0, nx: 0, ny: 1 };
    return { x: w, y: d - segX, nx: -1, ny: 0 };
  }
  if (cornerIndex === 2) {
    if (d < segY) return { x: w, y: h - segY + d, nx: -1, ny: 0 };
    return { x: w - (d - segY), y: h, nx: 0, ny: -1 };
  }
  if (d < segX) return { x: segX - d, y: h, nx: 0, ny: -1 };
  return { x: 0, y: h - (d - segX), nx: 1, ny: 0 };
}

function drawHeartPath(ctx: CanvasRenderingContext2D, size: number): void {
  const s = size;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.32);
  ctx.bezierCurveTo(-s * 0.55, -s * 0.1, -s * 0.98, -s * 0.58, -s * 0.48, -s * 0.86);
  ctx.bezierCurveTo(-s * 0.18, -s * 1.02, 0, -s * 0.72, 0, -s * 0.52);
  ctx.bezierCurveTo(0, -s * 0.72, s * 0.18, -s * 1.02, s * 0.48, -s * 0.86);
  ctx.bezierCurveTo(s * 0.98, -s * 0.58, s * 0.55, -s * 0.1, 0, s * 0.32);
  ctx.closePath();
}

function drawSnowflakePath(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    ctx.moveTo(0, 0);
    ctx.lineTo(ca * r, sa * r);
    // Tiny crystalline side ticks
    const bx = ca * r * 0.6;
    const by = sa * r * 0.6;
    const leftAng = ang + 0.65;
    const rightAng = ang - 0.65;
    const tick = r * 0.28;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(leftAng) * tick, by + Math.sin(leftAng) * tick);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(rightAng) * tick, by + Math.sin(rightAng) * tick);
  }
}

function pushParticleCapped(particles: Particle[], p: Particle, limit: number = MAX_PARTICLES): void {
  while (particles.length >= limit) {
    particles.shift();
  }
  particles.push(p);
}

function buildPlacementMask(
  maskCanvas: HTMLCanvasElement,
  placement: HaloPlacement,
  cssWidth: number,
  cssHeight: number,
  dpr: number
): void {
  const mctx = maskCanvas.getContext('2d');
  if (!mctx) return;

  maskCanvas.width = Math.max(1, Math.floor(cssWidth * dpr));
  maskCanvas.height = Math.max(1, Math.floor(cssHeight * dpr));

  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
  mctx.scale(dpr, dpr);

  if (placement === 'bottom') {
    const band = cssHeight * 0.56;
    const g = mctx.createLinearGradient(0, cssHeight, 0, cssHeight - band);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.32, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.68, 'rgba(255,255,255,0.36)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    mctx.fillStyle = g;
    mctx.fillRect(0, cssHeight - band, cssWidth, band);
    return;
  }

  if (placement === 'top') {
    const band = cssHeight * 0.56;
    const g = mctx.createLinearGradient(0, 0, 0, band);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.32, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.68, 'rgba(255,255,255,0.36)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    mctx.fillStyle = g;
    mctx.fillRect(0, 0, cssWidth, band);
    return;
  }

  if (placement === 'corners') {
    // ~25% of each edge from each corner, feathered gently to ~34%
    const rx = Math.max(24, cssWidth * 0.34);
    const ry = Math.max(24, cssHeight * 0.34);
    const corners: [number, number][] = [
      [0, 0],
      [cssWidth, 0],
      [cssWidth, cssHeight],
      [0, cssHeight],
    ];
    mctx.globalCompositeOperation = 'lighter';
    for (const [cx, cy] of corners) {
      mctx.save();
      mctx.translate(cx, cy);
      mctx.scale(rx, ry);
      const g = mctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.75, 'rgba(255,255,255,0.32)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      mctx.fillStyle = g;
      mctx.beginPath();
      mctx.arc(0, 0, 1, 0, Math.PI * 2);
      mctx.fill();
      mctx.restore();
    }
    mctx.globalCompositeOperation = 'source-over';
  }
}

export interface HaloProps {
  embedded?: boolean;
  /** Used only by the compact live preview in Settings so the selected style stays visible even if halo is off or paused. */
  alwaysVisible?: boolean;
  /** Used by #/app for a wide, diffuse inward glow (8%–18% of the shorter window side) with no hard edge line. */
  innerAppMode?: boolean;
}

export const Halo: React.FC<HaloProps> = ({
  embedded = false,
  alwaysVisible = false,
  innerAppMode = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { palette, playing, track, settings, beatRef } = useEngine();

  // Keep reactive props in refs for single rAF loop (0 React re-renders per frame)
  const settingsRef = useRef(settings.halo);
  settingsRef.current = settings.halo;

  const activePlaybackRef = useRef(false);
  activePlaybackRef.current = Boolean(track && playing);

  const alwaysVisibleRef = useRef(alwaysVisible);
  alwaysVisibleRef.current = alwaysVisible;

  const innerAppModeRef = useRef(innerAppMode);
  innerAppModeRef.current = innerAppMode;

  const onBatteryRef = useRef(false);

  useEffect(() => {
    let active = true;
    const bridge = typeof window !== 'undefined' ? window.lazyIce : undefined;

    if (bridge?.getPower) {
      bridge
        .getPower()
        .then((power) => {
          if (active && power && typeof power.onBattery === 'boolean') {
            onBatteryRef.current = power.onBattery;
          }
        })
        .catch(() => {
          // Ignore bridge errors and remain on normal mode
        });
    }

    const unsubscribe = bridge?.onPowerChange?.((power) => {
      if (active && power && typeof power.onBattery === 'boolean') {
        onBatteryRef.current = power.onBattery;
      }
    });

    return () => {
      active = false;
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  const paletteAnimRef = useRef<{
    from: RGB[];
    to: RGB[];
    current: RGB[];
    startTime: number;
  }>({
    from: padPalette(palette),
    to: padPalette(palette),
    current: padPalette(palette),
    startTime: 0,
  });

  useEffect(() => {
    const anim = paletteAnimRef.current;
    anim.from = anim.current.map((c) => ({ ...c }));
    anim.to = padPalette(palette);
    anim.startTime = performance.now();
  }, [palette]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Reusable offscreen canvases for soft placement masking ('bottom', 'top', 'corners')
    let workCanvas: HTMLCanvasElement | null = null;
    let workCtx: CanvasRenderingContext2D | null = null;
    let maskCanvas: HTMLCanvasElement | null = null;
    let cachedMaskKey = '';

    const getTargetDpr = () => {
      const hs = settingsRef.current;
      const light = Boolean(hs.optimized || (hs.batterySaver && onBatteryRef.current));
      return light ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    };

    let cssWidth = container.clientWidth || window.innerWidth;
    let cssHeight = container.clientHeight || window.innerHeight;
    let dpr = getTargetDpr();

    const resize = () => {
      cssWidth = container.clientWidth || window.innerWidth;
      cssHeight = container.clientHeight || window.innerHeight;
      dpr = getTargetDpr();
      canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
      canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
      if (workCanvas) {
        workCanvas.width = canvas.width;
        workCanvas.height = canvas.height;
      }
      cachedMaskKey = '';
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastFrameTime = performance.now();

    // Smooth animation state
    let masterAlpha =
      alwaysVisibleRef.current || (activePlaybackRef.current && settingsRef.current.enabled) ? 1 : 0;
    let smoothedBass = 0;
    let smoothedEnergy = 0;
    let swellValue = 0;
    let sparkleBoost = 0;
    let lastSeenOnset = beatRef.current.onsetCounter;

    // Shared effect state (reset when switching style)
    let activeStyle: HaloStyle = settingsRef.current.style ?? 'classic';
    let activePlacement: HaloPlacement = settingsRef.current.placement ?? 'all';
    let currentMaxParticles = MAX_PARTICLES;
    let currentLightMode = false;
    let currentGlowScale = 1;
    let currentGlowNorm = 0.5;
    let currentTrailScale = 1;
    let currentTailNorm = 0.5;
    let currentSwellDecayRate = 4.5;
    let particles: Particle[] = [];
    const edgeDots: EdgeDot[] = [];
    let snakePhase = 0;
    let lavaTime = 0;
    let fireTime = 0;
    let heartSpawnAcc = 0;
    let snowSpawnAcc = 0;
    let fireSpawnAcc = 0;
    let swirlImpulse = 0;
    let swirlDir = 1;
    let lastFireworkTime = 0;
    let seedCounter = 1;

    const rand = () => Math.random();

    const drawSoftEdgeAura = (
      target: CanvasRenderingContext2D,
      dominant: RGB,
      placement: HaloPlacement,
      band: number,
      edgeAlpha: number,
      w: number,
      h: number,
      secondary?: RGB
    ) => {
      const isDiffuseApp = innerAppModeRef.current;
      const scaledBand = band * currentGlowScale;

      const drawEdge = (
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        rx: number,
        ry: number,
        rw: number,
        rh: number
      ) => {
        if (isDiffuseApp) {
          // Layer 1: wide multi-stop linear wash fading gently inward with no hard edge
          const g = target.createLinearGradient(x0, y0, x1, y1);
          g.addColorStop(0, rgbaStr(dominant, edgeAlpha * 0.9));
          g.addColorStop(0.22, rgbaStr(dominant, edgeAlpha * 0.56));
          g.addColorStop(0.5, rgbaStr(secondary ?? dominant, edgeAlpha * 0.24));
          g.addColorStop(0.78, rgbaStr(secondary ?? dominant, edgeAlpha * 0.07));
          g.addColorStop(1, rgbaStr(secondary ?? dominant, 0));
          target.fillStyle = g;
          target.fillRect(rx, ry, rw, rh);
          return;
        }
        const g = target.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, rgbaStr(dominant, edgeAlpha));
        g.addColorStop(0.28, rgbaStr(dominant, edgeAlpha * 0.52));
        g.addColorStop(0.62, rgbaStr(dominant, edgeAlpha * 0.16));
        g.addColorStop(1, rgbaStr(dominant, 0));
        target.fillStyle = g;
        target.fillRect(rx, ry, rw, rh);
      };

      const prevOp = target.globalCompositeOperation;
      if (isDiffuseApp) {
        target.globalCompositeOperation = 'screen';
      }

      if (placement === 'bottom') {
        drawEdge(0, h, 0, h - scaledBand, 0, h - scaledBand, w, scaledBand);
      } else if (placement === 'top') {
        drawEdge(0, 0, 0, scaledBand, 0, 0, w, scaledBand);
      } else {
        drawEdge(0, 0, 0, scaledBand, 0, 0, w, scaledBand);
        drawEdge(0, h, 0, h - scaledBand, 0, h - scaledBand, w, scaledBand);
        drawEdge(0, 0, scaledBand, 0, 0, 0, scaledBand, h);
        drawEdge(w, 0, w - scaledBand, 0, w - scaledBand, 0, scaledBand, h);
      }

      // Layer 2 (app diffuse mode): soft corner radial washes stacked over the linear wash
      if (isDiffuseApp) {
        const cornerRadius = scaledBand * 1.45;
        const cornerAlpha = edgeAlpha * 0.42;
        const col = secondary ?? dominant;
        const corners: [number, number][] =
          placement === 'bottom'
            ? [
                [0, h],
                [w, h],
              ]
            : placement === 'top'
              ? [
                  [0, 0],
                  [w, 0],
                ]
              : [
                  [0, 0],
                  [w, 0],
                  [w, h],
                  [0, h],
                ];
        for (const [cx, cy] of corners) {
          const rg = target.createRadialGradient(cx, cy, 0, cx, cy, cornerRadius);
          rg.addColorStop(0, rgbaStr(col, cornerAlpha));
          rg.addColorStop(0.35, rgbaStr(col, cornerAlpha * 0.48));
          rg.addColorStop(0.7, rgbaStr(col, cornerAlpha * 0.14));
          rg.addColorStop(1, rgbaStr(col, 0));
          target.fillStyle = rg;
          target.beginPath();
          target.arc(cx, cy, cornerRadius, 0, Math.PI * 2);
          target.fill();
        }
        target.globalCompositeOperation = prevOp;
      }
    };

    const drawClassic = (
      target: CanvasRenderingContext2D,
      now: number,
      colors: RGB[],
      finalAlpha: number,
      dynamicThickness: number,
      w: number,
      h: number
    ) => {
      const dominant = colors[0];
      const secondary = colors[1] ?? dominant;
      const isDiffuseApp = innerAppModeRef.current;

      if (isDiffuseApp) {
        // Wide, diffuse two-layer glow fading inward over 8%–18% of the shorter window side (no hard edge)
        const diffuseBand = dynamicThickness * currentGlowScale;
        const edgeBaseAlpha = finalAlpha * 0.34;
        target.globalCompositeOperation = 'screen';

        const drawDiffuseEdge = (
          x0: number,
          y0: number,
          x1: number,
          y1: number,
          rx: number,
          ry: number,
          rw: number,
          rh: number
        ) => {
          const g = target.createLinearGradient(x0, y0, x1, y1);
          g.addColorStop(0, rgbaStr(dominant, edgeBaseAlpha));
          g.addColorStop(0.24, rgbaStr(dominant, edgeBaseAlpha * 0.6));
          g.addColorStop(0.52, rgbaStr(secondary, edgeBaseAlpha * 0.25));
          g.addColorStop(0.8, rgbaStr(secondary, edgeBaseAlpha * 0.07));
          g.addColorStop(1, rgbaStr(secondary, 0));
          target.fillStyle = g;
          target.fillRect(rx, ry, rw, rh);
        };

        drawDiffuseEdge(0, 0, 0, diffuseBand, 0, 0, w, diffuseBand); // Top
        drawDiffuseEdge(0, h, 0, h - diffuseBand, 0, h - diffuseBand, w, diffuseBand); // Bottom
        drawDiffuseEdge(0, 0, diffuseBand, 0, 0, 0, diffuseBand, h); // Left
        drawDiffuseEdge(w, 0, w - diffuseBand, 0, w - diffuseBand, 0, diffuseBand, h); // Right

        // Second stacked soft radial layer orbiting smoothly around the perimeter
        const perimeter = 2 * (w + h);
        const basePhase = (now % ROTATION_PERIOD_MS) / ROTATION_PERIOD_MS;
        const nodeCount = colors.length;
        for (let i = 0; i < nodeCount; i++) {
          const t = (basePhase + i / nodeCount) % 1;
          const d = t * perimeter;
          let px = 0;
          let py = 0;
          if (d < w) {
            px = d;
            py = 0;
          } else if (d < w + h) {
            px = w;
            py = d - w;
          } else if (d < 2 * w + h) {
            px = w - (d - w - h);
            py = h;
          } else {
            px = 0;
            py = h - (d - 2 * w - h);
          }

          const isDominantSlot = i % 2 === 0;
          const radius = diffuseBand * (isDominantSlot ? 2.15 : 1.85);
          const nodeAlpha = finalAlpha * (isDominantSlot ? 0.34 : 0.26);
          const col = colors[i];

          const radGrad = target.createRadialGradient(px, py, 0, px, py, radius);
          radGrad.addColorStop(0, rgbaStr(col, nodeAlpha));
          radGrad.addColorStop(0.32, rgbaStr(col, nodeAlpha * 0.56));
          radGrad.addColorStop(0.65, rgbaStr(col, nodeAlpha * 0.18));
          radGrad.addColorStop(0.88, rgbaStr(col, nodeAlpha * 0.04));
          radGrad.addColorStop(1, rgbaStr(col, 0));

          target.fillStyle = radGrad;
          target.beginPath();
          target.arc(px, py, radius, 0, Math.PI * 2);
          target.fill();
        }
        return;
      }

      // 1. Subtle continuous edge aura along all 4 edges (no hard edges, exponential falloff)
      const edgeBaseAlpha = finalAlpha * 0.34;
      const drawEdgeGradient = (
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        rx: number,
        ry: number,
        rw: number,
        rh: number
      ) => {
        const g = target.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, rgbaStr(dominant, edgeBaseAlpha));
        g.addColorStop(0.28, rgbaStr(dominant, edgeBaseAlpha * 0.52));
        g.addColorStop(0.62, rgbaStr(dominant, edgeBaseAlpha * 0.16));
        g.addColorStop(1, rgbaStr(dominant, 0));
        target.fillStyle = g;
        target.fillRect(rx, ry, rw, rh);
      };

      const band = dynamicThickness * 1.35 * currentGlowScale;
      drawEdgeGradient(0, 0, 0, band, 0, 0, w, band); // Top
      drawEdgeGradient(0, h, 0, h - band, 0, h - band, w, band); // Bottom
      drawEdgeGradient(0, 0, band, 0, 0, 0, band, h); // Left
      drawEdgeGradient(w, 0, w - band, 0, w - band, 0, band, h); // Right

      // 2. Orbiting luminous color nodes around the perimeter (~40s per full turn)
      target.globalCompositeOperation = 'screen';
      const perimeter = 2 * (w + h);
      const basePhase = (now % ROTATION_PERIOD_MS) / ROTATION_PERIOD_MS;
      const nodeCount = colors.length;
      const longSide = Math.max(w, h);

      for (let i = 0; i < nodeCount; i++) {
        const t = (basePhase + i / nodeCount) % 1;
        const d = t * perimeter;

        let px = 0;
        let py = 0;
        if (d < w) {
          px = d;
          py = 0;
        } else if (d < w + h) {
          px = w;
          py = d - w;
        } else if (d < 2 * w + h) {
          px = w - (d - w - h);
          py = h;
        } else {
          px = 0;
          py = h - (d - 2 * w - h);
        }

        // Elliptical stretch along the perimeter for lush continuous blending
        const isDominantSlot = i % 2 === 0;
        const radius =
          (dynamicThickness * (isDominantSlot ? 2.45 : 2.05) + longSide * (isDominantSlot ? 0.14 : 0.1)) *
          currentGlowScale;
        const nodeAlpha = finalAlpha * (isDominantSlot ? 0.42 : 0.34);
        const col = colors[i];

        const radGrad = target.createRadialGradient(px, py, 0, px, py, radius);
        radGrad.addColorStop(0, rgbaStr(col, nodeAlpha));
        radGrad.addColorStop(0.35, rgbaStr(col, nodeAlpha * 0.55));
        radGrad.addColorStop(0.7, rgbaStr(col, nodeAlpha * 0.16));
        radGrad.addColorStop(1, rgbaStr(col, 0));

        target.fillStyle = radGrad;
        target.beginPath();
        target.arc(px, py, radius, 0, Math.PI * 2);
        target.fill();
      }
    };

    const drawSnakes = (
      target: CanvasRenderingContext2D,
      dt: number,
      colors: RGB[],
      placement: HaloPlacement,
      finalAlpha: number,
      dynamicThickness: number,
      w: number,
      h: number
    ) => {
      const speed = 0.048 + smoothedEnergy * 0.17;
      snakePhase += dt * speed;

      const edgeAura = finalAlpha * 0.16;
      drawSoftEdgeAura(target, colors[0], placement, dynamicThickness * 1.15, edgeAura, w, h);

      target.globalCompositeOperation = 'screen';
      const flashBoost = swellValue * 0.65;
      const baseInset = Math.max(3, dynamicThickness * 0.22);
      const waveAmp = Math.max(2, dynamicThickness * 0.18);
      const baseTrailSteps = currentLightMode ? 14 : 26;
      const trailSteps = Math.max(8, Math.round(baseTrailSteps * (0.65 + currentTailNorm * 0.7)));
      const snakeGlowMul = 0.75 + 0.5 * currentGlowNorm;

      for (let i = 0; i < SNAKES.length; i++) {
        const s = SNAKES[i];
        const baseColor = colors[s.colorIndex % colors.length];
        const flashedColor = mixWithWhite(baseColor, flashBoost * 0.55);

        for (let step = trailSteps; step >= 0; step--) {
          const frac = step / trailSteps; // 1 = tail, 0 = head
          const headProgress = s.offset + snakePhase * s.speedMul * s.dir;
          const segProgress = headProgress - frac * s.lengthFrac * currentTrailScale * s.dir;

          let px = 0;
          let py = 0;
          if (placement === 'bottom') {
            const p = (Math.sin(segProgress * Math.PI * 2 + s.wavePhase) + 1) * 0.5;
            px = w * (0.04 + 0.92 * p);
            py =
              h -
              baseInset -
              Math.abs(Math.sin(segProgress * Math.PI * 6 + s.wavePhase)) * waveAmp * 0.85;
          } else if (placement === 'top') {
            const p = (Math.sin(segProgress * Math.PI * 2 + s.wavePhase) + 1) * 0.5;
            px = w * (0.04 + 0.92 * p);
            py =
              baseInset +
              Math.abs(Math.sin(segProgress * Math.PI * 6 + s.wavePhase)) * waveAmp * 0.85;
          } else if (placement === 'corners') {
            const u = (Math.sin(segProgress * Math.PI * 2.2 + s.wavePhase) + 1) * 0.5;
            const pt = pointOnCornerArc(i, u, w, h);
            px = pt.x + pt.nx * baseInset;
            py = pt.y + pt.ny * baseInset;
          } else {
            const pt = pointOnPerimeter(segProgress, w, h);
            const wobble = Math.sin(segProgress * Math.PI * 10 + s.wavePhase) * waveAmp * 0.45;
            px = pt.x + pt.nx * (baseInset + Math.max(0, wobble));
            py = pt.y + pt.ny * (baseInset + Math.max(0, wobble));
          }

          const taper = Math.pow(1 - frac, 1.35);
          const radius =
            Math.max(4, dynamicThickness * (0.42 + 0.82 * taper)) *
            (1 + swellValue * 0.25) *
            snakeGlowMul;
          const segAlpha = Math.min(
            0.95,
            finalAlpha * (0.08 + 0.44 * taper) * (1 + flashBoost * 0.7)
          );
          const segColor = step <= 3 ? flashedColor : baseColor;

          const grad = target.createRadialGradient(px, py, 0, px, py, radius);
          grad.addColorStop(0, rgbaStr(segColor, segAlpha));
          grad.addColorStop(0.42, rgbaStr(baseColor, segAlpha * 0.48));
          grad.addColorStop(1, rgbaStr(baseColor, 0));
          target.fillStyle = grad;
          target.beginPath();
          target.arc(px, py, radius, 0, Math.PI * 2);
          target.fill();
        }
      }
    };

    const drawLava = (
      target: CanvasRenderingContext2D,
      dt: number,
      colors: RGB[],
      placement: HaloPlacement,
      finalAlpha: number,
      dynamicThickness: number,
      w: number,
      h: number
    ) => {
      lavaTime += dt * (0.45 + smoothedEnergy * 0.45);
      const shortSide = Math.min(w, h);
      const bassScale = 1 + smoothedBass * 0.62 + swellValue * 0.22;

      drawSoftEdgeAura(target, colors[0], placement, dynamicThickness * 1.1, finalAlpha * 0.16, w, h);

      target.globalCompositeOperation = 'screen';

      for (let i = 0; i < LAVA_BLOBS.length; i++) {
        const b = LAVA_BLOBS[i];
        const col = colors[b.colorIndex % colors.length];
        const drift = Math.sin(lavaTime * b.speed + b.phase);
        const swell = 0.88 + 0.14 * Math.sin(lavaTime * b.speed * 1.7 + b.phase * 2.1);

        let px = 0;
        let py = 0;
        let nx = 0;
        let ny = 0;

        if (placement === 'bottom') {
          const xNorm = ((i + 0.5) / LAVA_BLOBS.length + drift * 0.08 + 1) % 1;
          px = w * xNorm;
          py = h - dynamicThickness * (0.08 + 0.24 * Math.abs(Math.sin(lavaTime * 0.3 + b.phase)));
          ny = -1;
        } else if (placement === 'top') {
          const xNorm = ((i + 0.5) / LAVA_BLOBS.length + drift * 0.08 + 1) % 1;
          px = w * xNorm;
          py = dynamicThickness * (0.08 + 0.24 * Math.abs(Math.sin(lavaTime * 0.3 + b.phase)));
          ny = 1;
        } else if (placement === 'corners') {
          const u = (Math.sin(lavaTime * b.speed * 0.9 + b.phase) + 1) * 0.5;
          const pt = pointOnCornerArc(b.cornerIndex, u, w, h);
          px = pt.x;
          py = pt.y;
          nx = pt.nx;
          ny = pt.ny;
        } else {
          const t = b.baseT + drift * b.amp;
          const pt = pointOnPerimeter(t, w, h);
          px = pt.x;
          py = pt.y;
          nx = pt.nx;
          ny = pt.ny;
        }

        const radius =
          Math.max(22, dynamicThickness * (1.85 + b.sizeFactor * 0.95) + shortSide * 0.08) *
          swell *
          bassScale *
          (0.75 + 0.5 * currentGlowNorm);

        const cx = px + nx * radius * 0.1;
        const cy = py + ny * radius * 0.1;
        const blobAlpha = Math.min(0.88, finalAlpha * (0.34 + 0.18 * smoothedBass));
        const coreColor = mixWithWhite(col, 0.12 + swellValue * 0.22);

        const g = target.createRadialGradient(cx, cy, 0, cx, cy, radius);
        g.addColorStop(0, rgbaStr(coreColor, blobAlpha));
        g.addColorStop(0.32, rgbaStr(col, blobAlpha * 0.72));
        g.addColorStop(0.65, rgbaStr(col, blobAlpha * 0.24));
        g.addColorStop(1, rgbaStr(col, 0));

        target.fillStyle = g;
        target.beginPath();
        target.arc(cx, cy, radius, 0, Math.PI * 2);
        target.fill();
      }
    };

    const spawnHeart = (placement: HaloPlacement, dynamicThickness: number, w: number, h: number, onsetBoost: boolean) => {
      const margin = Math.max(10, Math.min(w * 0.16, dynamicThickness * 1.45));
      let x = w * 0.5;
      let y = h + 4;
      let vy = -(26 + rand() * 32) * (onsetBoost ? 1.25 : 1);

      if (placement === 'bottom') {
        x = rand() * w;
        y = h - rand() * Math.min(18, h * 0.15);
        vy = -(22 + rand() * 28) * (Math.min(1.4, Math.max(0.45, h / 420)));
      } else if (placement === 'top') {
        x = rand() * w;
        y = Math.min(h * 0.42, Math.max(18, dynamicThickness * 2.2)) + rand() * 14;
        vy = -(16 + rand() * 22) * (Math.min(1.2, Math.max(0.4, h / 420)));
      } else if (placement === 'corners') {
        const corner = Math.floor(rand() * 4);
        const spanX = w * 0.25;
        const spanY = h * 0.26;
        if (corner === 0) {
          x = rand() * spanX;
          y = spanY * (0.4 + 0.6 * rand());
        } else if (corner === 1) {
          x = w - rand() * spanX;
          y = spanY * (0.4 + 0.6 * rand());
        } else if (corner === 2) {
          x = w - rand() * spanX;
          y = h - rand() * (spanY * 0.45);
        } else {
          x = rand() * spanX;
          y = h - rand() * (spanY * 0.45);
        }
        vy = -(20 + rand() * 26) * (Math.min(1.3, Math.max(0.45, h / 420)));
      } else {
        const zone = rand();
        if (zone < 0.55) {
          x = rand() * w;
          y = h + 4;
        } else if (zone < 0.775) {
          x = 6 + rand() * margin;
          y = h * (0.35 + rand() * 0.65);
        } else {
          x = w - 6 - rand() * margin;
          y = h * (0.35 + rand() * 0.65);
        }
      }

      const sizeScale = Math.min(1.35, Math.max(0.55, Math.min(w, h) / 620));
      const baseSize = (6.5 + rand() * 6.5 + (dynamicThickness / 42) * 3.5) * sizeScale;
      const maxLife = 2.6 + rand() * 2.2;

      pushParticleCapped(
        particles,
        {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: (rand() - 0.5) * 10,
          vy,
          size: onsetBoost ? baseSize * 1.18 : baseSize,
          life: 0,
          maxLife,
          colorIndex: seedCounter++ % 6,
          rotation: (rand() - 0.5) * 0.45,
          rotSpeed: (rand() - 0.5) * 0.5,
          swayPhase: rand() * Math.PI * 2,
          swayAmp: 10 + rand() * 18,
          swayFreq: 1.2 + rand() * 1.4,
          seed: rand(),
          sparkle: onsetBoost,
        },
        currentMaxParticles
      );
    };

    const drawHearts = (
      target: CanvasRenderingContext2D,
      dt: number,
      colors: RGB[],
      placement: HaloPlacement,
      finalAlpha: number,
      dynamicThickness: number,
      onsetFired: boolean,
      w: number,
      h: number
    ) => {
      drawSoftEdgeAura(target, colors[0], placement, dynamicThickness * 1.15, finalAlpha * 0.18, w, h);

      // Gentle ambient spawn
      const spawnScale = currentLightMode ? 0.5 : 1;
      const spawnRate = (5 + smoothedEnergy * 6) * spawnScale;
      heartSpawnAcc += dt * spawnRate;
      while (heartSpawnAcc >= 1) {
        heartSpawnAcc -= 1;
        spawnHeart(placement, dynamicThickness, w, h, false);
      }
      // Extra hearts on onset
      if (onsetFired) {
        const extra = currentLightMode ? 3 + Math.floor(rand() * 2) : 6 + Math.floor(rand() * 4);
        for (let i = 0; i < extra; i++) {
          spawnHeart(placement, dynamicThickness, w, h, true);
        }
      }

      target.globalCompositeOperation = 'screen';

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife || p.y < -30) {
          particles.splice(i, 1);
          continue;
        }
        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(p.life * p.swayFreq + p.swayPhase) * p.swayAmp) * dt;
        p.rotation += p.rotSpeed * dt;

        const lifeRatio = p.life / p.maxLife;
        const fadeIn = Math.min(1, lifeRatio / 0.15);
        const fadeOut = Math.pow(Math.max(0, 1 - lifeRatio), 1.35);
        const alpha = Math.min(0.92, finalAlpha * fadeIn * fadeOut * (p.sparkle ? 0.95 : 0.78));
        if (alpha <= 0.01) continue;

        const col = colors[p.colorIndex % colors.length];
        const glowColor = mixWithWhite(col, 0.25);

        // Soft halo behind heart
        const haloR = p.size * 2.1 * currentGlowScale;
        const g = target.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloR);
        g.addColorStop(0, rgbaStr(col, alpha * 0.45));
        g.addColorStop(1, rgbaStr(col, 0));
        target.fillStyle = g;
        target.beginPath();
        target.arc(p.x, p.y, haloR, 0, Math.PI * 2);
        target.fill();

        // Crisp glowing heart shape
        target.save();
        target.translate(p.x, p.y);
        target.rotate(p.rotation);
        const scalePop = 0.8 + 0.3 * Math.min(1, lifeRatio / 0.18);
        target.scale(scalePop, scalePop);
        drawHeartPath(target, p.size);
        target.fillStyle = rgbaStr(glowColor, alpha * 0.88);
        target.fill();
        target.restore();
      }
    };

    const spawnFlake = (placement: HaloPlacement, dynamicThickness: number, w: number, h: number, randomY: boolean) => {
      const margin = Math.max(20, Math.min(w * 0.2, dynamicThickness * 2.2));
      let x = 0;
      let y = -8;

      if (placement === 'bottom') {
        x = rand() * w;
        y = randomY ? h * (0.62 + rand() * 0.38) : h * 0.56;
      } else if (placement === 'top') {
        x = rand() * w;
        y = randomY ? rand() * h * 0.42 : -6;
      } else if (placement === 'corners') {
        const corner = Math.floor(rand() * 4);
        const spanX = w * 0.27;
        const spanY = h * 0.27;
        if (corner === 0) {
          x = rand() * spanX;
          y = randomY ? rand() * spanY : -4;
        } else if (corner === 1) {
          x = w - rand() * spanX;
          y = randomY ? rand() * spanY : -4;
        } else if (corner === 2) {
          x = w - rand() * spanX;
          y = randomY ? h - rand() * spanY : h - spanY - 4;
        } else {
          x = rand() * spanX;
          y = randomY ? h - rand() * spanY : h - spanY - 4;
        }
      } else {
        const zone = rand();
        if (zone < 0.45) {
          x = rand() * w;
          y = randomY ? rand() * margin * 1.4 : -6;
        } else if (zone < 0.725) {
          x = rand() * margin;
          y = randomY ? rand() * h : -6;
        } else {
          x = w - rand() * margin;
          y = randomY ? rand() * h : -6;
        }
      }

      const sizeScale = Math.min(1.25, Math.max(0.55, Math.min(w, h) / 640));
      const size = (2.6 + rand() * 5.2 + (dynamicThickness / 42) * 1.6) * sizeScale;
      const fallSpeed = (18 + rand() * 28) * Math.min(1.3, Math.max(0.45, h / 520));

      pushParticleCapped(
        particles,
        {
          x,
          y,
          prevX: x,
          prevY: y,
          vx: (rand() - 0.5) * 14,
          vy: fallSpeed,
          size,
          life: 0,
          maxLife: 4.5 + rand() * 4.5,
          colorIndex: seedCounter++ % 6,
          rotation: rand() * Math.PI * 2,
          rotSpeed: (rand() - 0.5) * 1.1,
          swayPhase: rand() * Math.PI * 2,
          swayAmp: 12 + rand() * 22,
          swayFreq: 0.9 + rand() * 1.1,
          seed: rand(),
          sparkle: rand() > 0.45,
        },
        currentMaxParticles
      );
    };

    const drawSnow = (
      target: CanvasRenderingContext2D,
      dt: number,
      colors: RGB[],
      placement: HaloPlacement,
      finalAlpha: number,
      dynamicThickness: number,
      onsetFired: boolean,
      w: number,
      h: number
    ) => {
      drawSoftEdgeAura(target, colors[0], placement, dynamicThickness * 1.1, finalAlpha * 0.16, w, h);

      // Seed flakes gently on start
      const seedCount = currentLightMode ? 20 : 40;
      if (particles.length < seedCount) {
        for (let i = 0; i < seedCount - particles.length; i++) {
          spawnFlake(placement, dynamicThickness, w, h, true);
        }
      }

      const spawnRate = (14 + smoothedEnergy * 8) * (currentLightMode ? 0.5 : 1);
      snowSpawnAcc += dt * spawnRate;
      while (snowSpawnAcc >= 1) {
        snowSpawnAcc -= 1;
        spawnFlake(placement, dynamicThickness, w, h, false);
      }

      // Swirl impulse on every onset
      if (onsetFired) {
        swirlImpulse = Math.min(1.5, swirlImpulse + 1.0);
        swirlDir = swirlDir === 1 ? -1 : 1;
      }
      swirlImpulse = Math.max(0, swirlImpulse * Math.exp(-dt * Math.max(1.2, currentSwellDecayRate * 0.55)));

      target.globalCompositeOperation = 'screen';

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife || p.y > h + 24) {
          particles.splice(i, 1);
          continue;
        }

        const swirlX =
          swirlImpulse * swirlDir * (45 + 55 * Math.sin(p.swayPhase + p.life * 6.5)) * (0.6 + p.seed * 0.6);
        const driftX = Math.sin(p.life * p.swayFreq + p.swayPhase) * p.swayAmp;
        p.x += (p.vx + driftX + swirlX) * dt;
        p.y += (p.vy * (1 + swirlImpulse * 0.35)) * dt;
        p.rotation += (p.rotSpeed + swirlImpulse * swirlDir * 4.2) * dt;

        // Wrap softly across horizontal edges during heavy swirls
        if (p.x < -16) p.x = w + 16;
        if (p.x > w + 16) p.x = -16;

        const lifeRatio = p.life / p.maxLife;
        const fadeIn = Math.min(1, lifeRatio / 0.12);
        const fadeOut = Math.min(1, Math.max(0, (1 - lifeRatio) / 0.2));
        const alpha = Math.min(0.92, finalAlpha * fadeIn * fadeOut * (0.55 + p.seed * 0.38));
        if (alpha <= 0.01) continue;

        const col = colors[p.colorIndex % colors.length];
        const icyTint = mixWithWhite(col, 0.55);

        // Soft glowing core
        const snowGlowR = p.size * 1.9 * currentGlowScale;
        const g = target.createRadialGradient(p.x, p.y, 0, p.x, p.y, snowGlowR);
        g.addColorStop(0, rgbaStr(icyTint, alpha * 0.72));
        g.addColorStop(0.45, rgbaStr(col, alpha * 0.32));
        g.addColorStop(1, rgbaStr(col, 0));
        target.fillStyle = g;
        target.beginPath();
        target.arc(p.x, p.y, snowGlowR, 0, Math.PI * 2);
        target.fill();

        if (p.sparkle && p.size >= 3.2) {
          target.save();
          target.translate(p.x, p.y);
          target.rotate(p.rotation);
          target.strokeStyle = rgbaStr(icyTint, alpha * 0.85);
          target.lineWidth = Math.max(0.9, p.size * 0.14);
          target.lineCap = 'round';
          drawSnowflakePath(target, p.size * 0.92);
          target.stroke();
          target.restore();
        }
      }
    };

    const spawnFireEmber = (placement: HaloPlacement, dynamicThickness: number, w: number, h: number) => {
      const bassLift = 1 + smoothedBass * 0.9;
      let x = 0;
      let y = h;
      let vx = (rand() - 0.5) * 18;
      let vy = -(42 + rand() * 56) * bassLift * Math.min(1.3, Math.max(0.42, h / 500));

      if (placement === 'bottom') {
        x = rand() * w;
        y = h + 4;
      } else if (placement === 'top') {
        x = rand() * w;
        y = -4;
        vy = Math.abs(vy) * 0.75;
      } else if (placement === 'corners') {
        const corner = Math.floor(rand() * 4);
        const spanX = w * 0.24;
        if (corner === 0) {
          x = rand() * spanX;
          y = -2;
          vy = Math.abs(vy) * 0.65;
        } else if (corner === 1) {
          x = w - rand() * spanX;
          y = -2;
          vy = Math.abs(vy) * 0.65;
        } else if (corner === 2) {
          x = w - rand() * spanX;
          y = h + 2;
        } else {
          x = rand() * spanX;
          y = h + 2;
        }
      } else {
        const zone = rand();
        if (zone < 0.6) {
          x = rand() * w;
          y = h + 4;
        } else if (zone < 0.8) {
          x = rand() * Math.max(12, dynamicThickness * 0.55);
          y = h * (0.25 + rand() * 0.75);
          vx = 8 + rand() * 18;
        } else {
          x = w - rand() * Math.max(12, dynamicThickness * 0.55);
          y = h * (0.25 + rand() * 0.75);
          vx = -(8 + rand() * 18);
        }
      }

      const size = Math.max(6, dynamicThickness * (0.45 + rand() * 0.65));
      pushParticleCapped(
        particles,
        {
          x,
          y,
          prevX: x,
          prevY: y,
          vx,
          vy,
          size,
          life: 0,
          maxLife: (0.7 + rand() * 0.85) * (0.55 + currentTailNorm * 0.9),
          colorIndex: seedCounter++ % 6,
          rotation: 0,
          rotSpeed: 0,
          swayPhase: rand() * Math.PI * 2,
          swayAmp: 16 + rand() * 24,
          swayFreq: 5.5 + rand() * 4,
          seed: rand(),
          sparkle: rand() > 0.72,
        },
        currentMaxParticles
      );
    };

    const drawFlameRibbon = (
      target: CanvasRenderingContext2D,
      colors: RGB[],
      edge: 'bottom' | 'top' | 'left' | 'right',
      flameHeight: number,
      alpha: number,
      w: number,
      h: number,
      t: number
    ) => {
      const isHoriz = edge === 'bottom' || edge === 'top';
      const length = isHoriz ? w : h;
      const steps = Math.max(16, Math.min(34, Math.floor(length / 36)));

      for (let layer = 0; layer < 2; layer++) {
        const col = colors[(layer === 0 ? 0 : 1) % colors.length];
        const tipCol = colors[(layer === 0 ? 2 : 3) % colors.length];
        const coreCol = mixWithWhite(col, layer === 0 ? 0.32 : 0.14);
        const hScale = layer === 0 ? 0.72 : 1.05;
        const speedMul = layer === 0 ? 3.8 : 2.5;
        const phaseOffset = layer * 2.1;

        target.beginPath();
        if (edge === 'bottom') {
          target.moveTo(0, h);
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const x = u * w;
            const flicker =
              0.55 +
              0.28 * Math.sin(u * 19 + t * speedMul + phaseOffset) +
              0.17 * Math.sin(u * 37 - t * (speedMul * 1.45) + phaseOffset);
            target.lineTo(x, h - flameHeight * hScale * flicker);
          }
          target.lineTo(w, h);
        } else if (edge === 'top') {
          target.moveTo(0, 0);
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const x = u * w;
            const flicker =
              0.55 +
              0.28 * Math.sin(u * 19 + t * speedMul + phaseOffset) +
              0.17 * Math.sin(u * 37 - t * (speedMul * 1.45) + phaseOffset);
            target.lineTo(x, flameHeight * hScale * flicker);
          }
          target.lineTo(w, 0);
        } else if (edge === 'left') {
          target.moveTo(0, 0);
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const y = u * h;
            const flicker =
              0.52 +
              0.28 * Math.sin(u * 14 + t * speedMul + phaseOffset) +
              0.2 * Math.sin(u * 29 - t * (speedMul * 1.35) + phaseOffset);
            target.lineTo(flameHeight * hScale * 0.78 * flicker, y);
          }
          target.lineTo(0, h);
        } else {
          target.moveTo(w, 0);
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const y = u * h;
            const flicker =
              0.52 +
              0.28 * Math.sin(u * 14 + t * speedMul + phaseOffset) +
              0.2 * Math.sin(u * 29 - t * (speedMul * 1.35) + phaseOffset);
            target.lineTo(w - flameHeight * hScale * 0.78 * flicker, y);
          }
          target.lineTo(w, h);
        }
        target.closePath();

        let g: CanvasGradient;
        if (edge === 'bottom') {
          g = target.createLinearGradient(0, h, 0, h - flameHeight * hScale);
        } else if (edge === 'top') {
          g = target.createLinearGradient(0, 0, 0, flameHeight * hScale);
        } else if (edge === 'left') {
          g = target.createLinearGradient(0, 0, flameHeight * hScale * 0.78, 0);
        } else {
          g = target.createLinearGradient(w, 0, w - flameHeight * hScale * 0.78, 0);
        }
        const layerAlpha = alpha * (layer === 0 ? 0.56 : 0.34);
        g.addColorStop(0, rgbaStr(coreCol, layerAlpha));
        g.addColorStop(0.38, rgbaStr(col, layerAlpha * 0.68));
        g.addColorStop(0.75, rgbaStr(tipCol, layerAlpha * 0.24));
        g.addColorStop(1, rgbaStr(tipCol, 0));
        target.fillStyle = g;
        target.fill();
      }
    };

    const drawFire = (
      target: CanvasRenderingContext2D,
      dt: number,
      colors: RGB[],
      placement: HaloPlacement,
      finalAlpha: number,
      dynamicThickness: number,
      onsetFired: boolean,
      w: number,
      h: number
    ) => {
      fireTime += dt * (1 + smoothedEnergy * 0.75);
      const bassHeight = 0.75 + smoothedBass * 1.15 + swellValue * 0.32;
      const flameHeight = Math.min(h * 0.48, Math.max(18, dynamicThickness * 2.15 * bassHeight));

      target.globalCompositeOperation = 'screen';

      if (placement === 'bottom') {
        drawFlameRibbon(target, colors, 'bottom', flameHeight, finalAlpha, w, h, fireTime);
      } else if (placement === 'top') {
        drawFlameRibbon(target, colors, 'top', flameHeight, finalAlpha, w, h, fireTime);
      } else if (placement === 'corners') {
        drawFlameRibbon(target, colors, 'bottom', flameHeight * 0.95, finalAlpha, w, h, fireTime);
        drawFlameRibbon(target, colors, 'top', flameHeight * 0.85, finalAlpha * 0.9, w, h, fireTime + 1.3);
      } else {
        drawFlameRibbon(target, colors, 'bottom', flameHeight, finalAlpha, w, h, fireTime);
        drawFlameRibbon(target, colors, 'left', flameHeight * 0.8, finalAlpha * 0.78, w, h, fireTime + 0.9);
        drawFlameRibbon(target, colors, 'right', flameHeight * 0.8, finalAlpha * 0.78, w, h, fireTime + 1.8);
      }

      // Spawn rising flame wisps & sparks
      const spawnRate = (24 + smoothedBass * 28) * (currentLightMode ? 0.5 : 1);
      fireSpawnAcc += dt * spawnRate;
      while (fireSpawnAcc >= 1) {
        fireSpawnAcc -= 1;
        spawnFireEmber(placement, dynamicThickness, w, h);
      }
      if (onsetFired) {
        const burst = currentLightMode ? 3 : 6;
        for (let i = 0; i < burst; i++) {
          spawnFireEmber(placement, dynamicThickness, w, h);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += (p.vx + Math.sin(p.life * p.swayFreq + p.swayPhase) * p.swayAmp) * dt;
        p.y += p.vy * dt;

        const lifeRatio = p.life / p.maxLife;
        const fade = Math.pow(Math.max(0, 1 - lifeRatio), 1.45);
        const col = colors[p.colorIndex % colors.length];
        const hot = mixWithWhite(col, p.sparkle ? 0.65 : 0.25 * (1 - lifeRatio));
        const r =
          (p.sparkle ? Math.max(1.8, p.size * 0.14 * fade) : p.size * (0.45 + 0.55 * fade)) *
          currentGlowScale;
        const a = Math.min(0.9, finalAlpha * fade * (p.sparkle ? 0.9 : 0.34));

        const g = target.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, rgbaStr(hot, a));
        g.addColorStop(0.5, rgbaStr(col, a * 0.45));
        g.addColorStop(1, rgbaStr(col, 0));
        target.fillStyle = g;
        target.beginPath();
        target.arc(p.x, p.y, r, 0, Math.PI * 2);
        target.fill();
      }
    };

    const spawnFireworkBurst = (
      placement: HaloPlacement,
      dynamicThickness: number,
      w: number,
      h: number
    ) => {
      const margin = Math.max(14, Math.min(Math.min(w, h) * 0.22, dynamicThickness * 1.9));
      let cx = w * 0.5;
      let cy = h * 0.5;

      if (placement === 'bottom') {
        cx = w * (0.08 + rand() * 0.84);
        cy = h - (margin * 0.2 + rand() * margin * 0.85);
      } else if (placement === 'top') {
        cx = w * (0.08 + rand() * 0.84);
        cy = margin * 0.2 + rand() * margin * 0.85;
      } else if (placement === 'corners') {
        const corner = Math.floor(rand() * 4);
        const sx = w * (0.04 + rand() * 0.16);
        const sy = h * (0.06 + rand() * 0.16);
        if (corner === 0) {
          cx = sx;
          cy = sy;
        } else if (corner === 1) {
          cx = w - sx;
          cy = sy;
        } else if (corner === 2) {
          cx = w - sx;
          cy = h - sy;
        } else {
          cx = sx;
          cy = h - sy;
        }
      } else {
        const edge = Math.floor(rand() * 4);
        if (edge === 0) {
          cx = w * (0.08 + rand() * 0.84);
          cy = margin * (0.25 + rand() * 0.7);
        } else if (edge === 1) {
          cx = w - margin * (0.25 + rand() * 0.7);
          cy = h * (0.1 + rand() * 0.8);
        } else if (edge === 2) {
          cx = w * (0.08 + rand() * 0.84);
          cy = h - margin * (0.25 + rand() * 0.7);
        } else {
          cx = margin * (0.25 + rand() * 0.7);
          cy = h * (0.1 + rand() * 0.8);
        }
      }

      const count = currentLightMode
        ? 10 + Math.floor(rand() * 4)
        : 20 + Math.floor(rand() * 8);
      const baseColorIndex = seedCounter++ % 6;
      const scaleFactor = Math.min(1.4, Math.max(0.4, Math.min(w, h) / 480));
      const baseSpeed = (85 + rand() * 95) * (0.7 + (dynamicThickness / 40) * 0.45) * scaleFactor;

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (rand() - 0.5) * 0.25;
        const speed = baseSpeed * (0.55 + rand() * 0.55);
        pushParticleCapped(
          particles,
          {
            x: cx,
            y: cy,
            prevX: cx,
            prevY: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: Math.max(2.0, (2.6 + rand() * 2.4) * Math.max(0.65, scaleFactor)),
            life: 0,
            maxLife: (0.85 + rand() * 0.55) * (0.65 + currentTailNorm * 0.7),
            colorIndex: rand() > 0.28 ? baseColorIndex : (baseColorIndex + 1) % 6,
            rotation: 0,
            rotSpeed: 0,
            swayPhase: 0,
            swayAmp: 0,
            swayFreq: 0,
            seed: rand(),
            sparkle: rand() > 0.65,
          },
          currentMaxParticles
        );
      }
    };

    const drawFireworks = (
      target: CanvasRenderingContext2D,
      now: number,
      dt: number,
      colors: RGB[],
      placement: HaloPlacement,
      finalAlpha: number,
      dynamicThickness: number,
      onsetFired: boolean,
      beatReactive: boolean,
      w: number,
      h: number
    ) => {
      drawSoftEdgeAura(target, colors[0], placement, dynamicThickness * 1.1, finalAlpha * 0.14, w, h);

      if (onsetFired) {
        const bursts = 1 + (smoothedEnergy > 0.62 ? 1 : 0);
        for (let b = 0; b < bursts; b++) {
          spawnFireworkBurst(placement, dynamicThickness, w, h);
        }
        lastFireworkTime = now;
      } else if (!beatReactive || now - lastFireworkTime > 1800) {
        // Gentle fallback cadence when beatReactive is disabled or between sparse passages
        if (now - lastFireworkTime > 1400) {
          spawnFireworkBurst(placement, dynamicThickness, w, h);
          lastFireworkTime = now;
        }
      }

      target.globalCompositeOperation = 'screen';
      const gravity = 46 * Math.min(1.2, Math.max(0.45, h / 560));

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }

        p.prevX = p.x;
        p.prevY = p.y;
        const drag = Math.exp(-dt * 2.4);
        p.vx *= drag;
        p.vy = p.vy * drag + gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const lifeRatio = p.life / p.maxLife;
        const fade = Math.pow(Math.max(0, 1 - lifeRatio), 1.35);
        const col = colors[p.colorIndex % colors.length];
        const sparkCol = mixWithWhite(col, 0.55 * (1 - lifeRatio) + (p.sparkle ? 0.2 : 0));
        const alpha = Math.min(0.96, finalAlpha * fade * (p.sparkle ? 0.98 : 0.82));

        // Short glowing trail scaled by tail setting
        const trailLen = 1 + (currentTrailScale - 1) * 1.65;
        const tx = p.x - (p.x - p.prevX) * Math.max(0.5, trailLen * 1.4);
        const ty = p.y - (p.y - p.prevY) * Math.max(0.5, trailLen * 1.4);
        target.strokeStyle = rgbaStr(col, alpha * 0.58);
        target.lineWidth = Math.max(1.2, p.size * 0.65 * fade);
        target.lineCap = 'round';
        target.beginPath();
        target.moveTo(tx, ty);
        target.lineTo(p.x, p.y);
        target.stroke();

        // Spark head glow
        const r = Math.max(2.2, p.size * (1.2 + 0.9 * (1 - lifeRatio))) * currentGlowScale;
        const g = target.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, rgbaStr(sparkCol, alpha));
        g.addColorStop(0.45, rgbaStr(col, alpha * 0.45));
        g.addColorStop(1, rgbaStr(col, 0));
        target.fillStyle = g;
        target.beginPath();
        target.arc(p.x, p.y, r, 0, Math.PI * 2);
        target.fill();
      }
    };

    const spawnEdgeDot = (index: number): EdgeDot => ({
      t: rand(),
      depthFrac: Math.pow(rand(), 1.35),
      speed: 0.008 + rand() * 0.022,
      dir: rand() > 0.5 ? 1 : -1,
      swayPhase: rand() * Math.PI * 2,
      swayFreq: 0.7 + rand() * 1.2,
      size: 1.0 + rand() * 1.5,
      colorIndex: index % 6,
      twinklePhase: rand() * Math.PI * 2,
      twinkleSpeed: 1.8 + rand() * 3.4,
      seed: rand(),
      cornerIndex: index % 4,
    });

    const drawEdgeSparkles = (
      target: CanvasRenderingContext2D,
      now: number,
      dt: number,
      colors: RGB[],
      placement: HaloPlacement,
      targetCount: number,
      finalAlpha: number,
      dynamicThickness: number,
      w: number,
      h: number
    ) => {
      if (targetCount <= 0) {
        edgeDots.length = 0;
        return;
      }
      while (edgeDots.length < targetCount) {
        edgeDots.push(spawnEdgeDot(seedCounter++));
      }
      if (edgeDots.length > targetCount) {
        edgeDots.length = targetCount;
      }

      const prevOp = target.globalCompositeOperation;
      target.globalCompositeOperation = 'screen';

      const maxEdgeDepth = Math.max(12, Math.min(Math.min(w, h) * 0.22, dynamicThickness * 1.05));
      const speedBoost = 1 + smoothedEnergy * 1.4 + sparkleBoost * 2.8;
      const nowSec = now * 0.001;
      const glowMul = 0.7 + currentGlowNorm * 0.85;

      for (let i = 0; i < edgeDots.length; i++) {
        const d = edgeDots[i];
        // Corners and horizontal edges have shorter length than full perimeter, scale speed gently
        const pathSpeed =
          placement === 'all' ? d.speed * 0.55 : placement === 'corners' ? d.speed * 1.25 : d.speed;
        d.t = (d.t + d.dir * pathSpeed * speedBoost * dt + 1) % 1;
        d.twinklePhase += dt * d.twinkleSpeed * (1 + sparkleBoost * 1.5);

        let bx = 0;
        let by = 0;
        let nx = 0;
        let ny = 0;
        if (placement === 'bottom') {
          bx = w * d.t;
          by = h;
          nx = 0;
          ny = -1;
        } else if (placement === 'top') {
          bx = w * d.t;
          by = 0;
          nx = 0;
          ny = 1;
        } else if (placement === 'corners') {
          const pt = pointOnCornerArc(d.cornerIndex, d.t, w, h);
          bx = pt.x;
          by = pt.y;
          nx = pt.nx;
          ny = pt.ny;
        } else {
          const pt = pointOnPerimeter(d.t, w, h);
          bx = pt.x;
          by = pt.y;
          nx = pt.nx;
          ny = pt.ny;
        }

        const sway = Math.sin(nowSec * d.swayFreq + d.swayPhase) * (2.5 + d.depthFrac * 5.5);
        const depth = Math.max(2, (0.06 + d.depthFrac * 0.94) * maxEdgeDepth + sway);
        const px = bx + nx * depth;
        const py = by + ny * depth;

        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(d.twinklePhase));
        const onsetLift = sparkleBoost * (0.65 + 0.35 * d.seed);
        const depthFade = 1 - d.depthFrac * 0.45;
        const dotAlpha = Math.min(
          0.98,
          finalAlpha * depthFade * (0.28 + 0.48 * twinkle + 0.58 * onsetLift)
        );
        if (dotAlpha <= 0.015) continue;

        const col = colors[d.colorIndex % colors.length];
        const coreColor = mixWithWhite(col, Math.min(1, 0.35 + 0.42 * twinkle + 0.35 * sparkleBoost));
        const coreR = d.size * (0.85 + 0.25 * twinkle + 0.42 * sparkleBoost);

        // Soft ambient glow halo (skip extra gradient in light mode for crisp 30fps performance)
        if (!currentLightMode) {
          const haloR = coreR * 4.2 * glowMul;
          const rg = target.createRadialGradient(px, py, 0, px, py, haloR);
          rg.addColorStop(0, rgbaStr(col, dotAlpha * 0.52));
          rg.addColorStop(0.45, rgbaStr(col, dotAlpha * 0.16));
          rg.addColorStop(1, rgbaStr(col, 0));
          target.fillStyle = rg;
          target.beginPath();
          target.arc(px, py, haloR, 0, Math.PI * 2);
          target.fill();
        }

        // Crisp sparkling dot core
        target.fillStyle = rgbaStr(coreColor, dotAlpha);
        target.beginPath();
        target.arc(px, py, coreR, 0, Math.PI * 2);
        target.fill();
      }

      target.globalCompositeOperation = prevOp;
    };

    const render = (now: number) => {
      rafId = window.requestAnimationFrame(render);

      const haloSettings = settingsRef.current;
      const isLightMode = Boolean(
        haloSettings.optimized || (haloSettings.batterySaver && onBatteryRef.current)
      );

      // In light mode, cap rendering at 30 fps (32 ms skips every other 60 Hz VSync cleanly)
      if (isLightMode && now - lastFrameTime < 32) {
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      currentLightMode = isLightMode;
      currentMaxParticles = isLightMode ? Math.floor(MAX_PARTICLES / 2) : MAX_PARTICLES;
      if (particles.length > currentMaxParticles) {
        particles.splice(0, particles.length - currentMaxParticles);
      }

      // Dynamically sync canvas DPR between 1 (light mode) and native (up to 2)
      const desiredDpr = isLightMode ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      if (desiredDpr !== dpr) {
        resize();
      }

      const style: HaloStyle = haloSettings.style ?? 'classic';
      const placement: HaloPlacement = haloSettings.placement ?? 'all';
      const isPreview = alwaysVisibleRef.current;

      // Clear full canvas (ensure no shadowBlur in light mode or anywhere)
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.shadowBlur = 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Reset particle pool when style or placement changes
      if (style !== activeStyle || placement !== activePlacement) {
        activeStyle = style;
        activePlacement = placement;
        particles = [];
        heartSpawnAcc = 0;
        snowSpawnAcc = 0;
        fireSpawnAcc = 0;
        lastFireworkTime = 0;
        swirlImpulse = 0;
      }

      if (!haloSettings.enabled && !isPreview) {
        masterAlpha = 0;
        return;
      }

      // Fade master alpha: 600 ms fade in, 800 ms fade out
      if (isPreview) {
        masterAlpha = 1;
      } else {
        const isPlayingNow = activePlaybackRef.current;
        if (isPlayingNow) {
          masterAlpha = Math.min(1, masterAlpha + dt / 0.6);
        } else {
          masterAlpha = Math.max(0, masterAlpha - dt / 0.8);
        }
      }

      if (masterAlpha <= 0.003) {
        return;
      }

      // Update palette crossfade (1.2 s ease-out)
      const pAnim = paletteAnimRef.current;
      const pElapsed = now - pAnim.startTime;
      const pProgress = Math.min(1, Math.max(0, pElapsed / PALETTE_FADE_MS));
      const pEase = 1 - Math.pow(1 - pProgress, 3);
      for (let i = 0; i < pAnim.current.length; i++) {
        pAnim.current[i] = lerpRgb(pAnim.from[i], pAnim.to[i], pEase);
      }

      // Fine reaction settings (v1.10 §5.2.6)
      const sensSetting = typeof haloSettings.sensitivity === 'number' ? haloSettings.sensitivity : 60;
      const reactionSetting = typeof haloSettings.reaction === 'number' ? haloSettings.reaction : 60;
      const smoothSetting = typeof haloSettings.smoothness === 'number' ? haloSettings.smoothness : 50;
      const tailSetting = typeof haloSettings.tail === 'number' ? haloSettings.tail : 50;
      const glowSetting = typeof haloSettings.glow === 'number' ? haloSettings.glow : 50;
      const particlesSetting = typeof haloSettings.particles === 'number' ? haloSettings.particles : 40;

      const sensGain = 0.4 + (sensSetting / 100) * 1.8; // 0 -> x0.4, 100 -> x2.2
      const reactionNorm = Math.max(0, Math.min(1, reactionSetting / 100));
      const reactionScale = reactionNorm / 0.6; // 0 -> 0, 60 -> 1.0, 100 -> 1.67
      const smoothTauSec = (Math.max(0, Math.min(100, smoothSetting)) / 100) * 0.6; // 0 -> 0 ms, 100 -> 600 ms
      currentTailNorm = Math.max(0, Math.min(1, tailSetting / 100));
      currentTrailScale = 0.4 + currentTailNorm * 1.2; // 0 -> 0.4x, 50 -> 1.0x, 100 -> 1.6x
      const tailDecaySec = 0.14 + currentTailNorm * 1.06; // 0 -> 0.14 s, 100 -> 1.2 s
      currentSwellDecayRate = 3.0 / tailDecaySec;
      currentGlowNorm = Math.max(0, Math.min(1, glowSetting / 100));
      currentGlowScale = 0.5 + currentGlowNorm; // 0 -> 0.5x, 50 -> 1.0x, 100 -> 1.5x

      // Read beat store & handle silence decay (>100 ms without beat message)
      const beat = beatRef.current;
      const timeSinceBeat = now - beat.lastReceivedAt;
      const isSilent = beat.lastReceivedAt === 0 || timeSinceBeat > SILENCE_THRESHOLD_MS;

      const targetBass =
        haloSettings.beatReactive && !isSilent ? Math.min(1, Math.max(0, beat.bass * sensGain)) : 0;
      const targetEnergy =
        haloSettings.beatReactive && !isSilent ? Math.min(1, Math.max(0, beat.energy * sensGain)) : 0;

      // Exponential smoothing of level (time constant 0 -> 600 ms)
      const levelAlpha = smoothTauSec <= 0.002 ? 1 : 1 - Math.exp(-dt / smoothTauSec);
      smoothedBass += (targetBass - smoothedBass) * levelAlpha;
      smoothedEnergy += (targetEnergy - smoothedEnergy) * levelAlpha;

      // Onset swell & sparkle surge scaled by reaction and decaying with tail (up to 1.2 s)
      let onsetFired = false;
      if (haloSettings.beatReactive && beat.onsetCounter !== lastSeenOnset) {
        lastSeenOnset = beat.onsetCounter;
        if (!isSilent) {
          onsetFired = true;
          if (reactionNorm > 0.001) {
            swellValue = Math.min(1.6, swellValue + 0.85 * reactionScale);
            sparkleBoost = Math.min(1.4, sparkleBoost + 0.9 * reactionScale);
          }
        }
      }
      if (swellValue > 0) {
        swellValue = Math.max(0, swellValue * Math.exp(-dt * currentSwellDecayRate));
      }
      if (sparkleBoost > 0) {
        sparkleBoost = Math.max(0, sparkleBoost * Math.exp(-dt * currentSwellDecayRate));
      }

      // Calm breathing (sine, ~4 s period) when energy is low
      const calmFactor = Math.max(0, 1 - smoothedEnergy * 2.5);
      const breatheSine = 0.82 + 0.18 * Math.sin((now / 4000) * Math.PI * 2);
      const breatheMultiplier = 1 - calmFactor + calmFactor * breatheSine;

      // Brightness & thickness from settings + beat reactivity
      const rawIntensity = haloSettings.intensity / 100;
      const intensityNorm = isPreview ? Math.max(0.55, rawIntensity) : rawIntensity;
      const thicknessNorm = haloSettings.thickness / 100;

      const reactiveLift = haloSettings.beatReactive
        ? 0.56 + smoothedBass * 0.44 + swellValue * 0.28
        : 0.78;

      const finalAlpha = Math.min(
        0.96,
        masterAlpha * intensityNorm * reactiveLift * breatheMultiplier
      );

      if (finalAlpha <= 0.004 || intensityNorm <= 0.001) {
        return;
      }

      const shortSide = Math.min(cssWidth, cssHeight);
      const baseThickness = innerAppModeRef.current
        ? shortSide * (0.08 + 0.1 * thicknessNorm)
        : shortSide * (0.02 + 0.06 * thicknessNorm);
      const dynamicThickness = haloSettings.beatReactive
        ? baseThickness * (1 + swellValue * (innerAppModeRef.current ? 0.12 : 0.24) + smoothedBass * 0.12)
        : baseThickness;

      const colors = pAnim.current;

      // Choose direct rendering for 'all', or masked offscreen canvas for 'bottom' | 'top' | 'corners'
      const useMask = placement !== 'all';
      let target: CanvasRenderingContext2D = ctx;

      if (useMask) {
        if (!workCanvas) {
          workCanvas = document.createElement('canvas');
          workCtx = workCanvas.getContext('2d', { alpha: true });
        }
        if (!maskCanvas) {
          maskCanvas = document.createElement('canvas');
        }
        if (workCanvas && workCtx) {
          if (workCanvas.width !== canvas.width || workCanvas.height !== canvas.height) {
            workCanvas.width = canvas.width;
            workCanvas.height = canvas.height;
          }
          const maskKey = `${placement}|${canvas.width}|${canvas.height}|${dpr}`;
          if (cachedMaskKey !== maskKey) {
            buildPlacementMask(maskCanvas, placement, cssWidth, cssHeight, dpr);
            cachedMaskKey = maskKey;
          }
          workCtx.setTransform(1, 0, 0, 1, 0, 0);
          workCtx.clearRect(0, 0, workCanvas.width, workCanvas.height);
          target = workCtx;
        }
      }

      target.save();
      target.shadowBlur = 0;
      target.scale(dpr, dpr);

      switch (style) {
        case 'snakes':
          drawSnakes(target, dt, colors, placement, finalAlpha, dynamicThickness, cssWidth, cssHeight);
          break;
        case 'lava':
          drawLava(target, dt, colors, placement, finalAlpha, dynamicThickness, cssWidth, cssHeight);
          break;
        case 'hearts':
          drawHearts(
            target,
            dt,
            colors,
            placement,
            finalAlpha,
            dynamicThickness,
            onsetFired,
            cssWidth,
            cssHeight
          );
          break;
        case 'snow':
          drawSnow(
            target,
            dt,
            colors,
            placement,
            finalAlpha,
            dynamicThickness,
            onsetFired,
            cssWidth,
            cssHeight
          );
          break;
        case 'fire':
          drawFire(
            target,
            dt,
            colors,
            placement,
            finalAlpha,
            dynamicThickness,
            onsetFired,
            cssWidth,
            cssHeight
          );
          break;
        case 'fireworks':
          drawFireworks(
            target,
            now,
            dt,
            colors,
            placement,
            finalAlpha,
            dynamicThickness,
            onsetFired,
            haloSettings.beatReactive,
            cssWidth,
            cssHeight
          );
          break;
        case 'classic':
        default:
          drawClassic(target, now, colors, finalAlpha, dynamicThickness, cssWidth, cssHeight);
          break;
      }

      // Sparkling dots drifting along lit edges (same canvas, same rAF loop; halved in light mode)
      const maxEdgeDotsForMode = currentLightMode ? Math.floor(MAX_EDGE_DOTS / 2) : MAX_EDGE_DOTS;
      const previewDotScale = isPreview && cssWidth < 360 ? 0.35 : 1;
      const targetEdgeDotCount = Math.round(
        (Math.max(0, Math.min(100, particlesSetting)) / 100) * maxEdgeDotsForMode * previewDotScale
      );
      drawEdgeSparkles(
        target,
        now,
        dt,
        colors,
        placement,
        targetEdgeDotCount,
        finalAlpha,
        dynamicThickness,
        cssWidth,
        cssHeight
      );

      target.restore();

      if (useMask && workCanvas && workCtx && maskCanvas) {
        workCtx.save();
        workCtx.setTransform(1, 0, 0, 1, 0, 0);
        workCtx.globalCompositeOperation = 'destination-in';
        workCtx.drawImage(maskCanvas, 0, 0);
        workCtx.restore();

        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(workCanvas, 0, 0);
        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [beatRef]);

  return (
    <div
      ref={containerRef}
      className={`pointer-events-none ${embedded ? 'absolute' : 'fixed'} inset-0 h-full w-full overflow-hidden`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="pointer-events-none block h-full w-full" />
    </div>
  );
};
