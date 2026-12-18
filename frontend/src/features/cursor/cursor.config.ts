/**
 * Single source of truth for cursor display widths (CSS px).
 */
export const CURSOR_CONFIG = {
  /** CSS width (px) of the large chrome arrow that writes NOESIS in the intro */
  INTRO_CURSOR_WIDTH: 60,
  /** CSS width (px) of the post-intro site pointer */
  SITE_CURSOR_WIDTH: 22,
  /** Hover scale multiplier over interactive elements */
  HOVER_SCALE: 1.15,
  /** Active mousedown scale multiplier */
  PRESS_SCALE: 0.92
} as const;

export const INTRO_CURSOR_WIDTH = CURSOR_CONFIG.INTRO_CURSOR_WIDTH;
export const SITE_CURSOR_WIDTH = CURSOR_CONFIG.SITE_CURSOR_WIDTH;
