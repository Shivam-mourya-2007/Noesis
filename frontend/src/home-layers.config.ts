/**
 * Layer visibility and initialization switches for the NOESIS home page.
 * Turning any switch to `true` mounts and initializes that layer again.
 */
export const HOME_LAYERS = {
  header: true,
  background: true,
  ribbon: true,
  cursorAura: true,
  scrollProgress: true,
  hero: true,
  services: true,
  portfolio: true,
  about: true,
  testimonials: true,
  faq: true,
  startProject: true,
  footer: true
} as const;

export type HomeLayerKey = keyof typeof HOME_LAYERS;
