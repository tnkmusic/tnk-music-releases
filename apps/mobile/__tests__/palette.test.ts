import type { ImageColorsResult } from "react-native-image-colors";
import {
  clearPaletteCache,
  curateArtworkPalette,
  hexToRgb,
  hslToRgb,
  isMuddyOrUnpleasant,
  rgbToHex,
  rgbToHsl,
} from "@/utils/palette";

const mockAndroidColors = (
  props: Record<string, string | undefined>,
): ImageColorsResult =>
  ({
    platform: "android",
    dominant: "#000000",
    vibrant: "#000000",
    darkVibrant: "#000000",
    lightVibrant: "#000000",
    darkMuted: "#000000",
    muted: "#000000",
    lightMuted: "#000000",
    average: "#000000",
    ...props,
  }) as unknown as ImageColorsResult;

describe("palette", () => {
  beforeEach(() => {
    clearPaletteCache();
  });

  describe("color conversions", () => {
    it("converts hex to RGB and back", () => {
      const rgb = hexToRgb("#8B5CF6");
      expect(rgb).toEqual({ r: 139, g: 92, b: 246 });
      expect(rgbToHex(139, 92, 246)).toBe("#8b5cf6");
    });

    it("converts RGB to HSL and back", () => {
      // Red #FF0000 -> h: 0, s: 1, l: 0.5
      const redHsl = rgbToHsl(255, 0, 0);
      expect(redHsl.h).toBe(0);
      expect(redHsl.s).toBe(1);
      expect(redHsl.l).toBe(0.5);

      const redRgb = hslToRgb(redHsl.h, redHsl.s, redHsl.l);
      expect(redRgb).toEqual({ r: 255, g: 0, b: 0 });
    });
  });

  describe("isMuddyOrUnpleasant", () => {
    it("identifies muddy olive and murky yellow-green tones as unpleasant", () => {
      // Olive drab: h 65°, s 40%, l 30%
      expect(isMuddyOrUnpleasant(65, 0.4, 0.3)).toBe(true);
      // Murky khaki: h 55°, s 30%, l 35%
      expect(isMuddyOrUnpleasant(55, 0.3, 0.35)).toBe(true);
      // Fecal brown: h 35°, s 40%, l 25%
      expect(isMuddyOrUnpleasant(35, 0.4, 0.25)).toBe(true);
    });

    it("allows clear vibrant hues (red, purple, blue)", () => {
      // Jailer 2 red: h 358°, s 85%, l 45%
      expect(isMuddyOrUnpleasant(358, 0.85, 0.45)).toBe(false);
      // Electric purple: h 258°, s 90%, l 66%
      expect(isMuddyOrUnpleasant(258, 0.9, 0.66)).toBe(false);
      // Deep blue: h 210°, s 75%, l 50%
      expect(isMuddyOrUnpleasant(210, 0.75, 0.5)).toBe(false);
    });
  });

  describe("curateArtworkPalette", () => {
    it("creates a deep red/burgundy atmosphere for Jailer 2 album", () => {
      const jailerColors: ImageColorsResult = {
        platform: "android",
        dominant: "#990000",
        vibrant: "#D31010",
        darkVibrant: "#5A0000",
        lightVibrant: "#FF4D4D",
        darkMuted: "#330000",
        muted: "#803333",
        lightMuted: "#CC8888",
        average: "#661111",
      };

      const palette = curateArtworkPalette(jailerColors, "artwork://jailer-2");
      expect(palette.isNeutral).toBe(false);
      expect(palette.primaryAccent).toBe("#8B5CF6");
      // Atmospheric color should be deep red / burgundy
      const rgb = hexToRgb(palette.baseHex);
      expect(rgb).not.toBeNull();
      if (rgb) {
        expect(rgb.r).toBeGreaterThan(rgb.g * 2);
        expect(rgb.r).toBeGreaterThan(rgb.b * 2);
      }
    });

    it("rejects muddy olive swatches on albums like Huey Lewis and picks vibrant accent or dark fallback", () => {
      const hueyLewisColors = mockAndroidColors({
        darkMuted: "#4A422D", // Muddy olive brown
        muted: "#63583C", // Muddy khaki
        average: "#3A3628", // Muddy dark olive
        darkVibrant: undefined,
        dominant: "#2C281E", // Muddy dark tone
        vibrant: "#3A7E9E", // Clean blue accent from album banner
        lightVibrant: "#5EB1D6",
        lightMuted: "#A39E88",
      });

      const palette = curateArtworkPalette(
        hueyLewisColors,
        "artwork://huey-lewis",
      );
      expect(palette.isNeutral).toBe(false);
      // It should have selected the clean blue accent (#3A7E9E) instead of the olive brown
      const rgb = hexToRgb(palette.baseHex);
      expect(rgb).not.toBeNull();
      if (rgb) {
        expect(rgb.b).toBeGreaterThan(rgb.r);
      }
    });

    it("falls back to clean dark obsidian (#121216) when all swatches are muddy or achromatic", () => {
      const muddyColors = mockAndroidColors({
        darkMuted: "#4A422D", // Muddy olive
        muted: "#63583C", // Muddy olive
        average: "#3A3628", // Muddy olive
        dominant: "#2C281E", // Muddy
        vibrant: undefined,
        darkVibrant: undefined,
        lightVibrant: undefined,
        lightMuted: undefined,
      });

      const palette = curateArtworkPalette(muddyColors, "artwork://muddy-only");
      expect(palette.isNeutral).toBe(true);
      expect(palette.baseHex).toBe("#121216");
      expect(palette.darkAtmosphere).toBe("rgba(18, 18, 22, 0.70)");
    });

    it("falls back to clean dark obsidian (#121216) on grayscale / B&W album covers", () => {
      const bwColors = mockAndroidColors({
        dominant: "#222222",
        vibrant: "#555555",
        darkVibrant: "#111111",
        lightVibrant: "#888888",
        darkMuted: "#1a1a1a",
        muted: "#444444",
        lightMuted: "#aaaaaa",
        average: "#333333",
      });

      const palette = curateArtworkPalette(bwColors, "artwork://black-white");
      expect(palette.isNeutral).toBe(true);
      expect(palette.baseHex).toBe("#121216");
    });

    it("caches palettes by artwork key to prevent color flickering", () => {
      const mockColors = mockAndroidColors({
        vibrant: "#8B5CF6",
      });

      const palette1 = curateArtworkPalette(mockColors, "artwork://track-1");
      const palette2 = curateArtworkPalette(mockColors, "artwork://track-1");
      expect(palette1).toBe(palette2);

      const paletteOther = curateArtworkPalette(
        mockAndroidColors({ vibrant: "#EF4444" }),
        "artwork://track-2",
      );
      expect(paletteOther).not.toBe(palette1);
    });
  });
});
