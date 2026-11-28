/**
 * Central design tokens for the TnK Music brand identity.
 *
 * Primary Brand: Electric Purple (#8B5CF6)
 * Pressed/Active: #7C3AED
 * Secondary Accent: #A78BFA
 * Subtle Highlight: #C4B5FD
 * Background: Deep Obsidian (#0A0A0C)
 */
export const BRAND_COLORS = {
  primary: "#8B5CF6",
  pressed: "#7C3AED",
  accent: "#A78BFA",
  highlight: "#C4B5FD",
  background: "#0A0A0C",
} as const;

export type BrandColor = keyof typeof BRAND_COLORS;
