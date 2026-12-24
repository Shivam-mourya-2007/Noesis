import '../../styles/tokens.css';
import '../../styles/fonts.css';
import '../../styles/base.css';
import '../../components/header/header.css';
import '../../features/intro/intro.css';
import './home.css';

import gsap from 'gsap';
import type { ScrollTrigger as ScrollTriggerType } from 'gsap/ScrollTrigger';
import type LenisType from 'lenis';
import wordmarkDataRaw from '../../features/intro/data/noesis.wordmark.json';
import type { WordmarkData } from '../../features/intro/types';
import { INTRO_CONFIG } from '../../features/intro/config/intro.config';
import { buildSVG, renderDebugCenterlines } from '../../features/intro/engine/build-svg';
import { updateCursorScale } from '../../features/intro/engine/cursor';
import {
  createWritingTimeline,
  playTransitionOnly,
  showFinalState,
  getCurrentState,
  STATE
} from '../../features/intro/engine/timeline';
import { isIntroSeen, shouldForceReplay } from '../../features/intro/engine/session';
import { HOME_LAYERS } from './layers.config';
import { mountHomeLayers } from './home-markup';
import { createPreloaderUI, runAssetPreloader } from '../../features/preloader/preloader';
import type { RibbonController } from '../../features/ribbon';
import homeContent from '../../../content/home.json';
import noesisLogoUrl from '../../assets/noesis-logo.png';
import { NOESIS_CONTACT } from '../../data/crowd-bubbles.data';
import { TESTIMONIALS, TESTIMONIALS_META } from '../../data/testimonials.data';

interface StatEntry {
  value: number;
  suffix: string;
  label: string;
}

const wordmarkData = wordmarkDataRaw as WordmarkData;

const navEntry =
  typeof performance !== 'undefined'
    ? (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)
    : undefined;
const isPageReload = navEntry?.type === 'reload';

if (isPageReload && typeof window !== 'undefined') {
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  if (window.location.hash) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  window.scrollTo(0, 0);
}

