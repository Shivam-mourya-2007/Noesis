import '../../styles/tokens.css';
import '../../styles/fonts.css';
import '../../styles/base.css';
import '../../components/header/header.css';
import '../intro/intro.css';
import './home.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import wordmarkDataRaw from '../intro/data/noesis.wordmark.json';
import type { WordmarkData } from '../intro/types';
import { INTRO_CONFIG } from '../intro/config/intro.config';
import { buildSVG, renderDebugCenterlines } from '../intro/engine/build-svg';
import { updateCursorScale } from '../intro/engine/cursor';
import {
  createWritingTimeline,
  playTransitionOnly,
  showFinalState,
  getCurrentState,
  STATE
} from '../intro/engine/timeline';
import { isIntroSeen, shouldForceReplay } from '../intro/engine/session';
import { renderHeader, setActiveNavSection } from '../../components/header/header';
import { initCustomCursor } from '../../features/cursor/cursor';
import { initCursorAura } from '../../features/cursor/aura';
import { initContactCta } from '../../features/contact-cta/contact-cta';
import homeContent from '../../../content/home.json';
import { TESTIMONIALS, TESTIMONIALS_META } from '../../data/testimonials';

gsap.registerPlugin(ScrollTrigger);

interface StatEntry {
  value: number;
  suffix: string;
  label: string;
}

const wordmarkData = wordmarkDataRaw as WordmarkData;

