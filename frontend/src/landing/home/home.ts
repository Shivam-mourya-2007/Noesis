import '../../styles/tokens.css';
import '../../styles/fonts.css';
import '../../styles/base.css';
import '../../components/header/header.css';
import '../intro/intro.css';
import './home.css';

import gsap from 'gsap';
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
import { renderHeader } from '../../components/header/header';
import { initCustomCursor } from '../../features/cursor/cursor';
import { initCursorAura } from '../../features/cursor/aura';
import type { VortexController } from '../../features/vortex/vortex';
import homeContent from '../../../content/home.json';
import clientsData from '../../../content/clients.json';

interface ClientLogoEntry {
  name: string;
  logo: string;
  href?: string;
}

const wordmarkData = wordmarkDataRaw as WordmarkData;

function applyHomeContent(): void {
  const srHeadline = document.getElementById('heroSrHeadline');
  const line1 = document.getElementById('heroLine1');
  const line2Prefix = document.getElementById('heroLine2Prefix');
  const sub1 = document.getElementById('heroSub1');
  const sub2 = document.getElementById('heroSub2');
  const primaryCta = document.getElementById('heroPrimaryCta') as HTMLAnchorElement | null;
  const primaryCtaLabel = document.getElementById('heroPrimaryCtaLabel');
  const secondaryCta = document.getElementById('heroSecondaryCta') as HTMLAnchorElement | null;

  if (srHeadline) {
    srHeadline.textContent = `${homeContent.headlineLine1} ${homeContent.headlineLine2Prefix} ${homeContent.rotatingWords.join(', ')}.`;
  }
  if (line1) line1.textContent = homeContent.headlineLine1;
  if (line2Prefix) line2Prefix.textContent = homeContent.headlineLine2Prefix;
  if (sub1) sub1.textContent = homeContent.subtitleLine1;
  if (sub2) sub2.textContent = homeContent.subtitleLine2;

  if (primaryCta) primaryCta.href = homeContent.primaryCta.href;
  if (primaryCtaLabel) primaryCtaLabel.textContent = homeContent.primaryCta.label;
  if (secondaryCta) {
    secondaryCta.href = homeContent.secondaryCta.href;
    secondaryCta.textContent = homeContent.secondaryCta.label;
  }
}

function buildLogoGroup(clients: ClientLogoEntry[], isDuplicate: boolean): HTMLElement {
  const group = document.createElement('div');
  group.className = 'client-marquee-group';
  if (isDuplicate) {
    group.setAttribute('aria-hidden', 'true');
  }

  clients.forEach((client) => {
    const item = client.href ? document.createElement('a') : document.createElement('div');
    item.className = 'client-logo-item';
    if (client.href && item instanceof HTMLAnchorElement) {
      item.href = client.href;
      item.target = '_blank';
      item.rel = 'noopener noreferrer';
      item.setAttribute('aria-label', client.name);
      if (isDuplicate) {
        item.tabIndex = -1;
      }
    }

    const img = document.createElement('img');
    img.src = client.logo;
    img.alt = isDuplicate ? '' : client.name;
    img.loading = 'eager';
    img.decoding = 'async';
    item.appendChild(img);
    group.appendChild(item);
  });

  return group;
}

function initClientMarquee(): void {
  const track = document.getElementById('clientMarqueeTrack');
  if (!track) return;

  const clients = clientsData as ClientLogoEntry[];
  if (clients.length === 0) return;

  track.innerHTML = '';
  track.appendChild(buildLogoGroup(clients, false));
  track.appendChild(buildLogoGroup(clients, true));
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

function initHeroRotator(): void {
  const el = document.getElementById('heroRotatorWord');
  if (!el) return;

  const words = homeContent.rotatingWords;
  if (words.length === 0) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0;

  el.textContent = words[0];
  gsap.set(el, { y: 0, opacity: 1 });

  if (prefersReducedMotion || words.length === 1) {
    return;
  }

  const tl = gsap.timeline({ repeat: -1, paused: true });
  words.forEach((_, i) => {
    const nextIndex = (i + 1) % words.length;
    tl.to({}, { duration: 1.5 })
      .to(el, {
        y: -18,
        opacity: 0,
        duration: 0.35,
        ease: 'power2.in'
      })
      .call(() => {
        index = nextIndex;
        el.textContent = words[index];
      })
      .fromTo(
        el,
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          ease: 'power3.out',
          immediateRender: false
        }
      );
  });

  onPortfolioReady(() => {
    tl.play();
  });
}

function initIntro(): void {
  applyHomeContent();
  initClientMarquee();
  initHeroRotator();
  initCustomCursor({ waitForPortfolioState: true });
  const aura = initCursorAura();

  let vortex: VortexController | null = null;
  let menuIsOpen = false;
  let portfolioEntered = false;

  const vortexContainer = document.getElementById('homeVortex');
  if (vortexContainer) {
    import('../../features/vortex/vortex')
      .then(({ initVortex }) => {
        vortex = initVortex(vortexContainer);
        vortex.setMenuOpen(menuIsOpen);
        if (portfolioEntered) {
          vortex.reveal();
        }
      })
      .catch(() => {
        vortexContainer.classList.add('vortex-fallback');
      });
  }

  onPortfolioReady(() => {
    portfolioEntered = true;
    vortex?.reveal();
  });

  renderHeader('site-header', '/', {
    desktopNav: true,
    cta: homeContent.headerCta,
    onOpen: () => {
      menuIsOpen = true;
      aura.setMenuOpen(true);
      vortex?.setMenuOpen(true);
    },
    onClose: () => {
      menuIsOpen = false;
      aura.setMenuOpen(false);
      vortex?.setMenuOpen(false);
    }
  });

  const container = document.getElementById('wordmark');
  if (!container) return;

  let stage: SVGSVGElement | null = null;

  try {
    stage = buildSVG(container, wordmarkData);

    // Initial responsive cursor scale
    updateCursorScale(stage);

    // Debounced resize handler
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    window.addEventListener('resize', () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (stage) updateCursorScale(stage);
      }, 100);
    });

    // Check prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      showFinalState(stage, wordmarkData);
      return;
    }

    // Check once-per-session
    if (isIntroSeen() && !shouldForceReplay()) {
      showFinalState(stage, wordmarkData);
      return;
    }

    // Dev options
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

      // Transition-only dev mode: ?transition
      if (urlParams.has('transition')) {
        playTransitionOnly(stage, wordmarkData);
        return;
      }

      // Replay hotkey 'R' (full intro) & 'T' (transition only)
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

    // Skip interactions: click, tap, Escape, Space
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

    // Watchdog timer
    setTimeout(() => {
      if (getCurrentState() !== STATE.PORTFOLIO) {
        console.warn('Intro exceeded MAX_INTRO_SECONDS watchdog; forcing final state.');
        if (stage) showFinalState(stage, wordmarkData);
      }
    }, INTRO_CONFIG.MAX_INTRO_SECONDS * 1000);

    // Run writing timeline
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