const PLAY_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="10 8.5 16 12 10 15.5 10 8.5"/></svg>`;

function setSplitHeading(el: HTMLElement | null, text: string): void {
  if (!el) return;
  const trimmed = text.trim();
  const lastSpace = trimmed.lastIndexOf(' ');
  if (lastSpace <= 0) {
    el.textContent = trimmed;
    return;
  }
  const lead = trimmed.slice(0, lastSpace + 1);
  const lastWord = trimmed.slice(lastSpace + 1);
  el.textContent = '';
  el.appendChild(document.createTextNode(lead));
  const serif = document.createElement('span');
  serif.className = 'heading-serif';
  serif.textContent = lastWord;
  el.appendChild(serif);
}

function populateContent(): void {
  // Hero
  const badgeText = document.getElementById('heroBadgeText');
  const line1 = document.getElementById('heroLine1');
  const line2 = document.getElementById('heroLine2');
  const subtitle = document.getElementById('heroSubtitle');
  const primaryCta = document.getElementById('heroPrimaryCta') as HTMLAnchorElement | null;
  const primaryCtaLabel = document.getElementById('heroPrimaryCtaLabel');
  const secondaryCta = document.getElementById('heroSecondaryCta') as HTMLAnchorElement | null;
  const secondaryCtaLabel = document.getElementById('heroSecondaryCtaLabel');
  const secondaryCtaLabelDark = document.getElementById('heroSecondaryCtaLabelDark');
  const scrollLabel = document.getElementById('heroScrollLabel');
  const statsContainer = document.getElementById('heroStats');

  const emblemLogo = document.getElementById('heroEmblemLogo') as HTMLImageElement | null;
  if (emblemLogo) emblemLogo.src = noesisLogoUrl;
  if (badgeText) badgeText.textContent = homeContent.badge;
  if (line1) line1.textContent = homeContent.headlineLine1;
  if (line2) line2.textContent = homeContent.headlineLine2;
  if (subtitle) {
    const text = homeContent.subtitle;
    const highlight = homeContent.subtitleHighlight;
    const idx = highlight ? text.indexOf(highlight) : -1;
    if (idx === -1 || !highlight) {
      subtitle.textContent = text;
    } else {
      const before = text.slice(0, idx);
      const after = text.slice(idx + highlight.length);
      subtitle.textContent = '';
      if (before) subtitle.appendChild(document.createTextNode(before));
      const span = document.createElement('span');
      span.className = 'hero-subtitle-highlight';
      span.textContent = highlight;
      subtitle.appendChild(span);
      if (after) subtitle.appendChild(document.createTextNode(after));
    }
  }
  if (primaryCta) {
    primaryCta.href = NOESIS_CONTACT.emailEnquiryHref;
    primaryCta.removeAttribute('target');
    primaryCta.removeAttribute('rel');
  }
  if (primaryCtaLabel) primaryCtaLabel.textContent = homeContent.primaryCta.label;
  if (secondaryCta) {
    secondaryCta.href = NOESIS_CONTACT.instagramUrl;
    secondaryCta.target = '_blank';
    secondaryCta.rel = 'noopener noreferrer';
  }
  if (secondaryCtaLabel) secondaryCtaLabel.textContent = homeContent.secondaryCta.label;
  if (secondaryCtaLabelDark) secondaryCtaLabelDark.textContent = homeContent.secondaryCta.label;
  if (scrollLabel) scrollLabel.textContent = homeContent.scrollLabel;

  if (statsContainer) {
    const stats = homeContent.stats as StatEntry[];
    statsContainer.innerHTML = stats
      .map(
        (s, idx) => `
          <div class="hero-stat">
            <span class="hero-stat-value" data-stat-index="${idx}">${s.value}${s.suffix}</span>
            <span class="hero-stat-label">${s.label}</span>
          </div>
        `.trim()
      )
      .join('');
  }

  // About
  const aboutEyebrow = document.getElementById('aboutEyebrow');
  const aboutHeading = document.getElementById('aboutHeading');
  const manifestoSr = document.getElementById('manifestoSrText');
  const manifestoVisual = document.getElementById('manifestoVisual');
  const processList = document.getElementById('processList');

  if (aboutEyebrow) aboutEyebrow.textContent = homeContent.about.eyebrow;
  setSplitHeading(aboutHeading, homeContent.about.heading);
  if (manifestoSr) manifestoSr.textContent = homeContent.about.manifesto;
  if (manifestoVisual) {
    const words = homeContent.about.manifesto.split(/\s+/);
    manifestoVisual.innerHTML = words
      .map((w) => `<span class="manifesto-word">${w}</span>`)
      .join(' ');
  }
  if (processList) {
    processList.innerHTML = homeContent.about.process
      .map(
        (step) => `
          <li class="process-step">
            <span class="process-num">${step.number}</span>
            <div class="process-body">
              <h3 class="process-title">${step.title}</h3>
              <p class="process-desc">${step.description}</p>
            </div>
          </li>
        `.trim()
      )
      .join('');
  }

  // Portfolio
  const portfolioEyebrow = document.getElementById('portfolioEyebrow');
  const portfolioHeading = document.getElementById('portfolioHeading');
  const portfolioCounter = document.getElementById('portfolioCounter');
  const portfolioTrack = document.getElementById('portfolioTrack');

  if (portfolioEyebrow) portfolioEyebrow.textContent = homeContent.portfolio.eyebrow;
  setSplitHeading(portfolioHeading, homeContent.portfolio.heading);
  if (portfolioCounter) {
    portfolioCounter.textContent = `01 / ${String(homeContent.portfolio.items.length).padStart(2, '0')}`;
  }
  if (portfolioTrack) {
    portfolioTrack.innerHTML = homeContent.portfolio.items
      .map((proj) => {
        const hasPoster = Boolean(proj.poster);
        const hasVideo = Boolean(proj.video);
        const mediaHtml = hasPoster
          ? `<img src="${proj.poster}" alt="${proj.title} — ${proj.category}" loading="lazy" />${hasVideo
            ? `<video src="${proj.video}" muted loop playsinline preload="none"></video>`
            : ''
          }`
          : `<div class="project-placeholder">
              ${PLAY_ICON_SVG}
              <span>${homeContent.portfolio.placeholderLabel}</span>
            </div>${hasVideo
            ? `<video src="${proj.video}" muted loop playsinline preload="none"></video>`
            : ''
          }`;

        return `
          <a class="project-card" href="${proj.href || '#contact'}">
            <div class="project-media">
              <div class="project-media-inner">${mediaHtml}</div>
            </div>
            <div class="project-info">
              <span class="project-title">${proj.title}</span>
              <span class="project-category">${proj.category}</span>
            </div>
          </a>
        `.trim();
      })
      .join('');
  }

  // Testimonials
  const testimonialsEyebrow = document.getElementById('testimonialsEyebrow');
  const testimonialsHeading = document.getElementById('testimonialsHeading');
  const testimonialsGrid = document.getElementById('testimonialsGrid');

  if (testimonialsEyebrow) testimonialsEyebrow.textContent = TESTIMONIALS_META.eyebrow;
  setSplitHeading(testimonialsHeading, TESTIMONIALS_META.heading);
  if (testimonialsGrid) {
    testimonialsGrid.innerHTML = TESTIMONIALS.map((item) => {
      const avatarHtml = item.avatar
        ? `<img class="testimonial-avatar" src="${item.avatar}" alt="${item.name}" loading="lazy" />`
        : '';
      const videoHtml = item.videoUrl
        ? `<a class="testimonial-video-link" href="${item.videoUrl}" target="_blank" rel="noopener noreferrer">WATCH CUT</a>`
        : '';
      return `
        <article class="testimonial-card">
          <p class="testimonial-quote">&ldquo;${item.quote}&rdquo;</p>
          <div class="testimonial-meta">
            <div class="testimonial-author">
              ${avatarHtml}
              <div class="testimonial-author-text">
                <span class="testimonial-name">${item.name}</span>
                <span class="testimonial-role">${item.role}</span>
              </div>
            </div>
            ${videoHtml}
          </div>
        </article>
      `.trim();
    }).join('');
  }
}

function initPortfolioHoverVideo(): void {
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!finePointer) return;

  const cards = document.querySelectorAll<HTMLElement>('.project-card');
  cards.forEach((card) => {
    const video = card.querySelector<HTMLVideoElement>('video');
    if (!video) return;
    card.addEventListener('mouseenter', () => {
      video.play().catch(() => { });
    });
    card.addEventListener('mouseleave', () => {
      video.pause();
      video.currentTime = 0;
    });
  });
}

function onPortfolioReady(callback: () => void): void {
  if (
    document.documentElement.dataset.state === STATE.PORTFOLIO ||
    getCurrentState() === STATE.PORTFOLIO
  ) {
    callback();
    return;
  }

  const observer = new MutationObserver(() => {
    if (
      document.documentElement.dataset.state === STATE.PORTFOLIO ||
      getCurrentState() === STATE.PORTFOLIO
    ) {
      observer.disconnect();
      callback();
    }
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-state']
  });
}

async function initHeroCtaEffects(): Promise<() => void> {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hoverCapable = window.matchMedia('(hover: hover)').matches;
  if (reducedMotion) return () => {};

  const heroEl = document.getElementById('home');
  const emailBtn = document.getElementById('heroPrimaryCta');
  const igBtn = document.getElementById('heroSecondaryCta');
  const cleanups: Array<() => void> = [];

  const getRippleScale = (btn: HTMLElement, x: number, y: number): number => {
    const rect = btn.getBoundingClientRect();
    const maxDist = Math.hypot(
      Math.max(x, rect.width - x),
      Math.max(y, rect.height - y)
    );
    return (maxDist * 2) / 20 + 0.5;
  };

  if (emailBtn) {
    const ripple = emailBtn.querySelector<HTMLElement>('.hero-btn-ripple');
    if (ripple) {
      const spreadFrom = (x: number, y: number) => {
        const scale = getRippleScale(emailBtn, x, y);
        gsap.set(ripple, { left: x, top: y, opacity: 1 });
        gsap.to(ripple, {
          scale,
          duration: 0.42,
          ease: 'power2.out',
          overwrite: 'auto'
        });
      };

      const retreatTo = (x: number, y: number) => {
        gsap.set(ripple, { left: x, top: y });
        gsap.to(ripple, {
          scale: 0,
          opacity: 0,
          duration: 0.34,
          ease: 'power2.in',
          overwrite: 'auto'
        });
      };

      const onEnter = (e: PointerEvent) => {
        if (!hoverCapable || e.pointerType !== 'mouse') return;
        const rect = emailBtn.getBoundingClientRect();
        spreadFrom(e.clientX - rect.left, e.clientY - rect.top);
      };

      const onLeave = (e: PointerEvent) => {
        if (!hoverCapable || e.pointerType !== 'mouse') return;
        if (document.activeElement === emailBtn) return;
        const rect = emailBtn.getBoundingClientRect();
        retreatTo(e.clientX - rect.left, e.clientY - rect.top);
      };

      const onFocus = () => {
        const rect = emailBtn.getBoundingClientRect();
        spreadFrom(rect.width * 0.5, rect.height * 0.5);
      };

      const onBlur = () => {
        if (emailBtn.matches(':hover')) return;
        const rect = emailBtn.getBoundingClientRect();
        retreatTo(rect.width * 0.5, rect.height * 0.5);
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.pointerType === 'mouse' && hoverCapable) return;
        const rect = emailBtn.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const scale = getRippleScale(emailBtn, x, y);
        gsap.fromTo(
          ripple,
          { left: x, top: y, scale: 0, opacity: 0.9 },
          { scale, opacity: 0, duration: 0.38, ease: 'power2.out', overwrite: 'auto' }
        );
      };

      emailBtn.addEventListener('pointerenter', onEnter);
      emailBtn.addEventListener('pointerleave', onLeave);
      emailBtn.addEventListener('focus', onFocus);
      emailBtn.addEventListener('blur', onBlur);
      emailBtn.addEventListener('pointerdown', onPointerDown, { passive: true });
      cleanups.push(() => {
        emailBtn.removeEventListener('pointerenter', onEnter);
        emailBtn.removeEventListener('pointerleave', onLeave);
        emailBtn.removeEventListener('focus', onFocus);
        emailBtn.removeEventListener('blur', onBlur);
        emailBtn.removeEventListener('pointerdown', onPointerDown);
        gsap.killTweensOf(ripple);
      });
    }
  }

  if (heroEl && igBtn) {
    const { initWaterPills } = await import('../../features/services/water-pill');
    const cleanupWave = initWaterPills(heroEl, {
      selector: '#heroSecondaryCta',
      frontSelector: '.hero-cta-water',
      backSelector: '.hero-cta-water-back',
      triggerOnFocus: true
    });
    cleanups.push(cleanupWave);

    const igRipple = igBtn.querySelector<HTMLElement>('.hero-btn-ripple');
    if (igRipple) {
      const onIgDown = (e: PointerEvent) => {
        if (e.pointerType === 'mouse' && hoverCapable) return;
        const rect = igBtn.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const scale = getRippleScale(igBtn, x, y);
        gsap.fromTo(
          igRipple,
          { left: x, top: y, scale: 0, opacity: 0.85 },
          { scale, opacity: 0, duration: 0.38, ease: 'power2.out', overwrite: 'auto' }
        );
      };
      igBtn.addEventListener('pointerdown', onIgDown, { passive: true });
      cleanups.push(() => {
        igBtn.removeEventListener('pointerdown', onIgDown);
        gsap.killTweensOf(igRipple);
      });
    }
  }

  const cleanup = () => {
    cleanups.forEach((fn) => fn());
  };
  window.addEventListener('pagehide', cleanup, { once: true });
  return cleanup;
}

function initStatsCountUp(): void {
  const stats = homeContent.stats as StatEntry[];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const valueEls = Array.from(document.querySelectorAll<HTMLElement>('.hero-stat-value'));
  if (valueEls.length === 0) return;

  if (reducedMotion) {
    valueEls.forEach((el, i) => {
      const s = stats[i];
      if (s) el.textContent = `${s.value}${s.suffix}`;
    });
    return;
  }

  let started = false;
  const triggerOnce = () => {
    if (started) return;
    started = true;
    valueEls.forEach((el, i) => {
      const s = stats[i];
      if (!s) return;
      const counter = { val: 0 };
      el.textContent = `0${s.suffix}`;
      gsap.to(counter, {
        val: s.value,
        duration: 1.6,
        ease: 'power2.out',
        onUpdate: () => {
          el.textContent = `${Math.round(counter.val)}${s.suffix}`;
        },
        onComplete: () => {
          el.textContent = `${s.value}${s.suffix}`;
        }
      });
    });
  };

  window.addEventListener('noesis:stats-reveal', triggerOnce, { once: true });
}

function initSilkSpotlight(): void {
  const spotlight = document.getElementById('homeBgSpotlight');
  const bgImage = document.getElementById('homeBgImage');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const revealBg = () => {
    if (!bgImage) return;
    if (reducedMotion) {
      gsap.set(bgImage, { opacity: 1 });
    } else {
      gsap.to(bgImage, { opacity: 1, duration: 1.0, ease: 'power2.out' });
    }
  };

  onPortfolioReady(revealBg);

  if (!spotlight || !finePointer || reducedMotion) {
    return;
  }

  const setSpotX = gsap.quickTo(spotlight, '--spot-x', {
    duration: 0.6,
    ease: 'power2.out',
    unit: '%'
  });
  const setSpotY = gsap.quickTo(spotlight, '--spot-y', {
    duration: 0.6,
    ease: 'power2.out',
    unit: '%'
  });

  let activated = false;

  window.addEventListener(
    'pointermove',
    (e: PointerEvent) => {
      if (!activated) {
        activated = true;
        gsap.to(spotlight, { '--spot-opacity': 0.55, duration: 0.6, ease: 'power2.out' });
      }
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 100;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 100;
      setSpotX(nx);
      setSpotY(ny);
    },
    { passive: true }
  );
}

function initScrollExperience(
  LenisCtor: typeof LenisType,
  ScrollTriggerPlugin: typeof ScrollTriggerType,
  onActiveSectionChange?: (hash: string) => void,
  onRibbonFadePaused?: (paused: boolean) => void
): () => void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const homePageEl = document.getElementById('homePage');
  const siteHeader = document.getElementById('siteHeader');
  const progressFill = document.getElementById('scrollProgressFill');
  const footerEl = document.querySelector<HTMLElement>('.site-footer');
  const sectionIds = ['home', 'services', 'portfolio', 'about', 'testimonials', 'faq', 'contact'] as const;
  let lastActiveHash = '#home';

  const updateActiveSectionLive = () => {
    const refY = window.innerHeight * 0.4;
    let matched: string | null = null;

    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const bottom = id === 'contact' && footerEl ? footerEl.getBoundingClientRect().bottom : rect.bottom;
      if (rect.top <= refY && bottom >= refY) {
        matched = `#${id}`;
        break;
      }
    }

    if (matched && matched !== lastActiveHash) {
      lastActiveHash = matched;
      onActiveSectionChange?.(matched);
    }
  };

  const updateHeaderAndProgress = (scrollY: number, limit?: number) => {
    const scrolled = scrollY > 80;
    homePageEl?.classList.toggle('is-scrolled', scrolled);
    siteHeader?.classList.toggle('is-scrolled', scrolled);

    if (progressFill) {
      const maxScroll =
        limit !== undefined
          ? Math.max(1, limit)
          : Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, scrollY / maxScroll));
      progressFill.style.transform = `scaleX(${ratio})`;
    }

    updateActiveSectionLive();
  };

  const getScrollOffset = (hash: string): number => {
    if (hash === '#home') {
      return 0;
    }
    if (window.innerWidth >= 768 && window.innerWidth < 1140 && siteHeader) {
      return -(Math.ceil(siteHeader.getBoundingClientRect().height) + 8);
    }
    if (hash === '#about' || hash === '#services' || hash === '#portfolio') {
      return 0;
    }
    return -72;
  };

  if (reducedMotion) {
    const syncNative = () => updateHeaderAndProgress(window.scrollY);
    window.addEventListener('scroll', syncNative, { passive: true });
    window.addEventListener('resize', syncNative, { passive: true });
    syncNative();

    const scrollNativeToHash = (hash: string, push = true) => {
      const target = document.querySelector<HTMLElement>(hash);
      if (!target) return;
      const top = target.getBoundingClientRect().top + window.scrollY + getScrollOffset(hash);
      window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
      if (push && window.location.hash !== hash) {
        history.pushState(null, '', hash);
      }
      syncNative();
    };

    document.addEventListener('click', (e) => {
      const anchor = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.length < 2) return;
      if (!document.querySelector(href)) return;
      e.preventDefault();
      scrollNativeToHash(href);
    });

    window.addEventListener('popstate', () => {
      if (window.location.hash) scrollNativeToHash(window.location.hash, false);
      else scrollNativeToHash('#home', false);
    });

    if (window.location.hash) {
      onPortfolioReady(() => {
        if ('fonts' in document) {
          document.fonts.ready.then(() => scrollNativeToHash(window.location.hash, false));
        } else {
          scrollNativeToHash(window.location.hash, false);
        }
      });
    }
    return syncNative;
  }

  // Lenis driven by GSAP ticker (single animation loop)
  const lenis = new LenisCtor();
  lenis.on('scroll', () => {
    ScrollTriggerPlugin.update();
    updateHeaderAndProgress(lenis.scroll, lenis.limit);
  });

  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);

  function scrollToHash(hash: string, push = true, immediate = false): void {
    const target = document.querySelector<HTMLElement>(hash);
    if (!target) return;
    lenis.resize();
    ScrollTriggerPlugin.refresh();
    lenis.scrollTo(target, {
      offset: getScrollOffset(hash),
      immediate
    });
    if (push && window.location.hash !== hash) {
      history.pushState(null, '', hash);
    }
  }

  document.addEventListener('click', (e) => {
    const anchor = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href || href.length < 2) return;
    if (!document.querySelector(href)) return;
    e.preventDefault();
    scrollToHash(href);
  });

  window.addEventListener('noesis:navigate-anchor', (e) => {
    const detail = (e as CustomEvent<{ href: string }>).detail;
    if (detail?.href) scrollToHash(detail.href);
  });

  window.addEventListener('popstate', () => {
    if (window.location.hash) scrollToHash(window.location.hash, false);
    else scrollToHash('#home', false);
  });

  // Services alternating warp-then-expand showcase
  const servicesRowsEl = document.getElementById('servicesRows');
  if (HOME_LAYERS.services && servicesRowsEl) {
    void import('../../features/services/services-showcase').then(({ initServicesShowcase }) => {
      initServicesShowcase({ container: servicesRowsEl, lenis });
    });
  }

  // 1. PINNED SECTIONS FIRST (higher refreshPriority so pin spacing is measured first)
  const mm = gsap.matchMedia();

  mm.add('(min-width: 1024px)', () => {
    // 1. Portfolio horizontal scroll (pinned)
    const viewport = document.getElementById('portfolioViewport');
    const track = document.getElementById('portfolioTrack');
    const portfolioCounter = document.getElementById('portfolioCounter');
    const portfolioProgress = document.getElementById('portfolioProgressFill');
    const mediaInners = gsap.utils.toArray<HTMLElement>('.project-media-inner');
    const projectCount = homeContent.portfolio.items.length;

    if (viewport && track) {
      const getDist = () => Math.max(0, track.scrollWidth - viewport.clientWidth + 64);

      gsap.to(track, {
        x: () => -getDist(),
        ease: 'none',
        scrollTrigger: {
          trigger: '#portfolioPin',
          start: 'top top',
          end: () => `+=${getDist()}`,
          pin: true,
          scrub: true,
          invalidateOnRefresh: true,
          refreshPriority: 9,
          onUpdate: (self) => {
            if (portfolioProgress) {
              gsap.set(portfolioProgress, { scaleX: self.progress });
            }
            if (portfolioCounter) {
              const idx = Math.min(
                projectCount,
                Math.max(1, Math.round(self.progress * (projectCount - 1)) + 1)
              );
              portfolioCounter.textContent = `${String(idx).padStart(2, '0')} / ${String(
                projectCount
              ).padStart(2, '0')}`;
            }
          }
        }
      });

      if (mediaInners.length > 0) {
        gsap.fromTo(
          mediaInners,
          { x: -16 },
          {
            x: 16,
            ease: 'none',
            scrollTrigger: {
              trigger: '#portfolioPin',
              start: 'top top',
              end: () => `+=${getDist()}`,
              scrub: true,
              invalidateOnRefresh: true,
              refreshPriority: 8
            }
          }
        );
      }
    }

    // 3. About Manifesto pinned word-by-word highlight
    const words = gsap.utils.toArray<HTMLElement>('.manifesto-word');
    if (words.length > 0) {
      gsap.to(words, {
        opacity: 1,
        stagger: 0.05,
        ease: 'none',
        scrollTrigger: {
          trigger: '#aboutManifestoPin',
          start: 'top top',
          end: '+=150%',
          pin: true,
          scrub: true,
          refreshPriority: 7
        }
      });
    }
  });

  mm.add('(max-width: 1023px)', () => {
    const words = gsap.utils.toArray<HTMLElement>('.manifesto-word');
    if (words.length > 0) {
      gsap.to(words, {
        opacity: 1,
        stagger: 0.04,
        ease: 'none',
        scrollTrigger: {
          trigger: '#aboutManifestoPin',
          start: 'top 78%',
          end: 'bottom 45%',
          scrub: true
        }
      });
    }

  });

  // 2. HERO EXIT ANIMATION (scrubbed)
  if (HOME_LAYERS.hero && document.getElementById('home')) {
    const heroTl = gsap
      .timeline({
        scrollTrigger: {
          trigger: '#home',
          start: '100px top',
          end: 'bottom top',
          scrub: true
        }
      })
      .to('#heroLine1', { y: -40, opacity: 0.25, ease: 'none', immediateRender: false }, 0)
      .to('#heroLine2', { y: -70, opacity: 0.15, ease: 'none', immediateRender: false }, 0)
      .to('#heroSubtitle', { y: -90, opacity: 0, ease: 'none', immediateRender: false }, 0)
      .to('#heroCtaGroup', { y: -110, opacity: 0, ease: 'none', immediateRender: false }, 0);

    if (HOME_LAYERS.background) {
      heroTl.to('#homeBgImage, #homeBgSpotlight', { y: -45, ease: 'none', immediateRender: false }, 0);
    }

    const heroEl = document.getElementById('home');
    const heroBackdrop = document.getElementById('heroBackdrop');
    const heroRibbon = document.getElementById('homeRibbonContainer');
    const heroEmblem = document.getElementById('heroCenterEmblem');
    if (heroEl && 'IntersectionObserver' in window) {
      const heroObs = new IntersectionObserver(
        (entries) => {
          const visible = entries[0]?.isIntersecting ?? true;
          heroBackdrop?.classList.toggle('is-offscreen', !visible);
          heroRibbon?.classList.toggle('is-offscreen', !visible);
          heroEmblem?.classList.toggle('is-offscreen', !visible);
        },
        { threshold: 0.01 }
      );
      heroObs.observe(heroEl);
    }

    if (HOME_LAYERS.ribbon && document.getElementById('homeRibbonContainer')) {
      gsap.to('#homeRibbonContainer', {
        autoAlpha: 0,
        ease: 'none',
        immediateRender: false,
        scrollTrigger: {
          trigger: '#home',
          start: '15% top',
          end: '75% top',
          scrub: true,
          onUpdate: (self) => {
            onRibbonFadePaused?.(self.progress >= 0.99);
          },
          onLeave: () => onRibbonFadePaused?.(true),
          onEnterBack: () => onRibbonFadePaused?.(false),
          onLeaveBack: () => onRibbonFadePaused?.(false)
        }
      });
    }
  }

  // 4. Testimonials staggered entrance
  if (HOME_LAYERS.testimonials && document.querySelector('.testimonial-card')) {
    gsap.from('.testimonial-card', {
      y: 20,
      opacity: 0,
      duration: 0.5,
      stagger: 0.08,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '#testimonialsGrid',
        start: 'top 82%',
        once: true
      }
    });
  }

  // 5. General section heading entrances
  const revealHeadings = gsap.utils.toArray<HTMLElement>('.mask-reveal');
  revealHeadings.forEach((heading) => {
    gsap.from(heading, {
      y: 28,
      opacity: 0,
      duration: 0.6,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: heading,
        start: 'top 86%',
        once: true
      }
    });
  });

  const refreshAll = () => {
    ScrollTriggerPlugin.refresh();
    lenis.resize();
    updateHeaderAndProgress(lenis.scroll, lenis.limit);
  };

  refreshAll();

  if ('fonts' in document) {
    document.fonts.ready.then(refreshAll);
  }
  window.addEventListener('load', refreshAll);
  window.addEventListener('resize', refreshAll, { passive: true });
  window.addEventListener('orientationchange', refreshAll, { passive: true });

  onPortfolioReady(() => {
    const afterReveal = () => {
      refreshAll();
      if (isPageReload) {
        lenis.scrollTo(0, { immediate: true });
      } else if (window.location.hash) {
        scrollToHash(window.location.hash, false, true);
      }
    };
    if ('fonts' in document) {
      document.fonts.ready.then(() => requestAnimationFrame(afterReveal));
    } else {
      requestAnimationFrame(afterReveal);
    }
  });

  return refreshAll;
}

