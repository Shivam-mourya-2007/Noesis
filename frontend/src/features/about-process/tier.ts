export type PerformanceTier = 'high' | 'low' | 'static';

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

export function getTier(): PerformanceTier {
  if (typeof window === 'undefined') return 'static';
  if (!hasWebGL()) return 'static';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'static';

  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = nav.deviceMemory;
  const cores = nav.hardwareConcurrency;

  if (typeof mem === 'number' && mem <= 2) return 'static';
  if (
    (typeof cores === 'number' && cores <= 4) ||
    (typeof mem === 'number' && mem <= 4) ||
    window.innerWidth < 768
  ) {
    return 'low';
  }

  return 'high';
}
