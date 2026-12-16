import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getTier, type PerformanceTier } from './tier';
import type { MacbookStageController } from './macbook-stage';
import './about-process.css';

export interface AboutProcessOptions {
  section: HTMLElement;
  onStageActiveChange?: (active: boolean) => void;
}

export interface AboutProcessController {
  destroy: () => void;
}

async function loadPosterUrls(): Promise<string[]> {
  const mods = await Promise.all([
    import('../../assets/about/posters/poster-0.webp?url'),
    import('../../assets/about/posters/poster-1.webp?url'),
    import('../../assets/about/posters/poster-2.webp?url'),
    import('../../assets/about/posters/poster-3.webp?url'),
    import('../../assets/about/posters/poster-4.webp?url')
  ]);
  return mods.map((m) => m.default);
}

function getActiveStepIndex(p: number): number {
  if (p < 0.2) return -1;
  if (p < 0.4) return 0;
  if (p < 0.6) return 1;
  if (p < 0.8) return 2;
  return 3;
}

function getPosterIndexForProgress(p: number): number {
  if (p < 0.2) return 0;
  if (p < 0.4) return 1;
  if (p < 0.6) return 2;
  if (p < 0.8) return 3;
  return 4;
}

function createStageWrapElement(): {
  stageWrap: HTMLDivElement;
  canvas: HTMLCanvasElement;
  posterImgs: HTMLImageElement[];
} {
  const stageWrap = document.createElement('div');
  stageWrap.className = 'about-stage-wrap';
  stageWrap.id = 'aboutStageWrap';

  const canvas = document.createElement('canvas');
  canvas.className = 'about-stage-canvas';
  canvas.id = 'aboutMacbookCanvas';
  canvas.setAttribute('aria-label', 'Interactive 3D MacBook showing NOESIS editing workflow');

  const postersDiv = document.createElement('div');
  postersDiv.className = 'about-posters';
  postersDiv.setAttribute('aria-hidden', 'true');

  const posterImgs: HTMLImageElement[] = [];
  for (let i = 0; i < 5; i++) {
    const img = document.createElement('img');
    img.className = 'about-poster-img';
    img.alt = '';
    img.decoding = 'async';
    if (i > 0) img.loading = 'lazy';
    postersDiv.appendChild(img);
    posterImgs.push(img);
  }

  stageWrap.appendChild(canvas);
  stageWrap.appendChild(postersDiv);
  return { stageWrap, canvas, posterImgs };
}

