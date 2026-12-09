import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import poster0Url from '../../assets/about/posters/poster-0.webp?url';
import poster1Url from '../../assets/about/posters/poster-1.webp?url';
import poster2Url from '../../assets/about/posters/poster-2.webp?url';
import poster3Url from '../../assets/about/posters/poster-3.webp?url';
import poster4Url from '../../assets/about/posters/poster-4.webp?url';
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

const POSTER_URLS = [poster0Url, poster1Url, poster2Url, poster3Url, poster4Url] as const;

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

export function initAboutProcess(
  options: AboutProcessOptions
): AboutProcessController {
  const { section, onStageActiveChange } = options;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tier: PerformanceTier = getTier();
  let destroyed = false;

  const lineFill = section.querySelector<HTMLElement>('#processLineFill');
  const steps = Array.from(section.querySelectorAll<HTMLElement>('.process-step'));
  const stageWrap = section.querySelector<HTMLElement>('#aboutStageWrap');
  const canvas = section.querySelector<HTMLCanvasElement>('#aboutMacbookCanvas');
  const posterImgs = Array.from(
    section.querySelectorAll<HTMLImageElement>('.about-poster-img')
  );

  posterImgs.forEach((img, i) => {
    img.src = POSTER_URLS[i] ?? POSTER_URLS[0];
  });

  let stageController: MacbookStageController | null = null;
  let threeLoadStarted = false;
  let lastProgress = 0;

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
    stageWrap?.classList.remove('is-webgl-ready');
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

  // Reduced-motion path: no pin, no scrub, open-pose poster + plain step list
  if (reducedMotion) {
    section.classList.add('is-reduced-motion');
    posterImgs.forEach((img, idx) => {
      img.classList.toggle('is-visible', idx === 4);
    });
    if (lineFill) {
      lineFill.style.transform = 'scaleY(1)';
    }
    steps.forEach((s) => s.classList.add('is-active'));
    return {
      destroy: () => {
        destroyed = true;
      }
    };
  }

  // Lazy-load Three.js + GLTFLoader + MeshoptDecoder only within ~1.5 viewports
  const loadWebGLStage = async (): Promise<void> => {
    if (destroyed || threeLoadStarted || tier === 'static' || !canvas) return;
    threeLoadStarted = true;

    try {
      const { createMacbookStage } = await import('./macbook-stage');
      if (destroyed || (tier as PerformanceTier) === 'static') return;

      stageController = createMacbookStage({
        canvas,
        initialTier: tier,
        onReady: () => {
          if (destroyed) return;
          stageController?.setTargetProgress(lastProgress);
          stageWrap?.classList.add('is-webgl-ready');
        },
        onFallbackToStatic: () => {
          switchToStatic();
        }
      });
    } catch {
      switchToStatic();
    }
  };

  let proximityObserver: IntersectionObserver | null = null;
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

  // Initial poster visible until WebGL is ready
  posterImgs.forEach((img, idx) => {
    img.classList.toggle('is-visible', idx === 0);
  });

  // ScrollTrigger: pin on desktop >=1024px (+=450%, scrub 0.8), sticky on <1024px
  const mm = gsap.matchMedia();

  mm.add('(min-width: 1024px)', () => {
    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: '+=450%',
      pin: true,
      scrub: 0.8,
      invalidateOnRefresh: true,
      refreshPriority: 6,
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
    return () => st.kill();
  });

  mm.add('(max-width: 1023px)', () => {
    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
      invalidateOnRefresh: true,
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
    return () => st.kill();
  });

  const onResize = (): void => {
    stageController?.resize();
  };
  window.addEventListener('resize', onResize, { passive: true });

  return {
    destroy: () => {
      destroyed = true;
      proximityObserver?.disconnect();
      mm.revert();
      window.removeEventListener('resize', onResize);
      stageController?.destroy();
      stageController = null;
    }
  };
}
