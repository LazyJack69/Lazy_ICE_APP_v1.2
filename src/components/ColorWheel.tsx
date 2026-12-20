import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  hexToHsv,
  hsvToHex,
  hsvToRgb,
  isValidHexColor,
  normalizeHexColor,
} from '../utils/color';

type ColorWheelProps = {
  label: string;
  value: string;
  size?: number;
  onChange: (hex: string) => void;
  onCommit: (hex: string) => void;
};

const WHEEL_CACHE_SIZE = 280;
let cachedWheelCanvas: HTMLCanvasElement | null = null;

function getHueSatWheelCanvas(): HTMLCanvasElement | null {
  if (cachedWheelCanvas) return cachedWheelCanvas;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = WHEEL_CACHE_SIZE;
  canvas.height = WHEEL_CACHE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(WHEEL_CACHE_SIZE, WHEEL_CACHE_SIZE);
  const data = img.data;
  const half = WHEEL_CACHE_SIZE / 2;
  const radius = half - 1;

  for (let y = 0; y < WHEEL_CACHE_SIZE; y++) {
    for (let x = 0; x < WHEEL_CACHE_SIZE; x++) {
      const dx = x + 0.5 - half;
      const dy = y + 0.5 - half;
      const dist = Math.hypot(dx, dy);
      const idx = (y * WHEEL_CACHE_SIZE + x) * 4;

      if (dist > radius + 1) {
        data[idx + 3] = 0;
        continue;
      }

      const sat = Math.min(1, dist / radius);
      const hue = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      const rgb = hsvToRgb(hue, sat, 1);

      data[idx] = Math.round(rgb.r);
      data[idx + 1] = Math.round(rgb.g);
      data[idx + 2] = Math.round(rgb.b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  cachedWheelCanvas = canvas;
  return canvas;
}

export const ColorWheel: React.FC<ColorWheelProps> = ({
  label,
  value,
  size = 136,
  onChange,
  onCommit,
}) => {
  const safeValue = normalizeHexColor(value, '#7fd3ff');
  const [hsv, setHsv] = useState(() => hexToHsv(safeValue));
  const [hexInput, setHexInput] = useState<string>(safeValue);
  const [draggingWheel, setDraggingWheel] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wheelBoxRef = useRef<HTMLDivElement | null>(null);
  const hsvRef = useRef(hsv);
  hsvRef.current = hsv;
  const isDraggingRef = useRef(false);
  const sliderDirtyRef = useRef(false);
  const lastEmittedRef = useRef(safeValue);
  const isInputFocusedRef = useRef(false);

  // Sync internal state when prop changes externally (not during active drag)
  useEffect(() => {
    if (isDraggingRef.current) return;
    const normalized = normalizeHexColor(value, '#7fd3ff');
    if (normalized === lastEmittedRef.current) return;
    lastEmittedRef.current = normalized;
    const nextHsv = hexToHsv(normalized);
    hsvRef.current = nextHsv;
    setHsv(nextHsv);
    if (!isInputFocusedRef.current) {
      setHexInput(normalized);
    }
  }, [value]);

  const currentHex = hsvToHex(hsv.h, hsv.s, hsv.v);
  const fullBrightnessHex = hsvToHex(hsv.h, hsv.s, 1);

  // Draw crisp HiDPI wheel + brightness overlay
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const pixelSize = Math.round(size * dpr);
    if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
      canvas.width = pixelSize;
      canvas.height = pixelSize;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 1;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    const baseWheel = getHueSatWheelCanvas();
    if (baseWheel) {
      ctx.drawImage(baseWheel, 0, 0, size, size);
    }

    const darkenAlpha = 1 - hsv.v;
    if (darkenAlpha > 0.001) {
      ctx.fillStyle = `rgba(0, 0, 0, ${darkenAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, size, size);
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }, [size, hsv.v]);

  const updateHueSatFromPointer = useCallback(
    (clientX: number, clientY: number, commit: boolean) => {
      const box = wheelBoxRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const radius = Math.max(1, Math.min(rect.width, rect.height) / 2 - 1);
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const s = Math.min(1, dist / radius);
      const h = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      const v = hsvRef.current.v;

      const nextHsv = { h, s, v };
      hsvRef.current = nextHsv;
      const nextHex = hsvToHex(h, s, v);
      lastEmittedRef.current = nextHex;
      setHsv(nextHsv);
      if (!isInputFocusedRef.current) {
        setHexInput(nextHex);
      }

      if (commit) {
        onCommit(nextHex);
      } else {
        onChange(nextHex);
      }
    },
    [onChange, onCommit]
  );

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    isDraggingRef.current = true;
    setDraggingWheel(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    updateHueSatFromPointer(e.clientX, e.clientY, false);
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    updateHueSatFromPointer(e.clientX, e.clientY, false);
  };

  const finishWheelDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setDraggingWheel(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    const finalHex = hsvToHex(hsvRef.current.h, hsvRef.current.s, hsvRef.current.v);
    lastEmittedRef.current = finalHex;
    onCommit(finalHex);
  };

  const handleBrightnessChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Math.min(1, Math.max(0, Number(e.target.value) / 100));
    const nextHsv = { h: hsvRef.current.h, s: hsvRef.current.s, v };
    hsvRef.current = nextHsv;
    const nextHex = hsvToHex(nextHsv.h, nextHsv.s, nextHsv.v);
    lastEmittedRef.current = nextHex;
    sliderDirtyRef.current = true;
    setHsv(nextHsv);
    if (!isInputFocusedRef.current) {
      setHexInput(nextHex);
    }
    onChange(nextHex);
  };

  const handleBrightnessCommit = () => {
    isDraggingRef.current = false;
    if (!sliderDirtyRef.current) return;
    sliderDirtyRef.current = false;
    const finalHex = hsvToHex(hsvRef.current.h, hsvRef.current.s, hsvRef.current.v);
    lastEmittedRef.current = finalHex;
    onCommit(finalHex);
  };

  const commitHexInput = () => {
    const trimmed = hexInput.trim();
    if (isValidHexColor(trimmed)) {
      const normalized = trimmed.toLowerCase();
      const nextHsv = hexToHsv(normalized);
      hsvRef.current = nextHsv;
      lastEmittedRef.current = normalized;
      setHsv(nextHsv);
      setHexInput(normalized);
      onCommit(normalized);
    } else {
      setHexInput(currentHex);
    }
  };

  const radius = size / 2 - 1;
  const angleRad = (hsv.h * Math.PI) / 180;
  const handleX = size / 2 + Math.cos(angleRad) * hsv.s * radius;
  const handleY = size / 2 + Math.sin(angleRad) * hsv.s * radius;
  const brightnessPct = Math.round(hsv.v * 100);

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <span className="text-[11.5px] font-medium text-white/70">{label}</span>

      {/* Circular Hue / Saturation Wheel */}
      <div
        ref={wheelBoxRef}
        role="application"
        aria-label={`Roue de couleur ${label}`}
        onPointerDown={handleWheelPointerDown}
        onPointerMove={handleWheelPointerMove}
        onPointerUp={finishWheelDrag}
        onPointerCancel={finishWheelDrag}
        className="app-no-drag relative shrink-0 cursor-crosshair touch-none select-none rounded-full"
        style={{ width: size, height: size }}
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full rounded-full"
          style={{ width: size, height: size }}
        />

        {/* Draggable handle */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white transition-transform duration-75 ${
            draggingWheel ? 'scale-110' : 'scale-100'
          }`}
          style={{
            left: handleX,
            top: handleY,
            width: 16,
            height: 16,
            backgroundColor: currentHex,
            boxShadow: '0 2px 8px rgba(0,0,0,0.65), 0 0 0 1px rgba(0,0,0,0.35)',
          }}
        />
      </div>

      {/* Brightness slider */}
      <div
        className="app-no-drag relative flex h-5 items-center"
        style={{ width: size }}
      >
        <div
          className="h-[8px] w-full rounded-full border border-white/15"
          style={{
            background: `linear-gradient(to right, #000000, ${fullBrightnessHex})`,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 h-[14px] w-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/20 bg-white shadow-[0_2px_6px_rgba(0,0,0,0.55)]"
          style={{ left: `${brightnessPct}%` }}
        />
        <input
          type="range"
          min={0}
          max={100}
          value={brightnessPct}
          aria-label={`Luminosité ${label}`}
          onPointerDown={() => {
            isDraggingRef.current = true;
          }}
          onChange={handleBrightnessChange}
          onPointerUp={handleBrightnessCommit}
          onPointerCancel={handleBrightnessCommit}
          onKeyUp={handleBrightnessCommit}
          onBlur={handleBrightnessCommit}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>

      {/* Hex input */}
      <div
        className="app-no-drag flex items-center gap-1.5 rounded-[8px] border border-white/12 bg-black/30 px-2 py-1 focus-within:border-white/35"
        style={{ width: Math.min(size, 112) }}
      >
        <span
          aria-hidden="true"
          className="h-3 w-3 shrink-0 rounded-full border border-white/25"
          style={{ backgroundColor: currentHex }}
        />
        <input
          type="text"
          value={hexInput}
          maxLength={7}
          spellCheck={false}
          aria-label={`Code hexadécimal ${label}`}
          onFocus={() => {
            isInputFocusedRef.current = true;
          }}
          onChange={(e) => setHexInput(e.target.value)}
          onBlur={() => {
            isInputFocusedRef.current = false;
            commitHexInput();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              setHexInput(currentHex);
              e.currentTarget.blur();
            }
          }}
          className="w-full min-w-0 bg-transparent font-mono text-[11.5px] leading-none text-white/90 focus:outline-none"
        />
      </div>
    </div>
  );
};