let layersStarted = false;

async function initEnabledLayers(preloadedRibbon: RibbonController | null = null): Promise<void> {
  if (layersStarted) return;
  layersStarted = true;

  const hasScrollLayers =
    HOME_LAYERS.hero ||
    HOME_LAYERS.services ||
    HOME_LAYERS.portfolio ||
    HOME_LAYERS.about ||
    HOME_LAYERS.testimonials ||
    HOME_LAYERS.faq ||
    HOME_LAYERS.startProject ||
    HOME_LAYERS.footer;

  document.documentElement.classList.toggle('has-scroll-layers', hasScrollLayers);

  if (
    HOME_LAYERS.hero ||
    HOME_LAYERS.about ||
    HOME_LAYERS.services ||
    HOME_LAYERS.portfolio ||
    HOME_LAYERS.testimonials
  ) {
    populateContent();
  }

  if (HOME_LAYERS.portfolio) {
    initPortfolioHoverVideo();
  }

  if (HOME_LAYERS.hero) {
    initStatsCountUp();
    void initHeroCtaEffects();
  }

  if (HOME_LAYERS.background) {
    initSilkSpotlight();
  }

  let ribbonController: RibbonController | null = preloadedRibbon;
  let ribbonFadePaused = false;

  if (HOME_LAYERS.ribbon && !ribbonController) {
    const ribbonContainer = document.getElementById('homeRibbonContainer');
    if (ribbonContainer) {
      void import('../../features/ribbon').then(({ initRibbon }) => {
        ribbonController = initRibbon(ribbonContainer);
        if (ribbonFadePaused) {
          ribbonController.setPaused(true);
        }
      });
    }
  } else if (ribbonController) {
    onPortfolioReady(() => {
      if (!ribbonFadePaused) {
        ribbonController?.setPaused(false);
      }
    });
  }

  if (HOME_LAYERS.cursorAura) {
    const [{ initCustomCursor }, { initCursorAura }] = await Promise.all([
      import('../../features/cursor/cursor'),
      import('../../features/cursor/aura')
    ]);
    initCustomCursor({ waitForPortfolioState: true });
    initCursorAura();
  }

  let setActiveNavSectionFn: ((hash: string) => void) | undefined;
  if (HOME_LAYERS.header || HOME_LAYERS.scrollProgress) {
    const headerMod = await import('../../components/header/header');
    setActiveNavSectionFn = headerMod.setActiveNavSection;
    headerMod.renderHeader('site-header', '/', {
      showHeader: HOME_LAYERS.header,
      showScrollProgress: HOME_LAYERS.scrollProgress
    });
  }

  let ScrollTriggerPlugin: typeof ScrollTriggerType | null = null;
  if (hasScrollLayers) {
    const { ScrollTrigger } = await import('gsap/ScrollTrigger');
    ScrollTriggerPlugin = ScrollTrigger;
    gsap.registerPlugin(ScrollTriggerPlugin);
  }

  if (HOME_LAYERS.about) {
    const aboutProcessEl = document.getElementById('aboutProcess');
    const homeBgSpotlight = document.getElementById('homeBgSpotlight');
    if (aboutProcessEl) {
      const { initAboutProcess } = await import('../../features/about-process/about-process');
      initAboutProcess({
        section: aboutProcessEl,
        onStageActiveChange: (active) => {
          if (homeBgSpotlight) {
            homeBgSpotlight.style.visibility = active ? 'hidden' : '';
          }
        }
      });
    }
  }

  let refreshScroll = () => { };
  if (hasScrollLayers && ScrollTriggerPlugin) {
    const { default: LenisCtor } = await import('lenis');
    refreshScroll = initScrollExperience(
      LenisCtor,
      ScrollTriggerPlugin,
      setActiveNavSectionFn,
      (paused) => {
        ribbonFadePaused = paused;
        ribbonController?.setPaused(paused);
      }
    );
  }

  if (HOME_LAYERS.faq) {
    const faqRoot = document.getElementById('faqRoot');
    if (faqRoot) {
      const { initFaqSection } = await import('../../features/faq/faq-section');
      initFaqSection(faqRoot, refreshScroll);
    }
  }

  if (HOME_LAYERS.startProject || HOME_LAYERS.footer) {
    const { initContactCta } = await import('../../features/contact-cta/contact-cta');
    initContactCta(homeContent.contact, homeContent.footer, homeContent.navLinks);
  }
}

