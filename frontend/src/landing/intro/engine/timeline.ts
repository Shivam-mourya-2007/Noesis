import gsap from 'gsap';
import { STATE, type IntroState, type WordmarkData } from '../types';
import { INTRO_CONFIG } from '../config/intro.config';
import { movePenTo, penUp } from './cursor';
import { drawStroke, getStrokeStart } from './writer';
import { markIntroSeen } from './session';
import { findFocalPoint, zoomThroughWord } from './zoom';

export { STATE };

let activeTimeline: gsap.core.Timeline | null = null;
let cachedStage: SVGSVGElement | null = null;
let cachedWordmarkData: WordmarkData | null = null;

export function setState(state: IntroState): void {
  document.documentElement.dataset.state = state;
}

export function getCurrentState(): string | undefined {
  return document.documentElement.dataset.state;
}

export function getActiveTimeline(): gsap.core.Timeline | null {
  return activeTimeline;
}

export function resetWordmarkSVG(stage: SVGSVGElement, data: WordmarkData): void {
  const { viewBox } = data;
  stage.setAttribute('viewBox', `${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`);

  const glyphsEl = stage.querySelector('#glyphs');
  if (glyphsEl) {
    glyphsEl.setAttribute('mask', 'url(#reveal)');
    glyphsEl.removeAttribute('filter');
  }

  const glowShadow = stage.querySelector('#word-glow feDropShadow');
  if (glowShadow) {
    glowShadow.setAttribute('flood-opacity', '0.3');
  }
}

export function showFinalState(stage?: SVGSVGElement, data?: WordmarkData): void {
  if (activeTimeline) {
    activeTimeline.kill();
    activeTimeline = null;
  }

  const targetStage = stage || cachedStage;
  const targetData = data || cachedWordmarkData;

  penUp();
  gsap.set('#cursor', { opacity: 0 });
  gsap.set('#whiteout', { opacity: 0, backgroundColor: '#f5f5f5' });

  if (targetStage && targetData) {
    resetWordmarkSVG(targetStage, targetData);
    const brushes = targetStage.querySelectorAll<SVGPathElement>('.brush');
    brushes.forEach((brush) => {
      brush.style.strokeDashoffset = '0';
    });
  }

  gsap.set('.site-header, #heroBadge, #heroLine1, #heroLine2, #heroSubtitle, #heroCtaGroup, #heroStats', {
    opacity: 1,
    y: 0
  });
  gsap.set('.site-logo, .nav-toggle', { opacity: 1, y: 0 });
  window.dispatchEvent(new CustomEvent('noesis:stats-reveal'));

  setState(STATE.PORTFOLIO);
  markIntroSeen();
}

export function buildTransitionTimeline(
  stage: SVGSVGElement,
  data: WordmarkData
): gsap.core.Timeline {
  const tl = gsap.timeline();
  const { viewBox } = data;
  const focal = findFocalPoint(stage, data);

  // Hold before zoom, fading cursor and glow in the last 0.25s
  const initialHold = Math.max(0, INTRO_CONFIG.HOLD_AFTER_WRITING - 0.25);
  if (initialHold > 0) {
    tl.to({}, { duration: initialHold });
  }

  // Last 0.25s: fade cursor and glow flood-opacity to 0
  tl.to('#cursor', {
    opacity: 0,
    duration: INTRO_CONFIG.CURSOR_TRANSITION_FADE_DURATION,
    ease: 'power1.out'
  });
  tl.to(
    '#word-glow feDropShadow',
    {
      attr: { 'flood-opacity': 0 },
      duration: INTRO_CONFIG.GLOW_FADE_DURATION
    },
    '<'
  );

  // Strip mask and filter right before zoom for speed, then set TRANSITION
  tl.add(() => {
    const glyphsEl = stage.querySelector('#glyphs');
    if (glyphsEl) {
      glyphsEl.removeAttribute('filter');
      glyphsEl.removeAttribute('mask');
    }
    setState(STATE.TRANSITION);
  });

  // Run zoom-through
  tl.add(zoomThroughWord(stage, focal, viewBox), 'zoom');

  // Whiteout window during zoom
  const whiteoutStartTime = INTRO_CONFIG.WHITEOUT_START * INTRO_CONFIG.ZOOM_DURATION;
  const whiteoutDuration = (INTRO_CONFIG.WHITEOUT_END - INTRO_CONFIG.WHITEOUT_START) * INTRO_CONFIG.ZOOM_DURATION;
  tl.fromTo(
    '#whiteout',
    { opacity: 0 },
    {
      opacity: 1,
      duration: whiteoutDuration,
      ease: 'power1.in'
    },
    `zoom+=${whiteoutStartTime}`
  );

  // Fade white overlay to dark home colour over 0.4s before revealing home content
  tl.to('#whiteout', {
    backgroundColor: '#0A0A0B',
    duration: 0.4,
    ease: 'power2.inOut'
  });

  // Switch to PORTFOLIO and reveal home content in sequence (~2s total)
  tl.add(() => {
    gsap.set('#whiteout', { opacity: 0, backgroundColor: '#f5f5f5' });
    setState(STATE.PORTFOLIO);
    markIntroSeen();
  });

  tl.fromTo(
    '.site-header',
    { opacity: 0, y: INTRO_CONFIG.LOGO_REVEAL_Y },
    {
      opacity: 1,
      y: 0,
      duration: 0.42,
      ease: 'power2.out'
    }
  )
    .fromTo(
      '#heroBadge',
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.38, ease: 'power3.out' },
      '-=0.22'
    )
    .fromTo(
      '#heroLine1',
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.42, ease: 'power3.out' },
      '-=0.22'
    )
    .fromTo(
      '#heroLine2',
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.42, ease: 'power3.out' },
      '-=0.26'
    )
    .fromTo(
      '#heroSubtitle',
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.38, ease: 'power3.out' },
      '-=0.24'
    )
    .fromTo(
      '#heroCtaGroup',
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.38, ease: 'power3.out' },
      '-=0.22'
    )
    .fromTo(
      '#heroStats',
      { opacity: 0, y: 14 },
      {
        opacity: 1,
        y: 0,
        duration: 0.42,
        ease: 'power2.out',
        onStart: () => {
          window.dispatchEvent(new CustomEvent('noesis:stats-reveal'));
        }
      },
      '-=0.16'
    );

  return tl;
}

