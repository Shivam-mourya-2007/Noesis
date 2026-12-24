import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';
import {
  SERVICES,
  SERVICES_CONFIG,
  SERVICES_GLANCE_STATS,
  SERVICES_META,
  SHORTS_REELS_META,
  extractYouTubeId,
  getYouTubeThumbUrl,
  type ServiceAspect,
  type ServiceItem
} from '../../data/services.data';
import { buildWaterPillHtml, initWaterPills } from './water-pill';
import './services-showcase.css';

export interface ServicesShowcaseOptions {
  container: HTMLElement;
  lenis?: Lenis | null;
}

export interface ServicesShowcaseController {
  destroy: () => void;
}

const WARP_CLIP_LEFT =
  'polygon(7% 5%, 50% 1.5%, 96% 0%, 98.5% 50%, 93% 95%, 50% 98.5%, 4% 100%, 1.5% 50%)';
const WARP_CLIP_RIGHT =
  'polygon(4% 0%, 50% 1.5%, 93% 5%, 98.5% 50%, 96% 100%, 50% 98.5%, 7% 95%, 1.5% 50%)';
const CLEAN_CLIP =
  'polygon(0% 0%, 50% 0%, 100% 0%, 100% 50%, 100% 100%, 50% 100%, 0% 100%, 0% 50%)';

function buildMetaHtml(item: ServiceItem): string {
  const parts: string[] = [];

  if (item.creatorName?.trim()) {
    const creatorHtml = item.creatorUrl?.trim()
      ? `<a class="service-meta-link" href="${item.creatorUrl}" target="_blank" rel="noopener noreferrer">${item.creatorName}</a>`
      : `<span>${item.creatorName}</span>`;
    parts.push(
      `<div class="service-meta-item"><span class="service-meta-label">Creator</span><span class="service-meta-value">${creatorHtml}</span></div>`
    );
  }

  if (item.turnaround.trim()) {
    parts.push(
      `<div class="service-meta-item"><span class="service-meta-label">Turnaround</span><span class="service-meta-value">${item.turnaround}</span></div>`
    );
  }

  const m = item.metrics;
  if (m?.views?.trim()) {
    parts.push(
      `<div class="service-meta-item"><span class="service-meta-label">Views</span><span class="service-meta-value">${m.views}</span></div>`
    );
  }
  if (m?.likes?.trim()) {
    parts.push(
      `<div class="service-meta-item"><span class="service-meta-label">Likes</span><span class="service-meta-value">${m.likes}</span></div>`
    );
  }
  if (m?.subscribers?.trim()) {
    parts.push(
      `<div class="service-meta-item"><span class="service-meta-label">Subscribers</span><span class="service-meta-value">${m.subscribers}</span></div>`
    );
  }

  return parts.length > 0 ? `<div class="service-meta-list">${parts.join('')}</div>` : '';
}

function buildVideoButtonHtml(
  item: ServiceItem,
  extraClass = '',
  showOverlay = false,
  isPhone = false
): string {
  const videoId = item.youtubeId || extractYouTubeId(item.youtubeUrl);
  const thumbUrl =
    item.thumbnailUrl?.trim() || (videoId ? getYouTubeThumbUrl(videoId, 'maxresdefault') : '');
  const cls = extraClass ? `service-video-box ${extraClass}` : 'service-video-box';

  const overlayHtml = showOverlay
    ? `
      <span class="service-video-scrim" aria-hidden="true"></span>
      <span class="service-video-glow" aria-hidden="true"></span>
      <span class="service-play-reel" aria-hidden="true">
        <span class="service-play-word">PLAY</span>
        <span class="service-play-pill">
          <svg width="11" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
            <polygon points="2,1 11,6 2,11" />
          </svg>
        </span>
        <span class="service-play-word">REEL</span>
      </span>`
    : `
      <span class="service-video-hover-scrim" aria-hidden="true"></span>
      <span class="service-play-circle" aria-hidden="true">
        <span class="service-play-circle-text">PLAY</span>
      </span>`;

  const innerHtml = `
    ${
      thumbUrl
        ? `<span class="service-video-thumb-wrap"><img class="service-video-thumb" src="${thumbUrl}" alt="${item.title} preview thumbnail" loading="lazy" decoding="async" /></span>`
        : ''
    }
    ${overlayHtml}
  `;

  if (isPhone && videoId) {
    return `
      <a
        href="https://www.youtube.com/watch?v=${videoId}"
        target="_blank"
        rel="noopener noreferrer"
        class="${cls}"
        data-aspect="${item.aspect}"
        data-video-id="${videoId}"
        data-title="${item.title}"
        aria-label="Watch ${item.title} video on YouTube"
      >
        ${innerHtml}
      </a>
    `.trim();
  }

  return `
    <button
      type="button"
      class="${cls}"
      data-aspect="${item.aspect}"
      data-video-id="${videoId}"
      data-title="${item.title}"
      aria-label="Play ${item.title} video"
    >
      ${innerHtml}
    </button>
  `.trim();
}

const TYPEWRITER_DURATION_MS = 2500;
const TYPEWRITER_STORAGE_PREFIX = 'noesis:service-desc-typed:';
const TITLE_ROLL_STORAGE_PREFIX = 'noesis:service-title-rolled:';
const TITLE_ROLL_TOTAL_S = 1.0;
const TITLE_ROLL_CHAR_S = 0.45;