const PLAY_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="10 8.5 16 12 10 15.5 10 8.5"/></svg>`;

function populateContent(): void {
  const year = new Date().getFullYear();

  // Hero
  const badgeText = document.getElementById('heroBadgeText');
  const line1 = document.getElementById('heroLine1');
  const line2 = document.getElementById('heroLine2');
  const subtitle = document.getElementById('heroSubtitle');
  const primaryCta = document.getElementById('heroPrimaryCta') as HTMLAnchorElement | null;
  const primaryCtaLabel = document.getElementById('heroPrimaryCtaLabel');
  const secondaryCta = document.getElementById('heroSecondaryCta') as HTMLAnchorElement | null;
  const secondaryCtaLabel = document.getElementById('heroSecondaryCtaLabel');
  const scrollLabel = document.getElementById('heroScrollLabel');
  const statsContainer = document.getElementById('heroStats');

  if (badgeText) badgeText.textContent = `${homeContent.badge} — ${year}`;
  if (line1) line1.textContent = homeContent.headlineLine1;
  if (line2) line2.textContent = homeContent.headlineLine2;
  if (subtitle) subtitle.textContent = homeContent.subtitle;
  if (primaryCta) primaryCta.href = homeContent.primaryCta.href;
  if (primaryCtaLabel) primaryCtaLabel.textContent = homeContent.primaryCta.label;
  if (secondaryCta) secondaryCta.href = homeContent.secondaryCta.href;
  if (secondaryCtaLabel) secondaryCtaLabel.textContent = homeContent.secondaryCta.label;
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
  if (aboutHeading) aboutHeading.textContent = homeContent.about.heading;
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

  // Services
  const servicesEyebrow = document.getElementById('servicesEyebrow');
  const servicesHeading = document.getElementById('servicesHeading');
  const servicesCounter = document.getElementById('servicesCounter');
  const servicesDeck = document.getElementById('servicesDeck');

  if (servicesEyebrow) servicesEyebrow.textContent = homeContent.services.eyebrow;
  if (servicesHeading) servicesHeading.textContent = homeContent.services.heading;
  if (servicesCounter) {
    servicesCounter.textContent = `01 / ${String(homeContent.services.items.length).padStart(2, '0')}`;
  }
  if (servicesDeck) {
    servicesDeck.innerHTML = homeContent.services.items
      .map(
        (item) => `
          <article class="service-card">
            <span class="service-card-num">${item.number}</span>
            <div>
              <h3 class="service-card-title">${item.title}</h3>
              <p class="service-card-desc">${item.description}</p>
            </div>
            <span class="service-card-bg-num" aria-hidden="true">${item.number}</span>
          </article>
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
  if (portfolioHeading) portfolioHeading.textContent = homeContent.portfolio.heading;
  if (portfolioCounter) {
    portfolioCounter.textContent = `01 / ${String(homeContent.portfolio.items.length).padStart(2, '0')}`;
  }
  if (portfolioTrack) {
    portfolioTrack.innerHTML = homeContent.portfolio.items
      .map((proj) => {
        const hasPoster = Boolean(proj.poster);
        const hasVideo = Boolean(proj.video);
        const mediaHtml = hasPoster
          ? `<img src="${proj.poster}" alt="${proj.title} — ${proj.category}" loading="lazy" />${
              hasVideo
                ? `<video src="${proj.video}" muted loop playsinline preload="none"></video>`
                : ''
            }`
          : `<div class="project-placeholder">
              ${PLAY_ICON_SVG}
              <span>${homeContent.portfolio.placeholderLabel}</span>
            </div>${
              hasVideo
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
  if (testimonialsHeading) testimonialsHeading.textContent = TESTIMONIALS_META.heading;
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

  // FAQ
  const faqEyebrow = document.getElementById('faqEyebrow');
  const faqHeading = document.getElementById('faqHeading');
  const faqList = document.getElementById('faqList');

  if (faqEyebrow) faqEyebrow.textContent = homeContent.faq.eyebrow;
  if (faqHeading) faqHeading.textContent = homeContent.faq.heading;
  if (faqList) {
    faqList.innerHTML = homeContent.faq.items
      .map(
        (item, idx) => `
          <div class="faq-item">
            <button class="faq-trigger" id="faq-btn-${idx}" type="button" aria-expanded="false" aria-controls="faq-panel-${idx}">
              <span>${item.question}</span>
              <span class="faq-icon" aria-hidden="true"></span>
            </button>
            <div class="faq-panel" id="faq-panel-${idx}" role="region" aria-labelledby="faq-btn-${idx}">
              <div class="faq-panel-inner">
                <p class="faq-answer">${item.answer}</p>
              </div>
            </div>
          </div>
        `.trim()
      )
      .join('');
  }
}

function initFaqAccordion(onToggle?: () => void): void {
  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('.faq-trigger'));
  triggers.forEach((btn) => {
    btn.addEventListener('click', () => {
      const isExpanded = btn.getAttribute('aria-expanded') === 'true';
      triggers.forEach((other) => {
        other.setAttribute('aria-expanded', 'false');
        const panelId = other.getAttribute('aria-controls');
        if (panelId) document.getElementById(panelId)?.classList.remove('is-open');
      });

      if (!isExpanded) {
        btn.setAttribute('aria-expanded', 'true');
        const panelId = btn.getAttribute('aria-controls');
        if (panelId) document.getElementById(panelId)?.classList.add('is-open');
      }

      if (onToggle) {
        const panelId = btn.getAttribute('aria-controls');
        const panel = panelId ? document.getElementById(panelId) : null;
        if (panel) {
          const done = () => {
            panel.removeEventListener('transitionend', done);
            onToggle();
          };
          panel.addEventListener('transitionend', done, { once: true });
        }
        setTimeout(onToggle, 380);
      }
    });
  });
}

function initPortfolioHoverVideo(): void {
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!finePointer) return;

  const cards = document.querySelectorAll<HTMLElement>('.project-card');
  cards.forEach((card) => {
    const video = card.querySelector<HTMLVideoElement>('video');
    if (!video) return;
    card.addEventListener('mouseenter', () => {
      video.play().catch(() => {});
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

function initScrollExperience(): () => void {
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
      setActiveNavSection(matched);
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
    if (hash === '#home' || hash === '#about' || hash === '#services' || hash === '#portfolio') {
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
  const lenis = new Lenis();
  lenis.on('scroll', () => {
    ScrollTrigger.update();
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
    ScrollTrigger.refresh();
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

  // 1. PINNED SECTIONS FIRST (higher refreshPriority so pin spacing is measured first)
  const mm = gsap.matchMedia();

  mm.add('(min-width: 1024px)', () => {
    // 1. Services stacked card deck (pinned)
    const serviceCards = gsap.utils.toArray<HTMLElement>('.service-card');
    const servicesCounter = document.getElementById('servicesCounter');
    if (serviceCards.length > 1) {
      gsap.set(serviceCards.slice(1), { yPercent: 105, opacity: 1 });
      const servicesTl = gsap.timeline({
        scrollTrigger: {
          trigger: '#servicesPin',
          start: 'top top',
          end: () => `+=${(serviceCards.length - 1) * window.innerHeight * 0.65}`,
          pin: true,
          scrub: true,
          invalidateOnRefresh: true,
          refreshPriority: 10,
          onUpdate: (self) => {
            if (servicesCounter) {
              const idx = Math.min(
                serviceCards.length,
                Math.max(1, Math.round(self.progress * (serviceCards.length - 1)) + 1)
              );
              servicesCounter.textContent = `${String(idx).padStart(2, '0')} / ${String(
                serviceCards.length
              ).padStart(2, '0')}`;
            }
          }
        }
      });

      serviceCards.forEach((card, i) => {
        if (i === 0) return;
        const prev = serviceCards[i - 1];
        servicesTl
          .to(prev, { scale: 0.94, opacity: 0.45, duration: 1, ease: 'none' }, i - 1)
          .to(card, { yPercent: 0, duration: 1, ease: 'none' }, i - 1);
      });
    }

    // 2. Portfolio horizontal scroll (pinned)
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

    gsap.utils.toArray<HTMLElement>('.service-card').forEach((card) => {
      gsap.from(card, {
        y: 24,
        opacity: 0,
        duration: 0.55,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: card,
          start: 'top 86%',
          once: true
        }
      });
    });
  });

  // 2. HERO EXIT ANIMATION (scrubbed)
  gsap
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
    .to('#heroCtaGroup', { y: -110, opacity: 0, ease: 'none', immediateRender: false }, 0)
    .to('#homeBgImage, #homeBgSpotlight', { y: -45, ease: 'none', immediateRender: false }, 0);

  // 3. ABOUT PROCESS LINE & STEPS
  gsap.to('#processLineFill', {
    scaleY: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#processTimeline',
      start: 'top 70%',
      end: 'bottom 55%',
      scrub: true
    }
  });

  document.querySelectorAll<HTMLElement>('.process-step').forEach((step) => {
    gsap.from(step, {
      y: 24,
      opacity: 0,
      duration: 0.55,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: step,
        start: 'top 80%',
        once: true,
        onEnter: () => step.classList.add('is-active')
      }
    });
  });

  // 4. Testimonials & FAQ staggered entrances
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

  gsap.from('.faq-item', {
    y: 20,
    opacity: 0,
    duration: 0.5,
    stagger: 0.08,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: '#faqList',
      start: 'top 82%',
      once: true
    }
  });

  // 5. General section heading entrances
  gsap.utils.toArray<HTMLElement>('.mask-reveal').forEach((heading) => {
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
    ScrollTrigger.refresh();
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
      if (window.location.hash) {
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

function initIntro(): void {
  populateContent();
  initPortfolioHoverVideo();
  initStatsCountUp();
  initSilkSpotlight();
  initCustomCursor({ waitForPortfolioState: true });
  const aura = initCursorAura();

  renderHeader('site-header', '/', {
    onOpen: () => aura.setMenuOpen(true),
    onClose: () => aura.setMenuOpen(false)
  });

  const refreshScroll = initScrollExperience();
  initFaqAccordion(refreshScroll);
  initContactCta(homeContent.contact, homeContent.footer, homeContent.navLinks);

  const container = document.getElementById('wordmark');
  if (!container) return;

  let stage: SVGSVGElement | null = null;

  try {
    stage = buildSVG(container, wordmarkData);
    updateCursorScale(stage);

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    window.addEventListener('resize', () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (stage) updateCursorScale(stage);
      }, 100);
    });

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      showFinalState(stage, wordmarkData);
      return;
    }

    if (isIntroSeen() && !shouldForceReplay()) {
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
          if (stage) showFinalState(stage, wordmarkData);
        }
      } else if (e.type === 'click' || e.type === 'touchstart') {
        if (stage) showFinalState(stage, wordmarkData);
      }
    }

    window.addEventListener('click', handleSkip);
    window.addEventListener('touchstart', handleSkip, { passive: true });
    window.addEventListener('keydown', handleSkip);

    setTimeout(() => {
      if (getCurrentState() !== STATE.PORTFOLIO) {
        console.warn('Intro exceeded MAX_INTRO_SECONDS watchdog; forcing final state.');
        if (stage) showFinalState(stage, wordmarkData);
      }
    }, INTRO_CONFIG.MAX_INTRO_SECONDS * 1000);

    const tl = createWritingTimeline(stage, wordmarkData, filterGlyphs);
    tl.play();
  } catch (error) {
    console.error('Failed to initialize intro animation, displaying final state:', error);
    showFinalState(stage ?? undefined, wordmarkData);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initIntro);
} else {
  initIntro();
}
