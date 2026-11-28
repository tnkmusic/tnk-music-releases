import type { ImageColorsResult } from "react-native-image-colors";
import { BRAND_COLORS } from "@/config/theme";

export interface CuratedPalette {
  primaryAccent: string;
  darkAtmosphere: string;
  glowColor: string;
  baseHex: string;
  isNeutral: boolean;
}

export function hexToRgb(
  hex: string,
): { r: number; g: number; b: number } | null {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }
  return null;
}

export function rgbToHsl(
  r: number,
  g: number,
  b: number,
): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  h = Math.round(h * 60);
  return { h, s, l };
}

export function hslToRgb(
  h: number,
  s: number,
  l: number,
): { r: number; g: number; b: number } {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (h % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hp >= 0 && hp < 1) {
    r1 = c;
    g1 = x;
    b1 = 0;
  } else if (hp >= 1 && hp < 2) {
    r1 = x;
    g1 = c;
    b1 = 0;
  } else if (hp >= 2 && hp < 3) {
    r1 = 0;
    g1 = c;
    b1 = x;
  } else if (hp >= 3 && hp < 4) {
    r1 = 0;
    g1 = x;
    b1 = c;
  } else if (hp >= 4 && hp < 5) {
    r1 = x;
    g1 = 0;
    b1 = c;
  } else if (hp >= 5 && hp < 6) {
    r1 = c;
    g1 = 0;
    b1 = x;
  }

  const m = l - c / 2;
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Identifies whether a color in HSL is in the muddy olive / dirty brown zone.
 * Olive / yellow-green (50° - 90°) almost always degrades into dirty murky tones
 * when rendered as a darkened ambient player background.
 * Earthy brown / khaki (28° - 50°) is muddy when saturation or lightness is low/moderate.
 */
export function isMuddyOrUnpleasant(h: number, s: number, l: number): boolean {
  if (h >= 45 && h <= 95) {
    // Olive / moss / murky yellow-green
    return true;
  }
  if (h >= 28 && h < 45) {
    // Dirty brown / khaki
    return s < 0.65 || l < 0.45;
  }
  return false;
}

const DEFAULT_FALLBACK_PALETTE: CuratedPalette = {
  primaryAccent: BRAND_COLORS.primary,
  darkAtmosphere: "rgba(18, 18, 22, 0.70)",
  glowColor: "rgba(139, 92, 246, 0.18)",
  baseHex: "#121216",
  isNeutral: true,
};

const MAX_CACHE_SIZE = 60;
const paletteCache = new Map<string, CuratedPalette>();

export function clearPaletteCache(): void {
  paletteCache.clear();
}

interface SwatchCandidate {
  hex: string;
  source: string;
  rgb: { r: number; g: number; b: number };
  hsl: { h: number; s: number; l: number };
  score: number;
}

/**
 * Extracts and curates a rich, dark atmospheric palette from album artwork colors.
 * Rejects muddy olive/brown tones and accentuates signature colors (deep red, electric purple/blue).
 * Results are cached by artworkKey.
 */
export function curateArtworkPalette(
  colors?: ImageColorsResult | null,
  artworkKey?: string | null,
): CuratedPalette {
  if (artworkKey) {
    const cached = paletteCache.get(artworkKey);
    if (cached) return cached;
  }

  if (!colors) {
    return DEFAULT_FALLBACK_PALETTE;
  }

  // Collect candidate hex values depending on platform
  const rawList: { hex: string | undefined | null; source: string }[] = [];

  if (colors.platform === "android") {
    rawList.push({ hex: colors.darkVibrant, source: "darkVibrant" });
    rawList.push({ hex: colors.vibrant, source: "vibrant" });
    rawList.push({ hex: colors.dominant, source: "dominant" });
    rawList.push({ hex: colors.lightVibrant, source: "lightVibrant" });
    rawList.push({ hex: colors.average, source: "average" });
    rawList.push({ hex: colors.muted, source: "muted" });
    rawList.push({ hex: colors.darkMuted, source: "darkMuted" });
  } else if (colors.platform === "ios") {
    rawList.push({ hex: colors.background, source: "background" });
    rawList.push({ hex: colors.primary, source: "primary" });
    rawList.push({ hex: colors.secondary, source: "secondary" });
    rawList.push({ hex: colors.detail, source: "detail" });
  } else {
    // web / other
    const anyColors = colors as unknown as Record<string, string | undefined>;
    rawList.push({ hex: anyColors.darkVibrant, source: "darkVibrant" });
    rawList.push({ hex: anyColors.vibrant, source: "vibrant" });
    rawList.push({ hex: anyColors.dominant, source: "dominant" });
    rawList.push({ hex: anyColors.primary, source: "primary" });
    rawList.push({ hex: anyColors.background, source: "background" });
  }

  const candidates: SwatchCandidate[] = [];

  for (const item of rawList) {
    if (!item.hex || typeof item.hex !== "string") continue;
    const rgb = hexToRgb(item.hex);
    if (!rgb) continue;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

    // Reject muddy olive/brown colors
    if (isMuddyOrUnpleasant(hsl.h, hsl.s, hsl.l)) {
      continue;
    }

    // Check for near-neutral/grayscale
    if (hsl.s < 0.12) {
      continue;
    }

    let score = hsl.s * 80;

    // Source weighting
    if (item.source === "darkVibrant") score += 35;
    else if (item.source === "vibrant") score += 30;
    else if (item.source === "dominant") score += 20;
    else if (item.source === "primary") score += 25;
    else if (item.source === "darkMuted") score -= 20;

    // Hue preference: award signature music-player hues
    // Reds/Crimsons (Jailer 2 signature)
    if (hsl.h <= 22 || hsl.h >= 340) {
      score += 35;
    }
    // Purples/Violets/Magentas (Electric Purple brand harmony)
    else if (hsl.h >= 245 && hsl.h <= 325) {
      score += 30;
    }
    // Deep Blues/Cyans
    else if (hsl.h >= 175 && hsl.h < 245) {
      score += 25;
    }

    candidates.push({
      hex: item.hex,
      source: item.source,
      rgb,
      hsl,
      score,
    });
  }

  let result: CuratedPalette;

  if (candidates.length === 0) {
    result = DEFAULT_FALLBACK_PALETTE;
  } else {
    // Pick candidate with highest score
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];

    // Tune chosen hue to a rich dark atmospheric tone
    // Lightness clamped to a deep 12% - 17%
    const targetL = Math.min(0.17, Math.max(0.11, best.hsl.l * 0.45));
    const targetS = Math.min(1, Math.max(best.hsl.s, 0.65));
    const darkRgb = hslToRgb(best.hsl.h, targetS, targetL);
    const darkAtmosphere = `rgba(${darkRgb.r}, ${darkRgb.g}, ${darkRgb.b}, 0.65)`;
    const baseHex = rgbToHex(darkRgb.r, darkRgb.g, darkRgb.b);

    // Glow: brighter with lower alpha
    const glowL = Math.min(0.48, Math.max(0.32, best.hsl.l * 0.9));
    const glowRgb = hslToRgb(best.hsl.h, Math.min(1, best.hsl.s * 1.1), glowL);
    const glowColor = `rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, 0.40)`;

    result = {
      primaryAccent: BRAND_COLORS.primary,
      darkAtmosphere,
      glowColor,
      baseHex,
      isNeutral: false,
    };
  }

  if (artworkKey) {
    if (paletteCache.size >= MAX_CACHE_SIZE) {
      const firstKey = paletteCache.keys().next().value;
      if (firstKey) paletteCache.delete(firstKey);
    }
    paletteCache.set(artworkKey, result);
  }

  return result;
}