export function playTransitionOnly(
  stage: SVGSVGElement,
  data: WordmarkData
): gsap.core.Timeline {
  if (activeTimeline) {
    activeTimeline.kill();
    activeTimeline = null;
  }

  cachedStage = stage;
  cachedWordmarkData = data;

  resetWordmarkSVG(stage, data);

  const glyphsEl = stage.querySelector('#glyphs');
  if (glyphsEl) {
    glyphsEl.setAttribute('filter', 'url(#word-glow)');
  }

  const brushes = stage.querySelectorAll<SVGPathElement>('.brush');
  brushes.forEach((brush) => {
    brush.style.strokeDashoffset = '0';
  });

  gsap.set('#cursor', { opacity: 0 });
  gsap.set('#whiteout', { opacity: 0 });

  setState(STATE.COMPLETED);

  const tl = buildTransitionTimeline(stage, data);
  activeTimeline = tl;
  tl.play();
  return tl;
}

export interface WritingCallbacks {
  onWritingProgress?: (progress: number) => void;
  onWritingComplete?: () => void;
}

export function createWritingTimeline(
  stage: SVGSVGElement,
  data: WordmarkData,
  filterGlyphs?: number[],
  callbacks?: WritingCallbacks
): gsap.core.Timeline {
  if (activeTimeline) {
    activeTimeline.kill();
    activeTimeline = null;
  }

  cachedStage = stage;
  cachedWordmarkData = data;

  resetWordmarkSVG(stage, data);

  const { viewBox } = data;
  const centerX = viewBox.minX + viewBox.width / 2;
  const centerY = viewBox.minY + viewBox.height / 2;

  const allBrushes = Array.from(stage.querySelectorAll<SVGPathElement>('.brush'));

  // Reset initial stroke states
  allBrushes.forEach((brush) => {
    brush.style.strokeDashoffset = '1';
  });

  gsap.set('#whiteout', { opacity: 0 });

  let targetBrushes = allBrushes;
  const isFiltered = filterGlyphs && filterGlyphs.length > 0;
  if (isFiltered) {
    targetBrushes = allBrushes.filter((b) => {
      const gIndex = Number(b.getAttribute('data-glyph-index'));
      return filterGlyphs.includes(gIndex);
    });
  }

  const tl = gsap.timeline();
  activeTimeline = tl;

  // 1. INTRO
  tl.add(() => setState(STATE.INTRO));
  tl.set('#cursor', { x: centerX, y: centerY, opacity: 0 });

  // 2. CURSOR_READY
  tl.add(() => setState(STATE.CURSOR_READY));
  tl.to('#cursor', { opacity: 1, duration: INTRO_CONFIG.CURSOR_FADE_IN });
  tl.to({}, { duration: INTRO_CONFIG.CURSOR_HOLD });

  // 3. WRITING
  tl.add(() => setState(STATE.WRITING));
  targetBrushes.forEach((brush) => {
    const startPoint = getStrokeStart(brush);
    tl.add(movePenTo(startPoint));
    tl.add(drawStroke(brush));
  });

  const writingEndTime = Math.max(0.001, tl.duration());
  if (callbacks?.onWritingProgress) {
    tl.eventCallback('onUpdate', () => {
      const p = Math.min(1, Math.max(0, tl.time() / writingEndTime));
      callbacks.onWritingProgress?.(p);
    });
  }

  // 4. COMPLETED
  tl.add(() => {
    callbacks?.onWritingComplete?.();
    setState(STATE.COMPLETED);
    const glyphsEl = stage.querySelector('#glyphs');
    if (glyphsEl) {
      glyphsEl.setAttribute('filter', 'url(#word-glow)');
    }
  });

  // 5. TRANSITION (skip if testing single glyphs)
  if (!isFiltered) {
    tl.add(buildTransitionTimeline(stage, data));
  } else {
    tl.to({}, { duration: INTRO_CONFIG.HOLD_AFTER_WRITING });
    tl.add(() => {
      setState(STATE.PORTFOLIO);
    });
  }

  return tl;
}