async function initIntro(): Promise<void> {
  const homePageEl = document.getElementById('homePage');
  if (homePageEl) {
    mountHomeLayers(homePageEl, HOME_LAYERS);
  }

  const container = document.getElementById('wordmark');
  if (!container) return;

  let stage: SVGSVGElement | null = null;
  const preloader = createPreloaderUI();

  try {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    stage = buildSVG(container, wordmarkData);
    updateCursorScale(stage);

    const { ribbonController } = await runAssetPreloader(preloader, prefersReducedMotion);

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    window.addEventListener('resize', () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (stage) updateCursorScale(stage);
      }, 100);
    });

    if (prefersReducedMotion || (isIntroSeen() && !shouldForceReplay())) {
      await preloader.completeWithoutWriting(prefersReducedMotion);
      void initEnabledLayers(ribbonController);
      showFinalState(stage, wordmarkData);
      return;
    }

    let filterGlyphs: number[] | undefined;
    if (import.meta.env.DEV) {
      const urlParams = new URLSearchParams(window.location.search);

      if (urlParams.has('debug')) {
        const brushes = Array.from(stage.querySelectorAll<SVGPathElement>('.brush'));
        renderDebugCenterlines(stage, brushes);
      }

      const onlyParam = urlParams.get('only');
      if (onlyParam !== null) {
        filterGlyphs = onlyParam
          .split(',')
          .map((s) => parseInt(s.trim(), 10))
          .filter((n) => !Number.isNaN(n));
      }

      if (urlParams.has('transition')) {
        await preloader.completeWithoutWriting(prefersReducedMotion);
        void initEnabledLayers(ribbonController);
        playTransitionOnly(stage, wordmarkData);
        return;
      }

      window.addEventListener('keydown', (e) => {
        if (e.key === 'r' || e.key === 'R') {
          if (stage) {
            updateCursorScale(stage);
            createWritingTimeline(stage, wordmarkData, filterGlyphs).play();
          }
        } else if (e.key === 't' || e.key === 'T') {
          if (stage) {
            playTransitionOnly(stage, wordmarkData);
          }
        }
      });
    }

    function handleSkip(e: MouseEvent | TouchEvent | KeyboardEvent): void {
      const currentState = getCurrentState();
      if (!currentState || currentState === STATE.PORTFOLIO) return;

      if (e instanceof KeyboardEvent) {
        if (e.key === 'Escape' || e.key === ' ' || e.code === 'Space') {
          e.preventDefault();
          preloader.finish();
          void initEnabledLayers(ribbonController);
          if (stage) showFinalState(stage, wordmarkData);
        }
      } else if (e.type === 'click' || e.type === 'touchstart') {
        preloader.finish();
        void initEnabledLayers(ribbonController);
        if (stage) showFinalState(stage, wordmarkData);
      }
    }

    window.addEventListener('click', handleSkip);
    window.addEventListener('touchstart', handleSkip, { passive: true });
    window.addEventListener('keydown', handleSkip);

    setTimeout(() => {
      if (getCurrentState() !== STATE.PORTFOLIO) {
        console.warn('Intro exceeded MAX_INTRO_SECONDS watchdog; forcing final state.');
        preloader.finish();
        void initEnabledLayers(ribbonController);
        if (stage) showFinalState(stage, wordmarkData);
      }
    }, INTRO_CONFIG.MAX_INTRO_SECONDS * 1000);

    const tl = createWritingTimeline(stage, wordmarkData, filterGlyphs, {
      onWritingProgress: (p) => preloader.setWritingProgress(p),
      onWritingComplete: () => {
        preloader.finish();
        void initEnabledLayers(ribbonController);
      }
    });
    tl.play();
  } catch (error) {
    console.error('Failed to initialize intro animation, displaying final state:', error);
    preloader.finish();
    void initEnabledLayers(null);
    showFinalState(stage ?? undefined, wordmarkData);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initIntro);
} else {
  initIntro();
}
