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
import homeContent from '../../../content/home.json';

interface StatEntry {
  value: number;
  suffix: string;
  label: string;
}

const wordmarkData = wordmarkDataRaw as WordmarkData;

function applyHomeContent(): void {
  const badgeText = document.getElementById('heroBadgeText');
  const line1 = document.getElementById('heroLine1');
  const line2 = document.getElementById('heroLine2');
  const subtitle = document.getElementById('heroSubtitle');
  const primaryCta = document.getElementById('heroPrimaryCta') as HTMLAnchorElement | null;
  const primaryCtaLabel = document.getElementById('heroPrimaryCtaLabel');
  const secondaryCta = document.getElementById('heroSecondaryCta') as HTMLAnchorElement | null;
  const secondaryCtaLabel = document.getElementById('heroSecondaryCtaLabel');
  const statsContainer = document.getElementById('heroStats');

  if (badgeText) {
    badgeText.textContent = `${homeContent.badge} — ${new Date().getFullYear()}`;
  }
  if (line1) line1.textContent = homeContent.headlineLine1;
  if (line2) line2.textContent = homeContent.headlineLine2;
  if (subtitle) subtitle.textContent = homeContent.subtitle;

  if (primaryCta) primaryCta.href = homeContent.primaryCta.href;
  if (primaryCtaLabel) primaryCtaLabel.textContent = homeContent.primaryCta.label;
  if (secondaryCta) secondaryCta.href = homeContent.secondaryCta.href;
  if (secondaryCtaLabel) secondaryCtaLabel.textContent = homeContent.secondaryCta.label;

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

  const runCountUp = () => {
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

  let started = false;
  const triggerOnce = () => {
    if (started) return;
    started = true;
    runCountUp();
  };

  window.addEventListener('noesis:stats-reveal', triggerOnce, { once: true });
  onPortfolioReady(() => {
    if (isIntroSeen() || shouldForceReplay() === false) {
      // If shown directly without transition, count up immediately
      if (!document.getElementById('whiteout')?.style.opacity) {
        triggerOnce();
      }
    }
  });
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

function initIntro(): void {
  applyHomeContent();
  initStatsCountUp();
  initSilkSpotlight();
  initCustomCursor({ waitForPortfolioState: true });
  const aura = initCursorAura();

  renderHeader('site-header', '/', {
    onOpen: () => aura.setMenuOpen(true),
    onClose: () => aura.setMenuOpen(false)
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