function isDescTyped(id: string): boolean {
  try {
    return window.sessionStorage.getItem(`${TYPEWRITER_STORAGE_PREFIX}${id}`) === '1';
  } catch {
    return false;
  }
}

function markDescTyped(id: string): void {
  try {
    window.sessionStorage.setItem(`${TYPEWRITER_STORAGE_PREFIX}${id}`, '1');
  } catch {
    // Ignore storage quota/privacy errors
  }
}

function isTitleRolled(id: string): boolean {
  try {
    return window.sessionStorage.getItem(`${TITLE_ROLL_STORAGE_PREFIX}${id}`) === '1';
  } catch {
    return false;
  }
}

function markTitleRolled(id: string): void {
  try {
    window.sessionStorage.setItem(`${TITLE_ROLL_STORAGE_PREFIX}${id}`, '1');
  } catch {
    // Ignore storage quota/privacy errors
  }
}

function buildMainRowHtml(item: ServiceItem, index: number, isPhone: boolean): string {
  const reverseClass = index % 2 === 1 ? ' service-row--reverse' : '';
  const tagsHtml =
    item.tags.length > 0
      ? `<ul class="service-tags" aria-label="${item.title} deliverables">${item.tags
          .map((t) => buildWaterPillHtml(t))
          .join('')}</ul>`
      : '';

  const highlightStart =
    item.highlight && item.highlight.length > 0
      ? item.description.indexOf(item.highlight)
      : -1;
  const highlightEnd =
    highlightStart !== -1 && item.highlight
      ? highlightStart + item.highlight.length
      : -1;

  const charSpans = Array.from(item.description)
    .map((ch, idx) => {
      const isHighlight = idx >= highlightStart && idx < highlightEnd;
      return `<span class="service-tw-char${isHighlight ? ' is-highlight' : ''}">${ch}</span>`;
    })
    .join('');

  return `
    <article class="service-row${reverseClass}" data-service-id="${item.id}" data-index="${index}">
      <div class="service-video-slot">
        <div class="service-video-parallax">
          ${buildVideoButtonHtml(item, '', false, isPhone)}
        </div>
      </div>
      <div class="service-details">
        <h3 class="service-row-title" data-service-id="${item.id}">${item.title}</h3>
        <p class="service-row-desc" data-service-id="${item.id}">
          <span class="sr-only">${item.description}</span>
          <span class="service-tw-visual" aria-hidden="true">${charSpans}</span>
        </p>
        ${tagsHtml}
      </div>
    </article>
  `.trim();
}

function buildShortsCardHtml(item: ServiceItem, index: number, isPhone: boolean): string {
  const tagsHtml =
    item.tags.length > 0
      ? `<ul class="service-tags shorts-card-tags" aria-label="${item.title} deliverables">${item.tags
          .map((t) => `<li class="service-tag">${t}</li>`)
          .join('')}</ul>`
      : '';

  return `
    <article class="shorts-card" data-aspect="${item.aspect}" data-index="${index}">
      <div class="shorts-card-media">
        ${buildVideoButtonHtml(item, 'shorts-card-box', true, isPhone)}
      </div>
      <div class="shorts-card-info">
        <div class="shorts-card-head">
          <h4 class="shorts-card-title">${item.title}</h4>
          ${item.turnaround.trim() ? `<span class="shorts-card-turnaround">${item.turnaround}</span>` : ''}
        </div>
        ${tagsHtml}
        ${buildMetaHtml(item)}
      </div>
    </article>
  `.trim();
}

