import { HOME_LAYERS } from '../../home-layers.config';
import type { RibbonController } from '../ribbon';

export interface PreloadResult {
  ribbonController: RibbonController | null;
}

export interface PreloaderHandle {
  /** Updates the counter & bar during the 80..100 writing phase (p in 0..1) */
  setWritingProgress: (p: number) => void;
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

async function preloadFonts(): Promise<void> {
  if (!('fonts' in document)) return;
  const families = [
    '400 1em "Black Ops One"',
    '400 1em "Inter"',
    '900 1em "Inter"',
    'italic 400 1em "Instrument Serif"',
    'italic 400 1em "DM Serif Display"'
  ];
  await Promise.allSettled(families.map((f) => document.fonts.load(f)));
  await document.fonts.ready;
}

export function createPreloaderUI(): PreloaderHandle {
  const root = document.getElementById('preloader');
  const bar = document.getElementById('preloaderBar');
  const counter = document.getElementById('preloaderCounter');

  let currentValue = 0;
  let finished = false;
  let finishTimer: number | null = null;

  const renderValue = (val: number) => {
    const clamped = Math.min(100, Math.max(currentValue, val));
    currentValue = clamped;
    if (bar) {
      bar.style.transform = `scaleX(${clamped / 100})`;
    }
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
    renderValue(100);
    root?.classList.add('is-done');
    document.documentElement.classList.remove('is-preloading');
    finishTimer = window.setTimeout(() => {
      finishTimer = null;
      root?.remove();
    }, 320);
  };

  const destroy = () => {
    if (finishTimer !== null) {
      window.clearTimeout(finishTimer);
      finishTimer = null;
    }
    document.documentElement.classList.remove('is-preloading');
    root?.remove();
  };

  return {
    setWritingProgress,
    finish,
    destroy,
    ...( { _renderValue: renderValue, _enterWritingPhase: enterWritingPhase } as Record<string, unknown> )
  };
}

export async function runAssetPreloader(
  ui: PreloaderHandle,
  reducedMotion: boolean
): Promise<PreloadResult> {
  const internal = ui as PreloaderHandle & {
    _renderValue?: (v: number) => void;
    _enterWritingPhase?: () => void;
  };
  const renderValue = internal._renderValue ?? (() => {});
  const enterWritingPhase = internal._enterWritingPhase ?? (() => {});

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

  const tasks: TrackedTask[] = [
    {
      name: 'fonts',
      weight: 15,
      run: preloadFonts
    }
  ];

  // Key UI & cursor images
  const imageUrls: Array<{ name: string; src: string }> = [
    { name: 'chrome-cursor-64', src: '/cursor/chrome-cursor-64.png' },
    { name: 'chrome-cursor-96', src: '/cursor/chrome-cursor-96.png' }
  ];

  if (HOME_LAYERS.hero) {
    const logoMod = await import('../../assets/noesis-logo.png');
    imageUrls.push({ name: 'noesis-logo', src: logoMod.default });
  }
  if (HOME_LAYERS.startProject) {
    const crowdMod = await import('../../assets/crowd/crowd-sheet.png');
    imageUrls.push({ name: 'crowd-sheet', src: crowdMod.default });
  }

  tasks.push({
    name: 'images',
    weight: 15,
    run: async () => {
      await Promise.all(
        imageUrls.map((item) =>
          preloadImage(item.src).catch((err) => {
            console.warn(`[preloader] Asset failed (${item.name}):`, err);
          })
        )
      );
    }
  });

  if (HOME_LAYERS.ribbon) {
    const ribbonContainer = document.getElementById('homeRibbonContainer');
    if (ribbonContainer) {
      tasks.push({
        name: 'ribbon-webgl',
        weight: 40,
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
      tasks.push({
        name: 'macbook-posters',
        weight: 30,
        run: async () => {
          const mods = await Promise.all([
            import('../../assets/about/posters/poster-0.webp?url'),
            import('../../assets/about/posters/poster-1.webp?url'),
            import('../../assets/about/posters/poster-2.webp?url'),
            import('../../assets/about/posters/poster-3.webp?url'),
            import('../../assets/about/posters/poster-4.webp?url')
          ]);
          await Promise.all(mods.map((m) => preloadImage(m.default)));
        }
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
      const minTimeCap = Math.min(80, (elapsed / MIN_PRELOAD_MS) * 80);
      const effectiveTarget = Math.min(targetProgress, minTimeCap);

      if (reducedMotion) {
        displayedProgress = Math.max(displayedProgress, effectiveTarget);
      } else {
        const next = displayedProgress + (effectiveTarget - displayedProgress) * 0.14;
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

  enterWritingPhase();
  return { ribbonController };
}
