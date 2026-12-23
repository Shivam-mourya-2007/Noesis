import { HOME_LAYERS } from '../../pages/home/layers.config';
import type { RibbonController } from '../ribbon';

export interface PreloadResult {
  ribbonController: RibbonController | null;
}

export interface PreloaderHandle {
  /** Updates the counter during the 80..100 writing phase (p in 0..1) */
  setWritingProgress: (p: number) => void;
  /** Completes 80..100 while preloader stays opaque (for reloads / reduced motion), then finishes */
  completeWithoutWriting: (reducedMotion: boolean) => Promise<void>;
  /** Fades out and removes the loader elements at 100 and unlocks preloading scroll */
  finish: () => void;
  /** Cleans up timers and rAF */
  destroy: () => void;
}

const MIN_PRELOAD_MS = 1500;
const HARD_TIMEOUT_MS = 8000;

function formatCounter(val: number): string {
  return String(Math.min(100, Math.max(0, Math.round(val)))).padStart(3, '0');
}

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(resolve, resolve);
      } else {
        resolve();
      }
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

const FONT_FAMILIES = [
  { name: 'font-black-ops', descriptor: '400 1em "Black Ops One"' },
  { name: 'font-inter-400', descriptor: '400 1em "Inter"' },
  { name: 'font-inter-900', descriptor: '900 1em "Inter"' },
  { name: 'font-instrument-serif', descriptor: 'italic 400 1em "Instrument Serif"' },
  { name: 'font-dm-serif', descriptor: 'italic 400 1em "DM Serif Display"' }
];

