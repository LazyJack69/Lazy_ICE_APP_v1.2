export type RGB = { r: number; g: number; b: number };

export const ICE_BLUE_FALLBACK = '#7FD3FF';

export function hexToRgb(hex: string): RGB {
  const cleaned = hex.trim().replace(/^#/, '');
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }
  if (cleaned.length >= 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }
  return { r: 127, g: 211, b: 255 };
}

export function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  const clamped = Math.min(1, Math.max(0, t));
  return {
    r: a.r + (b.r - a.r) * clamped,
    g: a.g + (b.g - a.g) * clamped,
    b: a.b + (b.b - a.b) * clamped,
  };
}

export function rgbaStr(rgb: RGB, alpha: number): string {
  const a = Math.min(1, Math.max(0, alpha));
  return `rgba(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}, ${a.toFixed(3)})`;
}

export function hexWithAlpha(hex: string, alpha: number): string {
  return rgbaStr(hexToRgb(hex), alpha);
}

export function getDominantColor(palette: string[], fallback = ICE_BLUE_FALLBACK): string {
  if (Array.isArray(palette) && palette.length > 0 && palette[0]) {
    return palette[0];
  }
  return fallback;
}

export type HSV = { h: number; s: number; v: number };

const HEX_COLOR_REGEX = /^#[0-9a-f]{6}$/i;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_REGEX.test(value.trim());
}

export function normalizeHexColor(value: string, fallback = '#7fd3ff'): string {
  const trimmed = value.trim();
  return HEX_COLOR_REGEX.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

function toHexByte(n: number): string {
  const clamped = Math.min(255, Math.max(0, Math.round(n)));
  return clamped.toString(16).padStart(2, '0');
}

export function rgbToHex(rgb: RGB): string {
  return `#${toHexByte(rgb.r)}${toHexByte(rgb.g)}${toHexByte(rgb.b)}`;
}

export function rgbToHsv(rgb: RGB): HSV {
  const r = Math.min(1, Math.max(0, rgb.r / 255));
  const g = Math.min(1, Math.max(0, rgb.g / 255));
  const b = Math.min(1, Math.max(0, rgb.b / 255));

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta > 0) {
    if (max === r) {
      h = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
      h = 60 * ((b - r) / delta + 2);
    } else {
      h = 60 * ((r - g) / delta + 4);
    }
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : delta / max;
  return { h, s, v: max };
}

export function hsvToRgb(h: number, s: number, v: number): RGB {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.min(1, Math.max(0, s));
  const vv = Math.min(1, Math.max(0, v));

  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hh < 60) {
    r1 = c;
    g1 = x;
  } else if (hh < 120) {
    r1 = x;
    g1 = c;
  } else if (hh < 180) {
    g1 = c;
    b1 = x;
  } else if (hh < 240) {
    g1 = x;
    b1 = c;
  } else if (hh < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: (r1 + m) * 255,
    g: (g1 + m) * 255,
    b: (b1 + m) * 255,
  };
}

export function hexToHsv(hex: string): HSV {
  return rgbToHsv(hexToRgb(hex));
}

export function hsvToHex(h: number, s: number, v: number): string {
  return rgbToHex(hsvToRgb(h, s, v));
}

export function lighterHex(hex: string, amount = 0.38): string {
  const base = hexToRgb(hex);
  return rgbToHex(lerpRgb(base, { r: 255, g: 255, b: 255 }, amount));
}

export function mixOrDarkerHex(primaryHex: string, secondaryHex: string | null): string {
  const p = hexToRgb(primaryHex);
  if (secondaryHex) {
    const s = hexToRgb(secondaryHex);
    return rgbToHex(lerpRgb(p, s, 0.5));
  }
  return rgbToHex(lerpRgb(p, { r: 10, g: 12, b: 18 }, 0.38));
}