export function initServicesShowcase(
  options: ServicesShowcaseOptions
): ServicesShowcaseController {
  const { container, lenis } = options;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const phoneQuery = window.matchMedia(
    '(max-width: 767px), (pointer: coarse) and (max-height: 500px)'
  );

  const mainServices = SERVICES.filter((s) => s.block === 'main');
  const shortsReelsServices = SERVICES_CONFIG.showShortsReels
    ? SERVICES.filter((s) => s.block === 'shortsReels')
    : [];

  // Render "NOESIS at a glance." stats block
  const glanceEl =
    container.parentElement?.querySelector<HTMLElement>('#servicesGlance') ??
    document.getElementById('servicesGlance');
  let glanceObserver: IntersectionObserver | null = null;
  let glanceRafId: number | null = null;

  if (glanceEl) {
    const headingParts = SERVICES_META.heading.trim();
    const lastSpace = headingParts.lastIndexOf(' ');
    const headingHtml =
      lastSpace > 0
        ? `${headingParts.slice(0, lastSpace + 1)}<span class="heading-serif">${headingParts.slice(lastSpace + 1)}</span>`
        : headingParts;

    glanceEl.innerHTML = `
      <div class="services-glance-top">
        <div class="services-glance-head">
          <p class="section-eyebrow" id="servicesEyebrow">${SERVICES_META.eyebrow}</p>
          <h2 class="services-glance-heading" id="servicesHeading">${headingHtml}</h2>
        </div>
        <p class="services-glance-copy">${SERVICES_META.copy}</p>
      </div>
      <div class="services-glance-grid">
        ${SERVICES_GLANCE_STATS.map(
          (stat) => `
            <div class="services-glance-stat">
              <span class="services-glance-divider" aria-hidden="true"></span>
              <div class="services-glance-value">
                <span class="sr-only">${stat.value}${stat.suffix}</span>
                <span class="services-glance-num" aria-hidden="true">${reducedMotion ? stat.value : 0}</span><span class="services-glance-suffix" aria-hidden="true">${stat.suffix}</span>
              </div>
              <p class="services-glance-label">${stat.label}</p>
            </div>
          `.trim()
        ).join('')}
      </div>
    `.trim();

    const glanceGrid = glanceEl.querySelector<HTMLElement>('.services-glance-grid');
    const dividers = Array.from(glanceEl.querySelectorAll<HTMLElement>('.services-glance-divider'));
    const statCols = Array.from(glanceEl.querySelectorAll<HTMLElement>('.services-glance-stat'));
    const numEls = Array.from(glanceEl.querySelectorAll<HTMLElement>('.services-glance-num'));

    if (!reducedMotion && glanceGrid) {
      gsap.set(dividers, { scaleX: 0 });
      gsap.set(statCols, { y: 18, opacity: 0 });

      const runGlanceAnimation = () => {
        gsap.to(dividers, {
          scaleX: 1,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out'
        });
        gsap.to(statCols, {
          y: 0,
          opacity: 1,
          duration: 0.55,
          stagger: 0.08,
          ease: 'power2.out'
        });

        const durationMs = 1600;
        const startMs = performance.now();
        const stepCount = (nowMs: number) => {
          const t = Math.min(1, Math.max(0, (nowMs - startMs) / durationMs));
          const eased = 1 - Math.pow(1 - t, 3);
          numEls.forEach((el, idx) => {
            const targetVal = SERVICES_GLANCE_STATS[idx]?.value ?? 0;
            el.textContent = String(Math.round(targetVal * eased));
          });
          if (t < 1) {
            glanceRafId = requestAnimationFrame(stepCount);
          } else {
            numEls.forEach((el, idx) => {
              el.textContent = String(SERVICES_GLANCE_STATS[idx]?.value ?? 0);
            });
            glanceRafId = null;
          }
        };
        glanceRafId = requestAnimationFrame(stepCount);
      };

      if ('IntersectionObserver' in window) {
        glanceObserver = new IntersectionObserver(
          (entries) => {
            if (entries[0]?.isIntersecting) {
              glanceObserver?.unobserve(glanceGrid);
              glanceObserver?.disconnect();
              glanceObserver = null;
              runGlanceAnimation();
            }
          },
          { threshold: 0.4 }
        );
        glanceObserver.observe(glanceGrid);
      } else {
        runGlanceAnimation();
      }
    }
  }

  const mainHtml = `<div class="services-main-rows">${mainServices
    .map((item, i) => buildMainRowHtml(item, i, phoneQuery.matches))
    .join('')}</div>`;

  const shortsHtml =
    shortsReelsServices.length > 0
      ? `
      <div class="shorts-reels-block" id="shortsReelsBlock">
        <div class="shorts-reels-header">
          <p class="shorts-reels-label">${SHORTS_REELS_META.label}</p>
          <p class="shorts-reels-desc">${SHORTS_REELS_META.description}</p>
        </div>
        <div class="shorts-reels-track">
          ${shortsReelsServices.map((item, i) => buildShortsCardHtml(item, i, phoneQuery.matches)).join('')}
        </div>
      </div>
    `.trim()
      : '';

  container.innerHTML = mainHtml + shortsHtml;

  // Thumbnail fallback (maxresdefault -> hqdefault) + ScrollTrigger.refresh()
  let refreshTimer: number | null = null;
  const scheduleRefresh = (): void => {
    if (refreshTimer !== null) {
      window.clearTimeout(refreshTimer);
    }
    refreshTimer = window.setTimeout(() => {
      refreshTimer = null;
      ScrollTrigger.refresh();
    }, 120);
  };

  const thumbs = container.querySelectorAll<HTMLImageElement>('.service-video-thumb');
  thumbs.forEach((img) => {
    const box = img.closest<HTMLButtonElement>('.service-video-box');
    const videoId = box?.dataset.videoId ?? '';

    const onLoad = (): void => {
      if (img.naturalWidth <= 120 && videoId && !img.dataset.fallbackApplied) {
        img.dataset.fallbackApplied = '1';
        img.src = getYouTubeThumbUrl(videoId, 'hqdefault');
        return;
      }
      scheduleRefresh();
    };

    const onError = (): void => {
      if (videoId && !img.dataset.fallbackApplied) {
        img.dataset.fallbackApplied = '1';
        img.src = getYouTubeThumbUrl(videoId, 'hqdefault');
      } else {
        scheduleRefresh();
      }
    };

    img.addEventListener('load', onLoad);
    img.addEventListener('error', onError);
    if (img.complete && img.naturalWidth > 0) {
      onLoad();
    }
  });

  // Hover tilt + cursor-following play circle (desktop fine pointer only)
  const hoverCleanups: Array<() => void> = [];
  const resetHoverMap = new WeakMap<HTMLElement, () => void>();
  let activeHoverBox: HTMLButtonElement | null = null;
  let activeCircle: HTMLElement | null = null;
  let lastClientX = -9999;
  let lastClientY = -9999;
  let curCircleX = 0;
  let curCircleY = 0;
  let circleTickerAttached = false;
  const CIRCLE_RADIUS = 42; // half of 84px play circle

  const clampCirclePos = (box: HTMLElement, clientX: number, clientY: number) => {
    const rect = box.getBoundingClientRect();
    const minX = Math.min(CIRCLE_RADIUS, rect.width * 0.5);
    const maxX = Math.max(minX, rect.width - CIRCLE_RADIUS);
    const minY = Math.min(CIRCLE_RADIUS, rect.height * 0.5);
    const maxY = Math.max(minY, rect.height - CIRCLE_RADIUS);
    return {
      rect,
      x: Math.max(minX, Math.min(maxX, clientX - rect.left)),
      y: Math.max(minY, Math.min(maxY, clientY - rect.top))
    };
  };

  const onCircleTick = (): void => {
    if (!activeHoverBox || !activeCircle) {
      if (circleTickerAttached) {
        gsap.ticker.remove(onCircleTick);
        circleTickerAttached = false;
      }
      return;
    }

    const rect = activeHoverBox.getBoundingClientRect();
    // If the box scrolled away from under a still pointer, leave hover cleanly
    if (
      lastClientX < rect.left ||
      lastClientX > rect.right ||
      lastClientY < rect.top ||
      lastClientY > rect.bottom
    ) {
      resetHoverMap.get(activeHoverBox)?.();
      return;
    }

    const minX = Math.min(CIRCLE_RADIUS, rect.width * 0.5);
    const maxX = Math.max(minX, rect.width - CIRCLE_RADIUS);
    const minY = Math.min(CIRCLE_RADIUS, rect.height * 0.5);
    const maxY = Math.max(minY, rect.height - CIRCLE_RADIUS);
    const targetX = Math.max(minX, Math.min(maxX, lastClientX - rect.left));
    const targetY = Math.max(minY, Math.min(maxY, lastClientY - rect.top));

    curCircleX += (targetX - curCircleX) * 0.2;
    curCircleY += (targetY - curCircleY) * 0.2;
    gsap.set(activeCircle, { x: curCircleX, y: curCircleY });
  };

  if (finePointer && !reducedMotion) {
    const boxes = container.querySelectorAll<HTMLButtonElement>('.service-video-box');
    boxes.forEach((box) => {
      const pill = box.querySelector<HTMLElement>('.service-play-pill');
      const playCircle = box.querySelector<HTMLElement>('.service-play-circle');
      const isShorts = box.classList.contains('shorts-card-box');

      const rxTo = gsap.quickTo(box, 'rotationX', { duration: 0.35, ease: 'power3.out' });
      const ryTo = gsap.quickTo(box, 'rotationY', { duration: 0.35, ease: 'power3.out' });
      const yTo = isShorts
        ? gsap.quickTo(box, 'y', { duration: 0.35, ease: 'power3.out' })
        : null;
      const pillXTo = pill
        ? gsap.quickTo(pill, 'x', { duration: 0.3, ease: 'power3.out' })
        : null;
      const pillYTo = pill
        ? gsap.quickTo(pill, 'y', { duration: 0.3, ease: 'power3.out' })
        : null;

      const resetHover = (): void => {
        rxTo(0);
        ryTo(0);
        yTo?.(0);
        pillXTo?.(0);
        pillYTo?.(0);
        box.classList.remove('is-hovered');
        if (activeHoverBox === box) {
          activeHoverBox = null;
          activeCircle = null;
          document.documentElement.classList.remove('service-video-hover');
          if (circleTickerAttached) {
            gsap.ticker.remove(onCircleTick);
            circleTickerAttached = false;
          }
        }
        if (playCircle) {
          gsap.to(playCircle, {
            scale: 0,
            duration: 0.2,
            ease: 'power2.in',
            overwrite: 'auto'
          });
        }
      };

      resetHoverMap.set(box, resetHover);

      const onEnter = (e: PointerEvent): void => {
        box.classList.add('is-hovered');
        yTo?.(-12);

        if (playCircle) {
          lastClientX = e.clientX;
          lastClientY = e.clientY;
          const pos = clampCirclePos(box, e.clientX, e.clientY);
          curCircleX = pos.x;
          curCircleY = pos.y;
          activeHoverBox = box;
          activeCircle = playCircle;
          document.documentElement.classList.add('service-video-hover');

          gsap.set(playCircle, { x: curCircleX, y: curCircleY });
          gsap.to(playCircle, {
            scale: 1,
            duration: 0.24,
            ease: 'back.out(1.4)',
            overwrite: 'auto'
          });

          if (!circleTickerAttached) {
            gsap.ticker.add(onCircleTick);
            circleTickerAttached = true;
          }
        }
      };

      const onMove = (e: PointerEvent): void => {
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        const rect = box.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;

        rxTo(-ny * 16); // max ±8 deg
        ryTo(nx * 16); // max ±8 deg
        pillXTo?.(nx * rect.width * 0.25);
        pillYTo?.(ny * rect.height * 0.25);
      };

      box.addEventListener('pointerenter', onEnter);
      box.addEventListener('pointermove', onMove);
      box.addEventListener('pointerleave', resetHover);

      hoverCleanups.push(() => {
        box.removeEventListener('pointerenter', onEnter);
        box.removeEventListener('pointermove', onMove);
        box.removeEventListener('pointerleave', resetHover);
      });
    });

    hoverCleanups.push(() => {
      document.documentElement.classList.remove('service-video-hover');
      if (circleTickerAttached) {
        gsap.ticker.remove(onCircleTick);
        circleTickerAttached = false;
      }
    });
  }

  hoverCleanups.push(initWaterPills(container));

  // Modal lightbox state
  let modalBackdrop: HTMLDivElement | null = null;
  let activeTrigger: HTMLElement | null = null;
  let isClosing = false;
  let savedScrollY = 0;

  const closeModal = (): void => {
    if (!modalBackdrop || isClosing) return;
    isClosing = true;

    const backdrop = modalBackdrop;
    const modalBox = backdrop.querySelector<HTMLElement>('.service-modal-box');
    const iframe = backdrop.querySelector('iframe');
    if (iframe) {
      iframe.remove();
    }

    const finishClose = (): void => {
      backdrop.remove();
      modalBackdrop = null;
      isClosing = false;
      document.documentElement.classList.remove('service-modal-open', 'service-modal-iframe-hover');
      document.body.style.overflow = '';
      if (lenis) {
        lenis.start();
        lenis.scrollTo(savedScrollY, { immediate: true });
      } else {
        window.scrollTo(0, savedScrollY);
      }
      activeTrigger?.focus({ preventScroll: true });
      activeTrigger = null;
    };

    if (reducedMotion || !modalBox) {
      gsap.to(backdrop, {
        opacity: 0,
        duration: 0.2,
        ease: 'power1.out',
        onComplete: finishClose
      });
      return;
    }

    gsap.to(backdrop, {
      opacity: 0,
      duration: 0.28,
      ease: 'power2.in'
    });
    gsap.to(modalBox, {
      scale: 0.72,
      clipPath: WARP_CLIP_LEFT,
      opacity: 0,
      duration: 0.28,
      ease: 'power2.in',
      onComplete: finishClose
    });
  };

  const openModal = (
    trigger: HTMLElement,
    videoId: string,
    title: string,
    aspect: ServiceAspect
  ): void => {
    if (!videoId || modalBackdrop) return;
    resetHoverMap.get(trigger)?.();
    document.documentElement.classList.remove('service-video-hover');
    gsap.set(trigger, { rotationX: 0, rotationY: 0, y: 0 });
    activeTrigger = trigger;

    savedScrollY = lenis ? lenis.scroll : window.scrollY;
    lenis?.stop();
    document.body.style.overflow = 'hidden';
    document.documentElement.classList.add('service-modal-open');

    const backdrop = document.createElement('div');
    backdrop.className = 'service-modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', `${title} video player`);

    const box = document.createElement('div');
    box.className = 'service-modal-box';
    box.dataset.aspect = aspect;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'service-modal-close';
    closeBtn.setAttribute('aria-label', 'Close video player');
    closeBtn.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
    closeBtn.addEventListener('click', closeModal);

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });

    backdrop.appendChild(box);
    backdrop.appendChild(closeBtn);
    document.body.appendChild(backdrop);
    modalBackdrop = backdrop;

    const mountIframe = (): void => {
      if (!modalBackdrop || box.querySelector('iframe')) return;
      box.style.clipPath = 'none';
      const iframe = document.createElement('iframe');
      iframe.className = 'service-modal-iframe';
      iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
      iframe.title = `${title} YouTube video player`;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.allowFullscreen = true;
      iframe.addEventListener('pointerenter', () => {
        document.documentElement.classList.add('service-modal-iframe-hover');
      });
      iframe.addEventListener('pointerleave', () => {
        document.documentElement.classList.remove('service-modal-iframe-hover');
      });
      box.appendChild(iframe);
      closeBtn.focus({ preventScroll: true });
    };

    mountIframe();

    if (reducedMotion) {
      gsap.fromTo(
        backdrop,
        { opacity: 0 },
        { opacity: 1, duration: 0.22, ease: 'power1.out' }
      );
    } else {
      gsap.fromTo(
        backdrop,
        { opacity: 0 },
        { opacity: 1, duration: 0.3, ease: 'power2.out' }
      );
      gsap.fromTo(
        box,
        { scale: 0.72, clipPath: WARP_CLIP_LEFT, opacity: 0.4 },
        {
          scale: 1,
          clipPath: CLEAN_CLIP,
          opacity: 1,
          duration: 0.42,
          ease: 'power3.out',
          onComplete: () => {
            gsap.set(box, { clearProps: 'transform,clipPath,opacity' });
            box.style.willChange = 'auto';
          }
        }
      );
    }
  };

  const onContainerClick = (e: Event): void => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
      '.service-video-box'
    );
    if (!target) return;
    if (phoneQuery.matches) {
      return;
    }
    e.preventDefault();
    const videoId = target.dataset.videoId ?? '';
    const title = target.dataset.title ?? 'Service';
    const aspect: ServiceAspect = target.dataset.aspect === '9:16' ? '9:16' : '16:9';
    openModal(target, videoId, title, aspect);
  };

  const syncVideoBoxElements = (isPhone: boolean): void => {
    const boxes = Array.from(container.querySelectorAll<HTMLElement>('.service-video-box'));
    boxes.forEach((box) => {
      const videoId = box.dataset.videoId ?? '';
      const title = box.dataset.title ?? 'Service';
      const wantsLink = isPhone && Boolean(videoId);
      const isLink = box.tagName === 'A';
      if (wantsLink === isLink) return;

      const replacement = document.createElement(wantsLink ? 'a' : 'button');
      replacement.className = box.className;
      replacement.style.cssText = box.style.cssText;
      replacement.dataset.aspect = box.dataset.aspect ?? '16:9';
      replacement.dataset.videoId = videoId;
      replacement.dataset.title = title;

      if (wantsLink && replacement instanceof HTMLAnchorElement) {
        replacement.href = `https://www.youtube.com/watch?v=${videoId}`;
        replacement.target = '_blank';
        replacement.rel = 'noopener noreferrer';
        replacement.setAttribute('aria-label', `Watch ${title} video on YouTube`);
      } else if (replacement instanceof HTMLButtonElement) {
        replacement.type = 'button';
        replacement.setAttribute('aria-label', `Play ${title} video`);
      }

      replacement.append(...Array.from(box.childNodes));
      box.replaceWith(replacement);
    });
  };

  const onPhoneModeChange = (): void => {
    if (phoneQuery.matches && modalBackdrop) {
      closeModal();
    }
    syncVideoBoxElements(phoneQuery.matches);
  };

  if (typeof phoneQuery.addEventListener === 'function') {
    phoneQuery.addEventListener('change', onPhoneModeChange);
  } else {
    phoneQuery.addListener(onPhoneModeChange);
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && modalBackdrop) {
      closeModal();
    }
  };

  container.addEventListener('click', onContainerClick);
  document.addEventListener('keydown', onKeyDown);

  // Animations inside gsap.context
  const ctx = gsap.context(() => {
    const rows = gsap.utils.toArray<HTMLElement>('.service-row', container);
    const shortsBlock = container.querySelector<HTMLElement>('#shortsReelsBlock');
    const shortsTrack = container.querySelector<HTMLElement>('.shorts-reels-track');
    const shortsCards = gsap.utils.toArray<HTMLElement>('.shorts-card', container);

    if (reducedMotion) {
      rows.forEach((row) => {
        const targets = row.querySelectorAll<HTMLElement>('.service-video-box, .service-details');
        gsap.from(targets, {
          opacity: 0,
          duration: 0.4,
          stagger: 0.08,
          ease: 'power1.out',
          scrollTrigger: {
            trigger: row,
            start: 'top 80%',
            toggleActions: 'play none none reverse'
          }
        });
      });
      if (shortsBlock && shortsCards.length > 0) {
        gsap.from(shortsCards, {
          opacity: 0,
          duration: 0.4,
          stagger: 0.08,
          ease: 'power1.out',
          scrollTrigger: {
            trigger: shortsBlock,
            start: 'top 82%',
            toggleActions: 'play none none reverse'
          }
        });
      }
      return;
    }

    const mm = gsap.matchMedia();

    mm.add(
      {
        isDesktop: '(min-width: 768px)',
        isMobile: '(max-width: 767px)'
      },
      (context) => {
        const isDesktop = Boolean(context.conditions?.isDesktop);

        // Part A: 4 Main Zig-Zag Rows
        rows.forEach((row, index) => {
          const parallaxWrap = row.querySelector<HTMLElement>('.service-video-parallax');
          const box = row.querySelector<HTMLElement>('.service-video-box');
          const thumb = row.querySelector<HTMLElement>('.service-video-thumb');
          const ghostNum = row.querySelector<HTMLElement>('.service-ghost-num');
          const tags = row.querySelectorAll<HTMLElement>('.service-tag');
          const metaList = row.querySelector<HTMLElement>('.service-meta-list');
          const quoteEl = row.querySelector<HTMLElement>('.service-quote');

          if (!box) return;

          const isVideoLeft = index % 2 === 0;
          const startClip = isVideoLeft ? WARP_CLIP_LEFT : WARP_CLIP_RIGHT;
          const origin = isDesktop ? (isVideoLeft ? '100% 50%' : '0% 50%') : '50% 50%';

          gsap.set(box, { transformOrigin: origin });

          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: row,
              start: 'top 78%',
              toggleActions: 'play none none reverse'
            },
            onStart: () => {
              box.style.willChange = 'transform, clip-path, opacity';
            },
            onComplete: () => {
              box.style.willChange = 'auto';
            },
            onReverseComplete: () => {
              box.style.willChange = 'auto';
            }
          });

          if (isDesktop) {
            tl.fromTo(
              box,
              {
                xPercent: isVideoLeft ? -120 : 120,
                rotationY: isVideoLeft ? 28 : -28,
                rotation: isVideoLeft ? -7 : 7,
                scale: 0.7,
                opacity: 0,
                clipPath: startClip
              },
              {
                xPercent: 0,
                ease: 'power4.out',
                duration: 1.2
              },
              0
            )
              .to(
                box,
                {
                  rotationY: 0,
                  rotation: 0,
                  ease: 'back.out(1.6)',
                  duration: 1.2
                },
                0
              )
              .to(
                box,
                {
                  scale: 1,
                  ease: 'back.out(1.4)',
                  duration: 1.2
                },
                0
              )
              .to(
                box,
                {
                  opacity: 1,
                  ease: 'power2.out',
                  duration: 0.5
                },
                0
              )
              .to(
                box,
                {
                  clipPath: CLEAN_CLIP,
                  ease: 'power3.out',
                  duration: 1.0
                },
                0
              );
          } else {
            tl.fromTo(
              box,
              {
                xPercent: isVideoLeft ? -36 : 36,
                scale: 0.85,
                opacity: 0,
                clipPath: startClip
              },
              {
                xPercent: 0,
                scale: 1,
                opacity: 1,
                clipPath: CLEAN_CLIP,
                duration: 0.8,
                ease: 'power3.out'
              },
              0
            );
          }

          if (thumb) {
            tl.fromTo(
              thumb,
              { scale: isDesktop ? 1.35 : 1.2 },
              { scale: 1, duration: 1.6, ease: 'expo.out' },
              0
            );
          }

          // Details stagger starting at 0.45s: pills (title uses Text Roll, description uses typewriter)
          if (tags.length > 0) {
            tl.fromTo(
              tags,
              { scale: 0.8, opacity: 0 },
              { scale: 1, opacity: 1, duration: 0.35, stagger: 0.07, ease: 'back.out(1.4)' },
              0.56
            );
          }
          const lastMeta = [metaList, quoteEl].filter(Boolean) as HTMLElement[];
          if (lastMeta.length > 0) {
            tl.fromTo(
              lastMeta,
              { y: 12, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.45, stagger: 0.06, ease: 'power2.out' },
              0.72
            );
          }

          // Gentle scrubbed vertical parallax on box wrapper & opposite parallax on ghost number
          if (isDesktop && parallaxWrap) {
            gsap.fromTo(
              parallaxWrap,
              { y: 30 },
              {
                y: -30,
                ease: 'none',
                scrollTrigger: {
                  trigger: row,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: true
                }
              }
            );
          }

          if (isDesktop && ghostNum) {
            gsap.fromTo(
              ghostNum,
              { y: -40 },
              {
                y: 40,
                ease: 'none',
                scrollTrigger: {
                  trigger: row,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: true
                }
              }
            );
          }
        });

        // Part B: Shorts & Reels Fan-Out Sub-Block
        if (shortsBlock && shortsTrack && shortsCards.length > 0) {
          const infos = shortsCards
            .map((c) => c.querySelector<HTMLElement>('.shorts-card-info'))
            .filter(Boolean) as HTMLElement[];

          const shortsTl = gsap.timeline({
            scrollTrigger: {
              trigger: shortsBlock,
              start: 'top 80%',
              toggleActions: 'play none none reverse'
            }
          });

          if (isDesktop) {
            shortsTl.from(
              shortsCards,
              {
                x: (i: number, target: HTMLElement) => {
                  const trackRect = shortsTrack.getBoundingClientRect();
                  const cardRect = target.getBoundingClientRect();
                  const trackCenter = trackRect.left + trackRect.width * 0.5;
                  const cardCenter = cardRect.left + cardRect.width * 0.5;
                  void i;
                  return trackCenter - cardCenter;
                },
                y: 120,
                rotation: (i: number) => (i % 2 === 0 ? -10 : 10),
                scale: 0.8,
                opacity: 0,
                duration: 1.0,
                stagger: 0.12,
                ease: 'back.out(1.5)'
              },
              0
            );
          } else {
            shortsTl.from(
              shortsCards,
              {
                y: 36,
                scale: 0.9,
                opacity: 0,
                duration: 0.65,
                stagger: 0.1,
                ease: 'power3.out'
              },
              0
            );
          }

          if (infos.length > 0) {
            shortsTl.fromTo(
              infos,
              { y: 14, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.45, stagger: 0.08, ease: 'power2.out' },
              isDesktop ? 0.65 : 0.35
            );
          }
        }
      }
    );
  }, container);

  ScrollTrigger.refresh();

  // Title Text Roll (60% visible, ~1s total, first visit only + desktop hover) + Typewriter
  const descRafIds = new Set<number>();
  const activeRollTimelines = new Set<gsap.core.Timeline>();
  const rollingIds = new Set<string>();
  const titleHoverCleanups: Array<() => void> = [];
  let titleObserver: IntersectionObserver | null = null;

  const titleEls = Array.from(container.querySelectorAll<HTMLElement>('.service-row-title'));
  const descById = new Map<string, HTMLElement>();
  container.querySelectorAll<HTMLElement>('.service-row-desc').forEach((el) => {
    const id = el.dataset.serviceId ?? '';
    if (id) descById.set(id, el);
  });

  const revealAllChars = (descEl: HTMLElement) => {
    descEl.querySelectorAll<HTMLElement>('.service-tw-char').forEach((ch) => {
      ch.classList.add('is-revealed');
    });
  };

  const startTypewriter = (descEl: HTMLElement, id: string) => {
    if (isDescTyped(id)) {
      revealAllChars(descEl);
      return;
    }

    const chars = Array.from(descEl.querySelectorAll<HTMLElement>('.service-tw-char'));
    if (chars.length === 0) {
      markDescTyped(id);
      return;
    }

    const cursor = document.createElement('span');
    cursor.className = 'service-tw-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.textContent = '_';
    const visual = descEl.querySelector<HTMLElement>('.service-tw-visual');
    if (visual) {
      visual.prepend(cursor);
    }

    let revealed = 0;
    const startMs = performance.now();

    const step = (nowMs: number) => {
      const t = Math.min(1, Math.max(0, (nowMs - startMs) / TYPEWRITER_DURATION_MS));
      const target = Math.floor(t * chars.length);

      while (revealed < target) {
        chars[revealed].classList.add('is-revealed');
        chars[revealed].after(cursor);
        revealed += 1;
      }

      if (t < 1) {
        const idRaf = requestAnimationFrame((nextNow) => {
          descRafIds.delete(idRaf);
          step(nextNow);
        });
        descRafIds.add(idRaf);
      } else {
        while (revealed < chars.length) {
          chars[revealed].classList.add('is-revealed');
          chars[revealed].after(cursor);
          revealed += 1;
        }
        cursor.classList.add('is-done');
        markDescTyped(id);
      }
    };

    const initialRaf = requestAnimationFrame((nowMs) => {
      descRafIds.delete(initialRaf);
      step(nowMs);
    });
    descRafIds.add(initialRaf);
  };

  const rollTitle = (titleEl: HTMLElement, id: string, onDone?: () => void) => {
    if (rollingIds.has(id)) return;
    const titleText = titleEl.dataset.titleText ?? titleEl.textContent ?? '';
    titleEl.dataset.titleText = titleText;
    if (!titleText) {
      onDone?.();
      return;
    }

    rollingIds.add(id);

    const srSpan = document.createElement('span');
    srSpan.className = 'sr-only';
    srSpan.textContent = titleText;

    const visualSpan = document.createElement('span');
    visualSpan.className = 'service-roll-visual';
    visualSpan.setAttribute('aria-hidden', 'true');

    const outFaces: HTMLElement[] = [];
    const inFaces: HTMLElement[] = [];

    for (const ch of Array.from(titleText)) {
      if (ch === ' ') {
        const space = document.createElement('span');
        space.className = 'service-roll-space';
        space.textContent = ' ';
        visualSpan.appendChild(space);
        continue;
      }

      const charWrap = document.createElement('span');
      charWrap.className = 'service-roll-char';

      const outFace = document.createElement('span');
      outFace.className = 'service-roll-face service-roll-face--out';
      outFace.textContent = ch;

      const inFace = document.createElement('span');
      inFace.className = 'service-roll-face service-roll-face--in';
      inFace.textContent = ch;

      charWrap.append(outFace, inFace);
      visualSpan.appendChild(charWrap);
      outFaces.push(outFace);
      inFaces.push(inFace);
    }

    titleEl.replaceChildren(srSpan, visualSpan);

    const count = outFaces.length;
    const stagger = count > 1 ? Math.max(0, (TITLE_ROLL_TOTAL_S - TITLE_ROLL_CHAR_S) / (count - 1)) : 0;

    const rollTl = gsap.timeline({
      onComplete: () => {
        activeRollTimelines.delete(rollTl);
        rollingIds.delete(id);
        titleEl.textContent = titleText;
        onDone?.();
      }
    });

    activeRollTimelines.add(rollTl);

    rollTl.fromTo(
      outFaces,
      { rotateX: 0 },
      {
        rotateX: 90,
        duration: TITLE_ROLL_CHAR_S,
        stagger,
        ease: 'power2.inOut'
      },
      0
    );

    rollTl.fromTo(
      inFaces,
      { rotateX: -90 },
      {
        rotateX: 0,
        duration: TITLE_ROLL_CHAR_S,
        stagger,
        ease: 'power2.inOut'
      },
      0
    );
  };

  const pendingTitles: HTMLElement[] = [];

  titleEls.forEach((titleEl) => {
    const id = titleEl.dataset.serviceId ?? '';
    const descEl = id ? descById.get(id) : undefined;
    titleEl.dataset.titleText = titleEl.textContent ?? '';

    if (reducedMotion || !id || isTitleRolled(id)) {
      if (descEl) {
        revealAllChars(descEl);
        if (!reducedMotion && id) markDescTyped(id);
      }
    } else {
      pendingTitles.push(titleEl);
    }

    if (finePointer && !reducedMotion && id) {
      const onEnter = () => {
        rollTitle(titleEl, id);
      };
      titleEl.addEventListener('mouseenter', onEnter);
      titleHoverCleanups.push(() => titleEl.removeEventListener('mouseenter', onEnter));
    }
  });

  if (pendingTitles.length > 0) {
    if ('IntersectionObserver' in window) {
      titleObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const target = entry.target as HTMLElement;
            const id = target.dataset.serviceId ?? '';
            titleObserver?.unobserve(target);
            if (id) {
              rollTitle(target, id, () => {
                markTitleRolled(id);
                const descEl = descById.get(id);
                if (descEl) {
                  startTypewriter(descEl, id);
                }
              });
            }
          });
        },
        { threshold: 0.6 }
      );
      pendingTitles.forEach((el) => titleObserver?.observe(el));
    } else {
      pendingTitles.forEach((el) => {
        const id = el.dataset.serviceId ?? '';
        if (id) markTitleRolled(id);
        const descEl = id ? descById.get(id) : undefined;
        if (descEl) {
          revealAllChars(descEl);
          if (id) markDescTyped(id);
        }
      });
    }
  }

  return {
    destroy: () => {
      if (titleObserver) {
        titleObserver.disconnect();
        titleObserver = null;
      }
      titleHoverCleanups.forEach((fn) => fn());
      activeRollTimelines.forEach((t) => t.kill());
      activeRollTimelines.clear();
      rollingIds.clear();
      descRafIds.forEach((id) => cancelAnimationFrame(id));
      descRafIds.clear();
      if (glanceObserver) {
        glanceObserver.disconnect();
        glanceObserver = null;
      }
      if (glanceRafId !== null) {
        cancelAnimationFrame(glanceRafId);
        glanceRafId = null;
      }
      if (refreshTimer !== null) {
        window.clearTimeout(refreshTimer);
        refreshTimer = null;
      }
      hoverCleanups.forEach((fn) => fn());
      if (modalBackdrop) {
        modalBackdrop.remove();
        modalBackdrop = null;
        document.body.style.overflow = '';
        lenis?.start();
      }
      container.removeEventListener('click', onContainerClick);
      document.removeEventListener('keydown', onKeyDown);
      if (typeof phoneQuery.removeEventListener === 'function') {
        phoneQuery.removeEventListener('change', onPhoneModeChange);
      } else {
        phoneQuery.removeListener(onPhoneModeChange);
      }
      ctx.revert();
    }
  };
}