export function createPreloaderUI(): PreloaderHandle {
  const root = document.getElementById('preloader');
  const counter = document.getElementById('preloaderCounter');

  let currentValue = 0;
  let finished = false;
  let finishTimer: number | null = null;
  let completeRafId: number | null = null;

  const renderValue = (val: number) => {
    const clamped = Math.min(100, Math.max(currentValue, val));
    currentValue = clamped;
    if (counter) {
      counter.textContent = formatCounter(clamped);
    }
  };

  const enterWritingPhase = () => {
    renderValue(80);
    root?.classList.add('is-writing');
  };

  const setWritingProgress = (p: number) => {
    if (finished) return;
    if (root && !root.classList.contains('is-writing')) {
      enterWritingPhase();
    }
    const clampedP = Math.min(1, Math.max(0, p));
    renderValue(80 + clampedP * 20);
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    if (completeRafId !== null) {
      cancelAnimationFrame(completeRafId);
      completeRafId = null;
    }
    renderValue(100);
    root?.classList.add('is-done');
    document.documentElement.classList.remove('is-preloading');
    finishTimer = window.setTimeout(() => {
      finishTimer = null;
      root?.remove();
    }, 320);
  };

  const completeWithoutWriting = async (reducedMotion: boolean): Promise<void> => {
    if (finished) return;
    if (reducedMotion || currentValue >= 100) {
      renderValue(100);
      finish();
      return;
    }

    const startVal = currentValue;
    const startTime = performance.now();
    const durationMs = 280;

    await new Promise<void>((resolve) => {
      const step = () => {
        if (finished) {
          completeRafId = null;
          resolve();
          return;
        }
        const t = Math.min(1, (performance.now() - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - t, 2);
        renderValue(startVal + (100 - startVal) * eased);
        if (t >= 1) {
          completeRafId = null;
          resolve();
          return;
        }
        completeRafId = requestAnimationFrame(step);
      };
      completeRafId = requestAnimationFrame(step);
    });

    finish();
  };

  const destroy = () => {
    if (completeRafId !== null) {
      cancelAnimationFrame(completeRafId);
      completeRafId = null;
    }
    if (finishTimer !== null) {
      window.clearTimeout(finishTimer);
      finishTimer = null;
    }
    document.documentElement.classList.remove('is-preloading');
    root?.remove();
  };

  return {
    setWritingProgress,
    completeWithoutWriting,
    finish,
    destroy,
    ...( { _renderValue: renderValue } as Record<string, unknown> )
  };
}

export async function runAssetPreloader(
  ui: PreloaderHandle,
  reducedMotion: boolean
): Promise<PreloadResult> {
  const internal = ui as PreloaderHandle & {
    _renderValue?: (v: number) => void;
  };
  const renderValue = internal._renderValue ?? (() => {});

  const startMs = performance.now();
  let targetProgress = 0;
  let displayedProgress = 0;
  let rafId: number | null = null;
  let ribbonController: RibbonController | null = null;

  interface TrackedTask {
    name: string;
    weight: number;
    run: () => Promise<void>;
  }

  const tasks: TrackedTask[] = [];

  if ('fonts' in document) {
    for (const font of FONT_FAMILIES) {
      tasks.push({
        name: font.name,
        weight: 3,
        run: async () => {
          await document.fonts.load(font.descriptor);
        }
      });
    }
  }

  // Key UI & cursor images (tracked individually)
  const imageUrls: Array<{ name: string; src: string }> = [
    { name: 'chrome-cursor-64', src: '/cursor/chrome-cursor-64.png' },
    { name: 'chrome-cursor-96', src: '/cursor/chrome-cursor-96.png' }
  ];

  const [logoMod, crowdMod, ribbonImgMod] = await Promise.all([
    HOME_LAYERS.hero ? import('../../assets/noesis-logo.png') : Promise.resolve(null),
    HOME_LAYERS.startProject ? import('../../assets/crowd/crowd-sheet.png') : Promise.resolve(null),
    HOME_LAYERS.ribbon ? import('../../assets/ribbon-silver.webp') : Promise.resolve(null)
  ]);

  if (logoMod) imageUrls.push({ name: 'noesis-logo', src: logoMod.default });
  if (crowdMod) imageUrls.push({ name: 'crowd-sheet', src: crowdMod.default });
  if (ribbonImgMod) imageUrls.push({ name: 'ribbon-silver', src: ribbonImgMod.default });

  for (const item of imageUrls) {
    tasks.push({
      name: item.name,
      weight: 4,
      run: () =>
        preloadImage(item.src).catch((err) => {
          console.warn(`[preloader] Asset failed (${item.name}):`, err);
        })
    });
  }

  if (HOME_LAYERS.ribbon) {
    const ribbonContainer = document.getElementById('homeRibbonContainer');
    if (ribbonContainer) {
      tasks.push({
        name: 'ribbon-webgl',
        weight: 35,
        run: async () => {
          const { initRibbon } = await import('../ribbon');
          ribbonController = initRibbon(ribbonContainer, { startPaused: true });
          await ribbonController.ready;
        }
      });
    }
  }

  // Only preload MacBook on >= 900px (never on mobile)
  if (HOME_LAYERS.about && window.innerWidth >= 900) {
    const { getTier } = await import('../about-process/tier');
    const tier = getTier();
    if (tier === 'static') {
      const posterImports = [
        () => import('../../assets/about/posters/poster-0.webp?url'),
        () => import('../../assets/about/posters/poster-1.webp?url'),
        () => import('../../assets/about/posters/poster-2.webp?url'),
        () => import('../../assets/about/posters/poster-3.webp?url'),
        () => import('../../assets/about/posters/poster-4.webp?url')
      ];
      posterImports.forEach((loadPoster, idx) => {
        tasks.push({
          name: `macbook-poster-${idx}`,
          weight: 6,
          run: async () => {
            const mod = await loadPoster();
            await preloadImage(mod.default);
          }
        });
      });
    } else {
      tasks.push({
        name: 'macbook-glb',
        weight: 30,
        run: async () => {
          const { preloadMacbookAsset } = await import('../about-process/macbook-stage');
          await preloadMacbookAsset();
        }
      });
    }
  }

  const totalWeight = tasks.reduce((sum, t) => sum + t.weight, 0) || 1;
  let completedWeight = 0;
  const pendingNames = new Set(tasks.map((t) => t.name));

  const tasksPromise = Promise.all(
    tasks.map((task) =>
      task
        .run()
        .catch((err) => {
          console.warn(`[preloader] Task failed (${task.name}):`, err);
        })
        .finally(() => {
          pendingNames.delete(task.name);
          completedWeight += task.weight;
          targetProgress = Math.min(80, (completedWeight / totalWeight) * 80);
          if (reducedMotion) {
            displayedProgress = Math.max(displayedProgress, targetProgress);
            renderValue(displayedProgress);
          }
        })
    )
  );

  let timeoutId: number | null = null;
  const timeoutPromise = new Promise<void>((resolve) => {
    timeoutId = window.setTimeout(() => {
      if (pendingNames.size > 0) {
        console.warn(
          `[preloader] Timed out after ${HARD_TIMEOUT_MS}ms waiting for: ${Array.from(pendingNames).join(', ')}`
        );
      }
      targetProgress = 80;
      resolve();
    }, HARD_TIMEOUT_MS);
  });

  await new Promise<void>((resolve) => {
    let tasksSettled = false;

    void Promise.race([tasksPromise, timeoutPromise]).then(() => {
      tasksSettled = true;
      targetProgress = 80;
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }
    });

    const tick = () => {
      const elapsed = performance.now() - startMs;

      if (reducedMotion) {
        displayedProgress = Math.max(displayedProgress, targetProgress);
      } else {
        const next = displayedProgress + (targetProgress - displayedProgress) * 0.16;
        displayedProgress = Math.max(displayedProgress, next);
      }

      if (tasksSettled && elapsed >= MIN_PRELOAD_MS && displayedProgress >= 79.4) {
        displayedProgress = 80;
        renderValue(80);
        rafId = null;
        resolve();
        return;
      }

      renderValue(displayedProgress);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });

  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }

  return { ribbonController };
}
