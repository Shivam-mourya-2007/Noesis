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
import clientsData from '../../../content/clients.json';

interface ClientEntry {
  image: string;
  alt: string;
  name?: string;
  category?: string;
}

const wordmarkData = wordmarkDataRaw as WordmarkData;

const HERO_ROTATOR_WORDS = [
  'long-form',
  'shorts',
  'business',
  'launch films',
  'reels'
];

function initHeroRotator(): void {
  const el = document.getElementById('heroRotatorWord');
  if (!el) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0;

  el.textContent = HERO_ROTATOR_WORDS[0];
  gsap.set(el, { y: 0, opacity: 1 });

  if (prefersReducedMotion) {
    return;
  }

  const tl = gsap.timeline({ repeat: -1, paused: true });
  HERO_ROTATOR_WORDS.forEach((_, i) => {
    const nextIndex = (i + 1) % HERO_ROTATOR_WORDS.length;
    tl.to({}, { duration: 1.5 })
      .to(el, {
        y: -18,
        opacity: 0,
        duration: 0.35,
        ease: 'power2.in'
      })
      .call(() => {
        index = nextIndex;
        el.textContent = HERO_ROTATOR_WORDS[index];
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

  if (
    document.documentElement.dataset.state === STATE.PORTFOLIO ||
    getCurrentState() === STATE.PORTFOLIO
  ) {
    tl.play();
    return;
  }

  const observer = new MutationObserver(() => {
    if (
      document.documentElement.dataset.state === STATE.PORTFOLIO ||
      getCurrentState() === STATE.PORTFOLIO
    ) {
      observer.disconnect();
      tl.play();
    }
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-state']
  });
}

function initClientPhoto(): void {
  const firstClient = (clientsData as ClientEntry[])[0];
  if (!firstClient) return;

  const img = document.getElementById('clientPhoto') as HTMLImageElement | null;
  const caption = document.getElementById('clientCaption');
  const nameEl = document.getElementById('clientName');
  const categoryEl = document.getElementById('clientCategory');

  if (img) {
    img.src = firstClient.image;
    img.alt = firstClient.alt || firstClient.name || 'Featured client portrait';
  }

  const name = firstClient.name?.trim() ?? '';
  const category = firstClient.category?.trim() ?? '';

  if (!name && !category) {
    caption?.remove();
    return;
  }

  if (nameEl) nameEl.textContent = name;
  if (categoryEl) categoryEl.textContent = category;
}

function initSpotlightAndParallax(): void {
  const spotlight = document.getElementById('homeBgSpotlight');
  const card = document.getElementById('clientCard');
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

  if (
    document.documentElement.dataset.state === STATE.PORTFOLIO ||
    getCurrentState() === STATE.PORTFOLIO
  ) {
    revealBg();
  } else {
    const bgObs = new MutationObserver(() => {
      if (
        document.documentElement.dataset.state === STATE.PORTFOLIO ||
        getCurrentState() === STATE.PORTFOLIO
      ) {
        bgObs.disconnect();
        revealBg();
      }
    });
    bgObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-state']
    });
  }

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

  const setCardX = card
    ? gsap.quickTo(card, 'x', { duration: 0.55, ease: 'power2.out' })
    : null;
  const setCardY = card
    ? gsap.quickTo(card, 'y', { duration: 0.55, ease: 'power2.out' })
    : null;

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

      if (setCardX && setCardY) {
        const px = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * -14;
        const py = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -14;
        setCardX(px);
        setCardY(py);
      }
    },
    { passive: true }
  );
}

function initIntro(): void {
  initClientPhoto();
  initHeroRotator();
  initSpotlightAndParallax();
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