export function initAboutProcess(
  options: AboutProcessOptions
): AboutProcessController {
  const { section, onStageActiveChange } = options;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const grid = section.querySelector<HTMLElement>('.about-process-grid');
  const lineFill = section.querySelector<HTMLElement>('#processLineFill');
  const steps = Array.from(section.querySelectorAll<HTMLElement>('.process-step'));

  const mm = gsap.matchMedia();

  // Desktop / tablet (>= 900px): 3D MacBook + poster fallback + ScrollTrigger
  mm.add(
    {
      isDesktop: '(min-width: 1024px)',
      isTablet: '(min-width: 900px) and (max-width: 1023px)'
    },
    (context) => {
      const isPinnedDesktop = Boolean(context.conditions?.isDesktop);
    let mediaDisposed = false;
    let tier: PerformanceTier = getTier();
    let stageController: MacbookStageController | null = null;
    let threeLoadStarted = false;
    let lastProgress = 0;
    let proximityObserver: IntersectionObserver | null = null;

    const { stageWrap, canvas, posterImgs } = createStageWrapElement();
    grid?.appendChild(stageWrap);

    void loadPosterUrls().then((urls) => {
      if (mediaDisposed) return;
      posterImgs.forEach((img, i) => {
        img.src = urls[i] ?? urls[0];
      });
    });

    const applyStepState = (p: number): void => {
      lastProgress = p;
      if (lineFill) {
        lineFill.style.transform = `scaleY(${p})`;
      }

      const activeIdx = getActiveStepIndex(p);
      steps.forEach((step, idx) => {
        const isActive = idx === activeIdx;
        const isNeutral = activeIdx === -1;
        step.classList.toggle('is-active', isActive);
        step.classList.toggle('is-dimmed', !isNeutral && !isActive);
      });

      if (tier === 'static' && !reducedMotion) {
        const posterIdx = getPosterIndexForProgress(p);
        posterImgs.forEach((img, idx) => {
          img.classList.toggle('is-visible', idx === posterIdx);
        });
      }

      stageController?.setTargetProgress(p);
    };

    const switchToStatic = (): void => {
      tier = 'static';
      stageWrap.classList.remove('is-webgl-ready');
      stageController?.destroy();
      stageController = null;
      if (reducedMotion) {
        posterImgs.forEach((img, idx) => {
          img.classList.toggle('is-visible', idx === 4);
        });
      } else {
        applyStepState(lastProgress);
      }
    };

    if (reducedMotion) {
      section.classList.add('is-reduced-motion');
      posterImgs.forEach((img, idx) => {
        img.classList.toggle('is-visible', idx === 4);
      });
      if (lineFill) {
        lineFill.style.transform = 'scaleY(1)';
      }
      steps.forEach((s) => s.classList.add('is-active'));
      return () => {
        mediaDisposed = true;
        section.classList.remove('is-reduced-motion');
        steps.forEach((s) => s.classList.remove('is-active', 'is-dimmed'));
        stageWrap.remove();
      };
    }

    const loadWebGLStage = async (): Promise<void> => {
      if (mediaDisposed || threeLoadStarted || tier === 'static') return;
      threeLoadStarted = true;

      try {
        const { createMacbookStage } = await import('./macbook-stage');
        if (mediaDisposed || (tier as PerformanceTier) === 'static') return;

        stageController = createMacbookStage({
          canvas,
          initialTier: tier,
          onReady: () => {
            if (mediaDisposed) return;
            stageController?.setTargetProgress(lastProgress);
            stageWrap.classList.add('is-webgl-ready');
          },
          onFallbackToStatic: () => {
            switchToStatic();
          }
        });
      } catch {
        switchToStatic();
      }
    };

    if (tier !== 'static' && 'IntersectionObserver' in window) {
      proximityObserver = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            proximityObserver?.disconnect();
            proximityObserver = null;
            void loadWebGLStage();
          }
        },
        { rootMargin: '150% 0px 150% 0px' }
      );
      proximityObserver.observe(section);
    } else if (tier !== 'static') {
      void loadWebGLStage();
    }

    posterImgs.forEach((img, idx) => {
      img.classList.toggle('is-visible', idx === 0);
    });

    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: isPinnedDesktop ? '+=450%' : 'bottom bottom',
      pin: isPinnedDesktop,
      scrub: isPinnedDesktop ? 0.8 : 0.6,
      invalidateOnRefresh: true,
      refreshPriority: isPinnedDesktop ? 6 : 0,
      onUpdate: (self) => applyStepState(self.progress),
      onEnter: () => {
        stageController?.setActive(true);
        onStageActiveChange?.(true);
      },
      onEnterBack: () => {
        stageController?.setActive(true);
        onStageActiveChange?.(true);
      },
      onLeave: () => {
        stageController?.setActive(false);
        onStageActiveChange?.(false);
      },
      onLeaveBack: () => {
        stageController?.setActive(false);
        onStageActiveChange?.(false);
      }
    });

    const onResize = (): void => {
      stageController?.resize();
    };
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      mediaDisposed = true;
      proximityObserver?.disconnect();
      proximityObserver = null;
      window.removeEventListener('resize', onResize);
      st.kill();
      stageController?.destroy();
      stageController = null;
      onStageActiveChange?.(false);
      steps.forEach((s) => s.classList.remove('is-active', 'is-dimmed'));
      if (lineFill) {
        lineFill.style.transform = '';
      }
      stageWrap.remove();
    };
    }
  );

  // Mobile (< 900px): No 3D MacBook, no pin, all 4 steps readable with light fade-up
  mm.add('(max-width: 899px)', () => {
    steps.forEach((s) => {
      s.classList.add('is-active');
      s.classList.remove('is-dimmed');
    });
    if (lineFill) {
      lineFill.style.transform = 'scaleY(1)';
    }

    if (reducedMotion) {
      return () => {
        steps.forEach((s) => s.classList.remove('is-active'));
      };
    }

    const tweens = steps.map((step) =>
      gsap.from(step, {
        y: 18,
        opacity: 0,
        duration: 0.5,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: step,
          start: 'top 86%',
          once: true
        }
      })
    );

    return () => {
      tweens.forEach((tw) => {
        tw.scrollTrigger?.kill();
        tw.kill();
      });
      steps.forEach((s) => {
        s.classList.remove('is-active');
        gsap.set(s, { clearProps: 'transform,opacity' });
      });
      if (lineFill) {
        lineFill.style.transform = '';
      }
    };
  });

  return {
    destroy: () => {
      mm.revert();
    }
  };
}
