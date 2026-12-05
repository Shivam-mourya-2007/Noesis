import gsap from 'gsap';
import './cursor.css';

export interface CustomCursorOptions {
  waitForPortfolioState?: boolean;
}

const TEXT_INPUT_SELECTOR =
  'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]), textarea';
const PHOTO_HOVER_SELECTOR = '.client-photo-frame, [data-cursor="photo"]';
const INTERACTIVE_HOVER_SELECTOR = 'a, button, .nav-toggle, [role="button"]';

export function initCustomCursor(options: CustomCursorOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {};

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!finePointer) {
    return () => {};
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const layer = document.createElement('div');
  layer.className = 'custom-cursor-layer';
  layer.setAttribute('aria-hidden', 'true');

  const dot = document.createElement('div');
  dot.className = 'custom-cursor-dot';

  const ring = document.createElement('div');
  ring.className = 'custom-cursor-ring';

  layer.appendChild(ring);
  layer.appendChild(dot);
  document.body.appendChild(layer);

  const ringDuration = reducedMotion ? 0 : 0.18;
  const moveDotX = gsap.quickTo(dot, 'x', { duration: 0 });
  const moveDotY = gsap.quickTo(dot, 'y', { duration: 0 });
  const moveRingX = gsap.quickTo(ring, 'x', { duration: ringDuration, ease: 'power3.out' });
  const moveRingY = gsap.quickTo(ring, 'y', { duration: ringDuration, ease: 'power3.out' });

  let isActive = false;
  let isVisible = false;
  let isPressed = false;
  let hoverMode: 'default' | 'interactive' | 'photo' | 'text' = 'default';
  let observer: MutationObserver | null = null;

  function applyScale(): void {
    if (!isVisible || hoverMode === 'text') return;
    if (reducedMotion) {
      gsap.set(ring, { scale: 1 });
      gsap.set(dot, { scale: 1 });
      return;
    }

    let ringScale = 1;
    let dotScale = 1;

    if (hoverMode === 'photo') {
      ringScale = 2.5;
      dotScale = 0.45;
    } else if (hoverMode === 'interactive') {
      ringScale = 1.8;
      dotScale = 0.45;
    }

    if (isPressed) {
      ringScale *= 0.85;
    }

    gsap.to(ring, { scale: ringScale, duration: 0.22, ease: 'power3.out', overwrite: 'auto' });
    gsap.to(dot, { scale: dotScale, duration: 0.18, ease: 'power3.out', overwrite: 'auto' });
  }

  function setVisibility(show: boolean): void {
    isVisible = show;
    const targetOpacity = show ? 1 : 0;
    gsap.to([dot, ring], {
      opacity: targetOpacity,
      duration: reducedMotion ? 0 : 0.18,
      ease: 'power2.out',
      overwrite: 'auto'
    });
  }

  function activate(): void {
    if (isActive) return;
    isActive = true;
    document.documentElement.classList.add('has-custom-cursor');
  }

  function onPointerMove(e: PointerEvent): void {
    if (!isActive) return;

    const target = e.target as Element | null;
    if (target?.closest(TEXT_INPUT_SELECTOR)) {
      if (hoverMode !== 'text') {
        hoverMode = 'text';
        setVisibility(false);
      }
      return;
    }

    if (target?.closest(PHOTO_HOVER_SELECTOR)) {
      hoverMode = 'photo';
    } else if (target?.closest(INTERACTIVE_HOVER_SELECTOR)) {
      hoverMode = 'interactive';
    } else {
      hoverMode = 'default';
    }

    moveDotX(e.clientX);
    moveDotY(e.clientY);
    moveRingX(e.clientX);
    moveRingY(e.clientY);

    if (!isVisible) {
      setVisibility(true);
    }
    applyScale();
  }

  function onPointerDown(): void {
    if (!isActive || hoverMode === 'text') return;
    isPressed = true;
    applyScale();
  }

  function onPointerUp(): void {
    if (!isActive) return;
    isPressed = false;
    applyScale();
  }

  function onMouseLeave(): void {
    setVisibility(false);
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  document.documentElement.addEventListener('mouseleave', onMouseLeave);

  if (options.waitForPortfolioState && document.documentElement.dataset.state !== 'PORTFOLIO') {
    observer = new MutationObserver(() => {
      if (document.documentElement.dataset.state === 'PORTFOLIO') {
        observer?.disconnect();
        observer = null;
        activate();
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-state']
    });
  } else {
    activate();
  }

  return () => {
    observer?.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    document.documentElement.removeEventListener('mouseleave', onMouseLeave);
    document.documentElement.classList.remove('has-custom-cursor');
    layer.remove();
  };
}
